# Environment Runbook — Local, Staging, Production

**Date:** 2026-07-07  
**Purpose:** Same operational steps in every environment; only targets and secrets change.

Use this when onboarding, deploying, or recovering an environment.

---

## Parity matrix

| Step                | Local                                                | Staging                     | Production                          |
| ------------------- | ---------------------------------------------------- | --------------------------- | ----------------------------------- |
| **Secrets**         | `.env` from `.env.example`                           | AWS Secrets Manager         | AWS Secrets Manager                 |
| **Postgres**        | `docker compose up -d` (port **5433**)               | VPS Docker Compose          | AWS RDS PostgreSQL 16 (at go-live)  |
| **Redis**           | `docker compose up -d` (port 6379)                   | VPS Docker Compose          | ElastiCache Redis 7                 |
| **Cert PDFs (S3)**  | `docker compose --profile certs up -d` (MinIO :9000) | S3-compatible / AWS S3      | AWS S3                              |
| **Install deps**    | `npm install`                                        | CI / Docker build           | CI / Docker build                   |
| **Generate client** | `npm run db:generate`                                | in Docker build             | in Docker build                     |
| **Migrations**      | `npx prisma migrate dev --name <desc>`               | `npx prisma migrate deploy` | `npx prisma migrate deploy`         |
| **Reference seed**  | `npm run db:seed`                                    | one-off after migrate       | reference data only (no demo users) |
| **Run API**         | `npm run dev`                                        | VPS `docker compose`        | AWS ECS (at go-live)                |
| **Public dev URL**  | SSH tunnel + VPS nginx (see below)                   | —                           | —                                   |
| **Smoke test**      | `GET /health` → 200                                  | `GET /health` → 200         | `GET /health` → 200 + alarms        |
| **CI gates**        | run before push                                      | PR required checks          | merge to `main` + approval          |

See also: [cicd.md](./cicd.md), [infrastructure.md](./infrastructure.md), [observability.md](./observability.md).

---

## Local bootstrap (developer)

```bash
cd project
cp .env.example .env
docker compose up -d
npm install
npm run db:generate
npx prisma migrate dev --name <change>   # or apply existing: npx prisma migrate deploy
npm run db:seed
# Optional certificate object store (S9-08):
# docker compose --profile certs up -d
# CERT_STORAGE=s3 CERT_S3_BUCKET=gran-certs CERT_S3_ENDPOINT=http://127.0.0.1:9000 \
#   AWS_ACCESS_KEY_ID=minioadmin AWS_SECRET_ACCESS_KEY=minioadmin
# Migrate local PDFs: npx tsx scripts/migrate-certs-to-s3.ts
npm run dev
```

**Verify**

```bash
curl http://localhost:3000/health
# → {"status":"ok"}
```

**Notes**

- Postgres is mapped to **host port 5433** (avoids conflict with a local Postgres on 5432).
- Never commit `.env` — only `.env.example`.
- Lesson content in `wiki/content/` is **seed/reference**; runtime content lives in PostgreSQL.

### Lesson cron (Sprint 4 / Gate 2)

Daily lesson fan-out is **opt-in** so local API boots do not enqueue pushes by accident.

| Env                   | Default                             | Purpose                                                            |
| --------------------- | ----------------------------------- | ------------------------------------------------------------------ |
| `LESSON_CRON_ENABLED` | off (`false` / unset)               | Set `true` on staging/prod to start cron + workers                 |
| `LESSON_CRON`         | `0 8 * * 1-5`                       | node-cron: minute hour; Mon–Fri 08:00 (dispatch + reminder scan)   |
| `LESSON_TZ`           | `Africa/Nairobi`                    | IANA timezone for the schedule                                     |
| `QUEUE_BACKEND`       | `redis` if `REDIS_URL`, else memory | BullMQ vs in-memory (tests)                                        |
| `LESSON_DISPATCH_KEY` | unset                               | Required for manual dispatch in **production**                     |
| `NATIONAL_ID_KEY`     | unset (dev fallback)                | AES-GCM + HMAC for National ID (S8-04); **required in production** |

Flow: cron → enqueue `dispatch_lessons` on `scheduler:lessons` → worker fans out `push_lesson_user` on `notifications:bulk` (one job per active enrolment). Same cron tick also enqueues `scan_lesson_reminders` + `scan_quiz_reminders`. Weekends are a no-op for dispatch even if cron is misconfigured for Sat/Sun.

**National ID backfill (S8-04):** after `npm run db:migrate`, run `npm run db:backfill-national-id` once with `NATIONAL_ID_KEY` set (encrypts legacy plaintext rows + fills `national_id_hash`).

**Manual Gate 2** (no wait for 08:00):

```bash
curl -X POST http://localhost:3000/v1/admin/lessons/dispatch \
  -H "Authorization: Bearer $ACCESS_JWT" \
  -H "Content-Type: application/json" \
  -d '{"userId":"<uuid>"}'
# Production also: -H "x-lesson-dispatch-key: $LESSON_DISPATCH_KEY"
```

**S8-02 admin RBAC:** `$ACCESS_JWT` must be an **access** token with `role=admin` (set `users.user_type = admin` for that MSISDN, then re-verify OTP). Learner tokens receive **403**. Tokens issued before S8-02 lack `role` and must be re-issued (re-login). Admin-web login rejects non-admin accounts.

**Automated Gate 2 / TC-03–05 / TC-19** (Postgres seeded):

```bash
npm run test:lessons   # alias: npm run test:gate2
```

Covers: dispatch → `delivered_at` <60s, SMS channel for non-WA user, keyword `1` → `read_confirmed_at`, USSD pull ≤5 screens (`apps/api/src/gate2.integration.test.ts`).

### Quiz mastery (Sprint 5 / Gate 3)

**Automated Gate 3 / TC-06–08 / TC-11** (Postgres seeded):

```bash
npm run test:quiz   # alias: npm run test:gate3
```

Covers: unlock after 5 delivered lessons + unlock notify, pass 4/5 advances week, fail then retake pass (max 2 attempts), My Progress matches DB (`apps/api/src/gate3.integration.test.ts` + quiz/progress unit suites).

**Quiz reminder (S5-09):** daily cron also scans unlocked-but-not-passed quizzes older than 3 days (`gran_quiz_reminder_v1`); skips paused / passed / max attempts.

### Certification (Sprint 6 / Gate 4 engine)

**Automated AS-09 / AS-09b / TC-17** (Postgres seeded for integration slice):

```bash
npm run test:cert   # alias: npm run test:gate4
```

Covers:

- Eligibility math (ADR-001 thresholds) — unit
- Issue PDF + row + delivery notify (AS-09) / remedial no row (AS-09b) — unit + Gate 4 integration
- Public `GET /v1/certificates/verify/:code` (TC-17 / OQ-17)
- USSD My Certificates + `CERT` keyword — unit

> Full UAT Gate 4 (≥95% scenario pass) remains **Sprint 7** (field UAT deferred with production soft launch).

### E2E critical path (Sprint 7 / S7-03)

**Automated reg → enrol → lesson confirm → quiz → cert verify** (Postgres seeded):

```bash
npm run test:e2e
```

Covers one continuous learner journey in `apps/api/src/e2e.critical-path.integration.test.ts`:

1. OTP register + enrol avocado course
2. Admin lesson dispatch + keyword `1` confirm read
3. Week-1 quiz unlock + pass (advances week)
4. Accelerated remaining eligibility → `POST /v1/certificates/generate` → public verify

Weeks 2–10 for cert thresholds are DB-seeded after the live quiz step (not wall-clock 10 weeks).

---

## Local dev → public subdomain (no VPS deploy)

**Use case:** Register AT/Meta webhooks while still coding on your laptop.

See **[vps-dev-tunnel.md](./vps-dev-tunnel.md)** — step-by-step with verification at each stage.

Quick commands after setup:

```bash
npm run dev                 # terminal 1
npm run tunnel              # terminal 2 (bash); or scripts/dev-tunnel.ps1 on Windows
npm run tunnel:verify
```

---

## Staging deploy (VPS — interim)

**Decision (2026-07-07):** AWS infra (S0-07) deferred to production go-live. Staging runs on the team VPS until then.

### One-time VPS setup

```bash
# On VPS
sudo mkdir -p /opt/godai && sudo chown "$USER" /opt/godai
git clone <repo-url> /opt/godai
cd /opt/godai
git checkout develop
cp .env.staging.example .env.staging   # edit secrets
chmod +x scripts/*.sh
```

### Deploy (manual or via GitHub Actions)

```bash
./scripts/deploy-vps.sh
```

Or merge to `develop` with `STAGING_VPS_ENABLED=true` (see [cicd.md](./cicd.md)).

**Verify:** [staging-deploy-checklist.md](../verification/staging-deploy-checklist.md)

```bash
curl https://staging-api.godai.africa/health
# → {"status":"ok"}
```

### Optional reference seed (first deploy)

```bash
docker compose -f docker-compose.staging.yml --env-file .env.staging \
  --profile tools run --rm -e DATABASE_URL=postgresql://godai:$POSTGRES_PASSWORD@postgres:5432/godai \
  migrate sh -c "npx prisma db seed"
```

---

## Staging deploy (AWS — at production go-live)

1. Merge PR to `develop` → GitHub Actions CD runs.
2. Build Docker image → push ECR.
3. **Migration gate:** `prisma migrate deploy` against staging RDS **before** traffic shift.
4. **Reference seed** (if new tables/reference data): run `npm run db:seed` as a one-off ECS task or CI job.
5. Deploy ECS task definition → wait healthy.
6. Smoke: `GET https://staging-api.godai.africa/health` → 200.
7. Optional: AT/Meta sandbox webhook pointed at staging URL.

---

## Production deploy

1. Merge to `main` → **manual approval** in GitHub Actions (**Deploy Production** workflow).
2. `prisma migrate deploy` on production RDS (migration gate).
3. Deploy ECS (blue/green or rolling per [cicd.md](./cicd.md)).
4. Automated smoke: `npm run smoke:production -- https://api.godai.africa` (CI runs this post-deploy).
5. Execute **[production-channel-cutover.md](./production-channel-cutover.md)** (S7-07) for AT / WhatsApp / SMS webhooks + allowlist.
6. Record deploy in **[production-deploy-smoke.md](./production-deploy-smoke.md)** sign-off table.
7. Monitor Grafana/CloudWatch for 15 min ([observability.md](./observability.md)).
8. **Do not** run full dev seed in production — only idempotent reference data (locations, verticals, published courses) via controlled migration/seed scripts.

---

## Database operations

| Action              | Local                              | Staging / Prod                            |
| ------------------- | ---------------------------------- | ----------------------------------------- |
| Create migration    | `prisma migrate dev --name <desc>` | PR review + CI                            |
| Apply migrations    | `prisma migrate dev` or `deploy`   | `prisma migrate deploy` only              |
| Seed reference data | `npm run db:seed`                  | Job after migrate (documented in PR)      |
| Rollback app        | restart / git revert               | ECS task definition revert                |
| Rollback DB         | reset volume (local only)          | forward migration preferred; no auto-down |

Destructive migrations require ADR link + manual approval ([cicd.md](./cicd.md)).

---

## Seed scope (Sprint 0)

| Data                             | Task  | Idempotent                                                                                                                    |
| -------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------- |
| `verticals` (`farm-ops`)         | S0-58 | upsert by slug                                                                                                                |
| Kenya counties                   | S0-41 | [kmacharia/kenyanCounties](https://github.com/kmacharia/kenyanCounties)                                                       |
| Kenya sub-counties               | S0-41 | same + constituency fallback from ward source                                                                                 |
| Kenya wards                      | S0-41 | [samAricha/Counties-County-Sub-county-wards-in-Kenya](https://github.com/samAricha/Counties-County-Sub-county-wards-in-Kenya) |
| Avocado course + 50 lesson stubs | S0-42 | upsert by course + lesson number                                                                                              |
| 10 quiz stubs (5 questions each) | S0-43 | upsert by course + week                                                                                                       |

Counties, sub-counties, and wards are vendored from [kmacharia/kenyanCounties](https://github.com/kmacharia/kenyanCounties) and [samAricha/Counties-County-Sub-county-wards-in-Kenya](https://github.com/samAricha/Counties-County-Sub-county-wards-in-Kenya) in `prisma/seeds/data/kenya/`.

---

## Pre-development checklist (mirrors production)

- [ ] `.env.example` documents all required vars
- [ ] `docker compose up -d` brings Postgres + Redis
- [ ] Migrations apply cleanly (`prisma migrate deploy`)
- [ ] Seed runs without error (`npm run db:seed`)
- [ ] API `/health` returns 200
- [ ] CI runs lint + typecheck + test on PR ([ci.yml](../../.github/workflows/ci.yml))
- [ ] Secrets not in git (`.gitignore` covers `.env*`)
- [ ] Staging/prod secrets in AWS Secrets Manager only

---

## Session log

| Date       | Change                                                                            |
| ---------- | --------------------------------------------------------------------------------- |
| 2026-07-20 | S7-08 production deploy + smoke runbook, `smoke:production`, deploy-production CI |
| 2026-07-20 | S7-07 production channel cutover checklist linked                                 |
| 2026-07-12 | E2E critical path / `npm run test:e2e` documented (S7-03)                         |
| 2026-07-12 | Gate 4 cert / `npm run test:cert` documented (AS-09/AS-09b/TC-17)                 |
| 2026-07-12 | Gate 3 / `npm run test:quiz` documented (TC-06–08, TC-11)                         |
| 2026-07-07 | Initial runbook; local Postgres port 5433; seed tasks S0-41–43, S0-58             |
