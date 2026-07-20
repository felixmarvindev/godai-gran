# CI/CD Pipeline

**Date:** 2026-07-07  
**Platform:** GitHub Actions  
**ADR:** [ADR-004](../adr/ADR-004-runtime-stack.md)

---

## Environments

| Env        | Branch trigger                    | URL                                |
| ---------- | --------------------------------- | ---------------------------------- |
| local      | —                                 | `http://localhost:3000`            |
| staging    | merge to `develop`                | `https://staging-api.godai.africa` |
| production | merge to `main` + manual approval | `https://api.godai.africa`         |

---

## PR pipeline (required checks)

```yaml
# .github/workflows/ci.yml (target structure)
on: [pull_request]
jobs:
  lint:
    - npm run lint
    - npm run typecheck
  test:
    - docker compose up -d postgres redis
    - npm run test -- --coverage
    - coverage gate: ≥70% on gran + platform-kernel
  openapi:
    - npx @stoplight/spectral lint wiki/api/godai-v1.yaml
  boundaries:
    - npm run lint:boundaries # dependency-cruiser
  security:
    - npm audit --audit-level=critical
```

---

## CD pipeline (staging)

```yaml
# .github/workflows/deploy-staging.yml
on:
  push:
    branches: [develop]
jobs:
  deploy:
    - npm run build
    - docker build + push ECR
    - ecs deploy godai-api-staging
    - run prisma migrate deploy # migration gate
    - smoke: GET /health → 200
```

---

## Migration gate

- `prisma migrate deploy` runs **before** traffic shift
- Destructive migrations require manual approval + ADR link in PR
- Rollback: revert ECS task definition; **forward-only** DB migrations preferred

---

## Secrets

| Secret        | Store                                |
| ------------- | ------------------------------------ |
| DATABASE_URL  | AWS Secrets Manager                  |
| Provider keys | Secrets Manager per provider         |
| GITHUB deploy | OIDC → IAM role (no long-lived keys) |

---

## Feature flags (pilot)

Env-based until OQ-25 resolved:

```
FEATURE_WA_LESSONS=true
FEATURE_SMS_FALLBACK=true
```

---

## Rollback

1. ECS: revert to previous task definition revision (< 5 min)
2. DB: no automatic rollback — forward migration required
3. Notify #godai-incidents Slack channel

See [infrastructure.md](./infrastructure.md) for IaC and [environment-runbook.md](./environment-runbook.md) for local/staging/prod parity steps.

---

## CD pipeline (production)

```yaml
# .github/workflows/deploy-production.yml
on:
  push:
    branches: [main]
  workflow_dispatch:
jobs: verify → migrate (PRODUCTION_DATABASE_URL) → deploy ECS → smoke:production
```

Requires GitHub **production** environment approval. Gate: `PRODUCTION_DEPLOY_ENABLED=true`.

Full runbook: [production-deploy-smoke.md](./production-deploy-smoke.md) (S7-08).

| Name                        | Type     | Purpose                                           |
| --------------------------- | -------- | ------------------------------------------------- |
| `PRODUCTION_DEPLOY_ENABLED` | variable | Set `true` when AWS ECS production exists         |
| `PRODUCTION_API_URL`        | variable | Smoke target (default `https://api.godai.africa`) |
| `PRODUCTION_DATABASE_URL`   | secret   | RDS URL for migration gate                        |
| `AWS_DEPLOY_ROLE_ARN`       | secret   | OIDC IAM role                                     |
| `ECS_CLUSTER`               | variable | Default `godai-production`                        |
| `ECS_SERVICE`               | variable | Default `godai-api-production`                    |

VPS interim: `scripts/deploy-production.sh` + `.env.production.example`.

---

## Staging deploy gate (GitHub)

### VPS (interim — Sprint 0)

The `deploy-vps` job runs when **`STAGING_VPS_ENABLED`** is `true`.

| Name                  | Type     | Purpose                                    |
| --------------------- | -------- | ------------------------------------------ |
| `STAGING_VPS_ENABLED` | variable | Set `true` to deploy on merge to `develop` |
| `VPS_HOST`            | secret   | VPS hostname or IP                         |
| `VPS_USER`            | secret   | SSH user                                   |
| `VPS_SSH_KEY`         | secret   | Private key (PEM)                          |
| `VPS_APP_PATH`        | variable | Repo path on VPS (default `/opt/godai`)    |

On VPS: `scripts/deploy-vps.sh` (migrate gate + smoke `/health`).

### AWS (production go-live — S0-07 deferred)

The `deploy-aws` job runs when **`STAGING_DEPLOY_ENABLED`** is `true`.

| Name                     | Type     | Purpose                                                     |
| ------------------------ | -------- | ----------------------------------------------------------- |
| `STAGING_DEPLOY_ENABLED` | variable | Set `true` when AWS ECS staging exists                      |
| `AWS_DEPLOY_ROLE_ARN`    | secret   | OIDC IAM role for GitHub Actions                            |
| `AWS_REGION`             | variable | Default `af-south-1`                                        |
| `ECR_REPOSITORY`         | variable | Default `godai-api`                                         |
| `ECS_CLUSTER`            | variable | Default `godai-staging`                                     |
| `ECS_SERVICE`            | variable | Default `godai-api-staging`                                 |
| `STAGING_API_URL`        | variable | Smoke test URL (default `https://staging-api.godai.africa`) |

Until AWS is provisioned, use VPS staging or rely on **verify** + **migrate** CI jobs on push to `develop`.
