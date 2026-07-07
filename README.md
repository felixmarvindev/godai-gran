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

**Environment parity:** local → staging → production steps are documented in [wiki/operations/environment-runbook.md](./wiki/operations/environment-runbook.md).

## Source PDFs

At `gran/` root → [wiki/sources/manifest.md](./wiki/sources/manifest.md)
