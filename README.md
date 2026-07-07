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
docker compose up -d
npm install
npm run db:generate
npm run db:migrate
npm run dev
```

Health check: `GET http://localhost:3000/health`

## Source PDFs

At `gran/` root → [wiki/sources/manifest.md](./wiki/sources/manifest.md)
