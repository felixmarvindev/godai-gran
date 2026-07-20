# Production deploy + smoke (S7-08)

**Purpose:** Execute the first production (or production-candidate) API deploy with migration gate, required secrets, and recorded smoke from live URLs.

**Owners:** DevOps  
**Depends on:** S7-07 cutover checklist; S0-35 Dockerfile; S9-08 S3 cert bucket  
**Related:** [environment-runbook.md](./environment-runbook.md), [production-channel-cutover.md](./production-channel-cutover.md), [cicd.md](./cicd.md), [infrastructure.md](./infrastructure.md)

> **Engineering Done when:** this runbook exists, CI workflow is wired, `npm run smoke:production` passes against the target host, and one deploy window is recorded in the sign-off table below.

---

## Pre-deploy gates

- [ ] PR merged to `main`; CI green (lint, typecheck, test, boundaries, OpenAPI)
- [ ] Destructive migrations reviewed + ADR link if applicable
- [ ] AWS Secrets Manager (or VPS `.env.production`) populated — see [Secrets checklist](#secrets-checklist)
- [ ] RDS / Postgres reachable from deploy runner
- [ ] ECR repository + ECS cluster/service exist (AWS path) **or** VPS provisioned (interim path)
- [ ] S3 buckets created: `CERT_S3_BUCKET`, `MEDIA_S3_BUCKET` (S9-08 / S10-02)
- [ ] Admin bootstrap user planned (`users.user_type = admin`) — **not** in dev seed
- [ ] Rollback owner on call (#godai-incidents)

### Secrets checklist

| Variable                  | Required | Notes                                 |
| ------------------------- | -------- | ------------------------------------- |
| `DATABASE_URL`            | yes      | Production RDS                        |
| `REDIS_URL`               | yes      | ElastiCache                           |
| `JWT_SECRET`              | yes      | ≥16 chars                             |
| `NATIONAL_ID_KEY`         | yes      | S8-04; no dev fallback in prod        |
| `LESSON_DISPATCH_KEY`     | yes      | Manual lesson dispatch                |
| `CERT_VERIFY_SECRET`      | yes      | S9-07 signed QR                       |
| `CERT_STORAGE`            | yes      | `s3` in production                    |
| `CERT_S3_BUCKET`          | yes      | Private bucket + IAM                  |
| `WASENDER_API_KEY`        | yes*     | *Phase 1 default provider             |
| `WASENDER_WEBHOOK_SECRET` | yes*     | Wasender inbound                      |
| `VASPRO_API_KEY`          | yes      | OTP + SMS                             |
| `VASPRO_SENDER_ID`        | yes      | Approved sender ID                    |
| `LLM_API_KEY`             | if Tutor | S10-06 when `TUTOR_BETA_ENABLED=true` |

Template: [`.env.production.example`](../../.env.production.example)

---

## Deploy paths

### A. AWS ECS (target production)

1. **Manual workflow:** GitHub Actions → **Deploy Production** → approve `production` environment.
2. Workflow runs: build → `prisma migrate deploy` (migration gate) → push ECR → ECS rolling deploy.
3. Waits for `GET $PRODUCTION_API_URL/health` → 200 (up to 5 min).
4. Operator runs channel cutover: [production-channel-cutover.md](./production-channel-cutover.md).

```bash
# After workflow completes — from operator laptop
export PRODUCTION_API_URL=https://api.godai.africa
npm run smoke:production -- "$PRODUCTION_API_URL"
```

GitHub variables (repo **Settings → Secrets and variables → Actions**):

| Name                        | Purpose                                           |
| --------------------------- | ------------------------------------------------- |
| `PRODUCTION_DEPLOY_ENABLED` | `true` to run ECS deploy job                      |
| `PRODUCTION_API_URL`        | Smoke target (default `https://api.godai.africa`) |
| `AWS_REGION`                | e.g. `af-south-1`                                 |
| `ECR_REPOSITORY`            | e.g. `godai-api`                                  |
| `ECS_CLUSTER`               | e.g. `godai-production`                           |
| `ECS_SERVICE`               | e.g. `godai-api-production`                       |

Secrets: `AWS_DEPLOY_ROLE_ARN`, `PRODUCTION_DATABASE_URL` (migration job).

### B. VPS production-candidate (interim)

When ECS is not yet live, a hardened VPS stack mirrors staging:

```bash
# On VPS after git checkout main
cp .env.production.example .env.production
# Edit secrets — never commit
chmod +x scripts/*.sh
./scripts/deploy-production.sh
```

`deploy-production.sh` runs: Postgres + Redis → migrate gate → API build/up → `smoke-production.sh`.

---

## Migration gate

**Always before traffic:**

```bash
DATABASE_URL="$PRODUCTION_DATABASE_URL" npx prisma migrate deploy
```

- Forward-only — no `migrate dev` on production
- Reference seed (counties, vertical, course stubs): one-off ECS task or controlled script — **never** full dev seed with demo users
- National ID backfill (if upgrading from pre-S8-04): `npm run db:backfill-national-id` once with `NATIONAL_ID_KEY` set

---

## Post-deploy smoke (automated)

```bash
export PRODUCTION_API_URL=https://api.godai.africa
# Optional — OTP live send to pilot SIM (must be SMS-allowed)
export SMOKE_MSISDN=+254712345678

npm run smoke:production -- "$PRODUCTION_API_URL"
```

Script checks:

| #   | Check             | Pass criteria                                                                  |
| --- | ----------------- | ------------------------------------------------------------------------------ |
| 1   | Health            | `GET /health` → 200, `{"status":"ok"}`                                         |
| 2   | USSD webhook      | `POST /v1/webhooks/ussd/africas-talking` → 200, body starts with `CON Welcome` |
| 3   | OTP send          | `POST /v1/auth/send-otp` → 200, **no** `devOtp` field                          |
| 4   | Wasender gate     | `POST /v1/webhooks/whatsapp/wasender` unsigned → 503 or 403 (fail closed)      |
| 5   | Cert verify route | `GET /v1/certificates/verify/INVALID` → 404 (route live)                       |

Then execute **channel cutover** smokes (sections 1–6) in [production-channel-cutover.md](./production-channel-cutover.md):

- Dial USSD shortcode from pilot SIM
- WhatsApp lesson dispatch + keyword `1`
- SMS OTP received on handset (if `SMOKE_MSISDN` used)

---

## Post-deploy monitoring (15 min)

- [ ] CloudWatch / Grafana: API 5xx rate, p95 latency
- [ ] Outbox DLQ empty or expected
- [ ] No spike in `webhook_events` duplicate errors
- [ ] Lesson cron **off** until pilot window confirmed (`LESSON_CRON_ENABLED` deliberate)

See [observability.md](./observability.md) (S7-09).

---

## Rollback

1. ECS: revert task definition to previous revision (< 5 min)
2. DB: forward migration only — fix forward if deploy failed mid-migrate
3. Channel dashboards: revert webhook URLs to last-known-good if cutover failed
4. Notify #godai-incidents

---

## Deploy record (sign-off)

| Field              | Value             |
| ------------------ | ----------------- |
| Date               |                   |
| Git SHA            |                   |
| Target URL         |                   |
| Path               | AWS ECS / VPS     |
| Migrate version    |                   |
| `smoke:production` | PASS / FAIL       |
| Cutover (S7-07)    | PASS / FAIL / N/A |
| Operator           |                   |
| Notes              |                   |

| Role        | Name | Date |
| ----------- | ---- | ---- |
| DevOps      |      |      |
| Integration |      |      |
| Product     |      |      |

**Next:** [S7-09](../sprints/sprint-7/tasks.md) observability for pilot.
