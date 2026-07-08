# GRAN / Godai — Monorepo

## Start here

1. [BRAIN.md](./BRAIN.md) — vision, constraints, document map
2. [STATE.md](./STATE.md) — current status & handoff
3. [AGENTS.md](./AGENTS.md) — agent operating rules
4. [wiki/](./wiki/README.md) — all specs, ADRs, sprints, OpenAPI

## Layout

```
project/
├── BRAIN.md, AGENTS.md, STATE.md   # agent entry points
├── apps/                           # api, admin-web
├── packages/                       # kernel, channels, gran, scheduler
├── prisma/
└── wiki/                           # reference specs
```

## Local development

```bash
cd project
cp .env.example .env
docker compose up -d          # Postgres on host :5433, Redis on :6379
npm install
npm run db:generate
npx prisma migrate deploy     # apply migrations (use migrate dev when authoring)
npm run db:seed               # reference data: verticals, locations, course, quizzes
npm run dev
```

Health check: `GET http://localhost:3000/health`

### Public dev URL via VPS tunnel (Sprint 2 prep)

Develop locally; expose HTTPS callbacks through your VPS **without deploying code**:

1. Follow [wiki/operations/vps-dev-tunnel.md](./wiki/operations/vps-dev-tunnel.md) step by step
2. `cp .env.tunnel.example .env.tunnel` and fill in VPS + domain
3. After `npm run dev`, run `.\scripts\dev-tunnel.ps1` (Windows) or `npm run tunnel`
4. `.\scripts\verify-tunnel.ps1` or `npm run tunnel:verify`

Use the public URL for Africa's Talking USSD/SMS callback registration.

### Auth flow (Sprint 1)

```bash
# 1. Send OTP (dev: OTP printed in API logs / devOtp in response)
curl -X POST http://localhost:3000/v1/auth/send-otp -H "Content-Type: application/json" \
  -d '{"msisdn":"+254712345678"}'

# 2. Verify OTP → JWT
curl -X POST http://localhost:3000/v1/auth/verify-otp -H "Content-Type: application/json" \
  -d '{"msisdn":"+254712345678","otp":"1234"}'

# 3. Register (Bearer = registration token from step 2)
curl -X POST http://localhost:3000/v1/users/register -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"msisdn":"+254712345678","fullName":"Jane Farmer","nationalId":"12345678","countyId":1,"userType":"smallholder"}'
```

**Environment parity:** local → staging → production steps are documented in [wiki/operations/environment-runbook.md](./wiki/operations/environment-runbook.md).

## CI checks

Run locally before opening a PR:

```bash
npm run lint              # ESLint (TypeScript)
npm run typecheck         # tsc -b
npm run test              # Vitest
npm run test:integration  # API auth flow (requires docker compose + migrate + seed)
npm run test:gate1        # Gate 1: 10-user OTP + registration
npm run lint:boundaries   # dependency-cruiser (ADR-003)
npm run lint:openapi      # Spectral on wiki/api/godai-v1.yaml
```

GitHub Actions runs the same steps on every PR (see [.github/workflows/ci.yml](./.github/workflows/ci.yml)).

Pre-commit hooks (Husky + lint-staged) run `prettier` and `eslint --fix` on staged files after `npm install`.

**OpenAPI:** edit [wiki/api/godai-v1.yaml](./wiki/api/godai-v1.yaml); ruleset in [.spectral.yaml](./.spectral.yaml) (`spectral:oas`). Extend paths/schemas as endpoints are implemented — see [wiki/architecture/api-spec.md](./wiki/architecture/api-spec.md).

See [wiki/operations/branch-strategy.md](./wiki/operations/branch-strategy.md) for `main` / `develop` / feature branch workflow.

## Staging CD

Pushes to `develop` trigger [.github/workflows/deploy-staging.yml](./.github/workflows/deploy-staging.yml):

1. Build + Docker image validation
2. `prisma migrate deploy` against a CI Postgres service (migration gate)
3. **VPS deploy** (when `STAGING_VPS_ENABLED=true`) — SSH + `scripts/deploy-vps.sh`
4. **AWS ECS deploy** (when `STAGING_DEPLOY_ENABLED=true`, at prod go-live)

**VPS one-time setup:** clone repo on server, `cp .env.staging.example .env.staging`, run `./scripts/deploy-vps.sh`.

## Source PDFs

At `gran/` root → [wiki/sources/manifest.md](./wiki/sources/manifest.md)
