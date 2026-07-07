# Branch Strategy

**Date:** 2026-07-07  
**Status:** active (Sprint 0)  
**Related:** [cicd.md](./cicd.md), [environment-runbook.md](./environment-runbook.md)

---

## Branches

| Branch     | Purpose                    | Deploy target                    | Merge from                    |
| ---------- | -------------------------- | -------------------------------- | ----------------------------- |
| `main`     | Production-ready code      | Production (AWS — at go-live)    | `develop` or `staging` via PR |
| `develop`  | Integration / daily work   | **VPS staging** (interim)        | feature branches              |
| `staging`  | Optional release candidate | VPS or pre-prod smoke            | `develop` via PR              |
| `feat/*`   | Feature work               | —                                | branch from `develop`         |
| `fix/*`    | Bug fixes                  | —                                | branch from `develop`         |
| `hotfix/*` | Urgent prod fix            | `main` (+ backport to `develop`) | branch from `main`            |

**Interim hosting (2026-07-07):** Staging runs on the team **VPS** via Docker Compose. AWS (S0-07) is deferred until production go-live.

---

## Workflow

```mermaid
gitGraph
  commit id: "init"
  branch develop
  checkout develop
  commit id: "feat-a"
  branch feat/ussd-location
  checkout feat/ussd-location
  commit id: "work"
  checkout develop
  merge feat/ussd-location
  commit id: "integration"
  checkout main
  merge develop tag: "release"
```

1. Branch `feat/<ticket>-<slug>` from `develop`.
2. Open PR → `develop`. CI must pass (lint, typecheck, test, boundaries, OpenAPI).
3. Merge to `develop` → VPS staging deploy (when `STAGING_VPS_ENABLED=true`).
4. Optional: promote `develop` → `staging` for RC testing before prod.
5. Merge to `main` → production deploy (AWS, manual approval) when infra exists.

---

## Branch protection (GitHub)

Configure on the remote once the repo is hosted:

| Branch    | Required checks | Reviews         | Notes               |
| --------- | --------------- | --------------- | ------------------- |
| `main`    | all CI jobs     | 1+              | No direct push      |
| `develop` | all CI jobs     | 0–1 (team size) | Staging auto-deploy |
| `staging` | all CI jobs     | 1               | Optional RC gate    |

Required status checks (from `.github/workflows/ci.yml`):

- `ci` — lint, format, typecheck, test, boundaries, OpenAPI

---

## Naming conventions

| Type    | Pattern            | Example                     |
| ------- | ------------------ | --------------------------- |
| Feature | `feat/<id>-<slug>` | `feat/s1-ussd-registration` |
| Fix     | `fix/<id>-<slug>`  | `fix/s2-quiz-timeout`       |
| Hotfix  | `hotfix/<slug>`    | `hotfix/health-check`       |
| Chore   | `chore/<slug>`     | `chore/deps-bump`           |

---

## Local commands

```bash
# Start feature work
git checkout develop
git pull origin develop
git checkout -b feat/s0-31-branch-docs

# Keep develop current
git checkout develop && git pull origin develop

# Create develop on a fresh clone (one-time)
git checkout -b develop
git push -u origin develop
```
