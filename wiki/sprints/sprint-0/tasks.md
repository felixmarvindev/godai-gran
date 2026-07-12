# Sprint 0 Tasks

Full backlog S0-01 through S0-58.

## Spec reference guide (by epic)

| Epic                         | Primary specs                                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| E-01 Project setup           | `wiki/product/prd-phase1-mvp.md`, `STATE.md`                                                                                    |
| E-02 Infrastructure          | `wiki/operations/infrastructure.md`, `wiki/architecture/integrations.md`                                                        |
| E-03 Channel integrations    | `wiki/architecture/channel-adapters.md`, `wiki/architecture/provider-abstraction.md`, `wiki/operations/channel-ops-playbook.md` |
| E-04 Repo & tooling          | `wiki/adr/ADR-003-modular-monolith.md`, `wiki/adr/ADR-004-runtime-stack.md`, `wiki/architecture/engineering-standards.md`       |
| E-05 CI/CD & deploy          | `wiki/operations/cicd.md`, `wiki/operations/observability.md`                                                                   |
| E-06 Database                | `wiki/architecture/database-schema.md`, `content/avocado-farming/`                                                              |
| E-07 PM & legal              | `wiki/operations/data-governance.md`, `wiki/product/risks-and-assumptions.md`                                                   |
| E-08 WhatsApp templates      | `templates/whatsapp/`, `wiki/ux/whatsapp-templates.md`                                                                          |
| E-09 Engineering scaffolding | `wiki/api/godai-v1.yaml`, `wiki/security/threat-model.md`                                                                       |

## Acceptance criteria format

Each engineering task (E-04+) includes **Done when** bullets. Human-only tasks (workshops, kickoff) include **Outputs**.

---

### S0-01 — Project kickoff meeting (all team)

- **Epic:** E-01
- **Status:** pending
- **Owner:** PM
- **Size:** M
- **Priority:** P1
- **Due:** Day 1
- **Spec refs:** `wiki/product/prd-phase1-mvp.md`, `STATE.md`
- **Outputs:** Attendance list; shared Sprint 0 calendar; risks escalated to PM
- **Done when:** All roles confirm Sprint 0 ownership; blockers logged in STATE.md

### S0-02 — Create project management board (Jira/Linear/Notion)

- **Epic:** E-01
- **Status:** pending
- **Owner:** PM
- **Size:** S
- **Priority:** P1
- **Due:** Day 1
- **Spec refs:** wiki/architecture/integrations.md

### S0-03 — Set up team communication (Slack workspace + channels)

- **Epic:** E-01
- **Status:** pending
- **Owner:** PM
- **Size:** S
- **Priority:** P1
- **Due:** Day 1
- **Spec refs:** wiki/architecture/integrations.md

### S0-04 — Define team roles, responsibilities & RACI matrix

- **Epic:** E-01
- **Status:** pending
- **Owner:** PM
- **Size:** M
- **Priority:** P1
- **Due:** Day 2
- **Spec refs:** wiki/architecture/integrations.md

### S0-05 — Schedule recurring ceremonies (daily standup, sprint review)

- **Epic:** E-01
- **Status:** pending
- **Owner:** PM
- **Size:** S
- **Priority:** P2
- **Due:** Day 2
- **Spec refs:** wiki/architecture/integrations.md

### S0-06 — Share and align all team members on dev documentation v1.0

- **Epic:** E-01
- **Status:** pending
- **Owner:** PM
- **Size:** M
- **Priority:** P1
- **Due:** Day 2
- **Spec refs:** wiki/architecture/integrations.md

### S0-07 — Create and configure AWS account (or GCP)

- **Epic:** E-02
- **Status:** pending
- **Owner:** DevOps
- **Size:** M
- **Priority:** P1
- **Due:** Day 1
- **Spec refs:** `wiki/operations/infrastructure.md`
- **Done when:** AWS org/account created; billing alerts configured; `af-south-1` default region; root MFA enabled

### S0-08 — Set up VPC, subnets, security groups

- **Epic:** E-02
- **Status:** pending
- **Owner:** DevOps
- **Size:** L
- **Priority:** P1
- **Due:** Day 2
- **Spec refs:** wiki/architecture/integrations.md

### S0-09 — Provision RDS PostgreSQL instance (staging)

- **Epic:** E-02
- **Status:** pending
- **Owner:** DevOps
- **Size:** M
- **Priority:** P1
- **Due:** Day 3
- **Spec refs:** wiki/architecture/integrations.md

### S0-10 — Provision ElastiCache Redis instance (staging)

- **Epic:** E-02
- **Status:** pending
- **Owner:** DevOps
- **Size:** M
- **Priority:** P1
- **Due:** Day 3
- **Spec refs:** wiki/architecture/integrations.md

### S0-11 — Create S3 buckets (certificates, assets, backups)

- **Epic:** E-02
- **Status:** pending
- **Owner:** DevOps
- **Size:** S
- **Priority:** P2
- **Due:** Day 3
- **Spec refs:** wiki/architecture/integrations.md

### S0-12 — Set up IAM roles and policies (least-privilege)

- **Epic:** E-02
- **Status:** pending
- **Owner:** DevOps
- **Size:** M
- **Priority:** P1
- **Due:** Day 4
- **Spec refs:** wiki/architecture/integrations.md

### S0-13 — Register domain name (e.g., api.godai.africa)

- **Epic:** E-02
- **Status:** pending
- **Owner:** DevOps
- **Size:** S
- **Priority:** P2
- **Due:** Day 2
- **Spec refs:** wiki/architecture/integrations.md

### S0-14 — Configure SSL certificate (ACM / Let's Encrypt)

- **Epic:** E-02
- **Status:** pending
- **Owner:** DevOps
- **Size:** S
- **Priority:** P2
- **Due:** Day 4
- **Spec refs:** wiki/architecture/integrations.md

### S0-15 — Create Africa's Talking account and fund sandbox

- **Epic:** E-03
- **Status:** pending
- **Owner:** PM + DevOps
- **Size:** S
- **Priority:** P1
- **Due:** Day 1
- **Spec refs:** wiki/architecture/integrations.md, wiki/operations/channel-ops-playbook.md
- **Done when:** AT account created; sandbox funded (≥ KES 1,000); credentials stored in AWS Secrets Manager (`AT_API_KEY`, `AT_USERNAME`)

### S0-16 — Create USSD application on AT dashboard, get sandbox shortcode

- **Epic:** E-03
- **Status:** pending
- **Owner:** Integration Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 2
- **Spec refs:** `wiki/architecture/integrations.md`, `wiki/operations/channel-ops-playbook.md`
- **Done when:** USSD app created; sandbox shortcode assigned; callback URL placeholder configured
- **Depends on:** S0-15 (AT account)

### S0-17 — Configure AT webhook callback URL for USSD sessions

- **Epic:** E-03
- **Status:** pending
- **Owner:** Integration Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 5
- **Spec refs:** wiki/architecture/integrations.md, wiki/operations/channel-ops-playbook.md
- **Done when:** Staging webhook URL registered; AT simulator receives 200 from `/webhooks/ussd/africas-talking`

### S0-18 — Submit request for live USSD shortcode (AT production)

- **Epic:** E-03
- **Status:** pending
- **Owner:** PM
- **Size:** M
- **Priority:** P1
- **Due:** Day 3
- **Spec refs:** wiki/architecture/integrations.md, wiki/operations/channel-ops-playbook.md
- **Done when:** Live shortcode application submitted; ticket ID logged in STATE.md

### S0-19 — Create Meta Business Manager account

- **Epic:** E-03
- **Status:** pending
- **Owner:** PM
- **Size:** M
- **Priority:** P1
- **Due:** Day 1
- **Spec refs:** wiki/architecture/integrations.md

### S0-20 — Set up WhatsApp Business API via Meta Cloud API

- **Epic:** E-03
- **Status:** pending
- **Owner:** Integration Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 3
- **Spec refs:** wiki/architecture/integrations.md

### S0-21 — Verify WhatsApp business phone number

- **Epic:** E-03
- **Status:** pending
- **Owner:** PM + Integration Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 4
- **Spec refs:** wiki/architecture/integrations.md

### S0-22 — Submit all 12 WhatsApp message templates for Meta approval

- **Epic:** E-03
- **Status:** pending
- **Owner:** Integration Eng + Content
- **Size:** L
- **Priority:** P1
- **Due:** Day 5
- **Spec refs:** wiki/architecture/integrations.md

### S0-23 — Configure Meta webhook (verify token, subscribe to message events)

- **Epic:** E-03
- **Status:** pending
- **Owner:** Integration Eng
- **Size:** M
- **Priority:** P2
- **Due:** Day 6
- **Spec refs:** wiki/architecture/integrations.md

### S0-24 — Set up AT SMS sender ID (for SMS fallback)

- **Epic:** E-03
- **Status:** pending
- **Owner:** Integration Eng
- **Size:** S
- **Priority:** P2
- **Due:** Day 4
- **Spec refs:** wiki/architecture/integrations.md

### S0-25 — Create GitHub organisation and project repository

- **Epic:** E-04
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 1
- **Spec refs:** wiki/architecture/integrations.md

### S0-26 — Set up monorepo structure (backend / admin-web / docs)

- **Epic:** E-04
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 2
- **Spec refs:** `wiki/adr/ADR-003-modular-monolith.md`, `wiki/architecture/engineering-standards.md`
- **Done when:** `packages/platform-kernel`, `packages/channels`, `packages/gran`, `packages/scheduler`, `apps/admin-web` exist; root `package.json` workspaces configured

### S0-27 — Initialise Node.js backend project (Express, TypeScript)

- **Epic:** E-04
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 3
- **Spec refs:** `wiki/adr/ADR-004-runtime-stack.md`, `wiki/architecture/engineering-standards.md`
- **Done when:** Express app boots on port 3000; `GET /health` returns `{ status: "ok" }`; TypeScript strict; Zod installed; Prisma initialised

### S0-28 — Initialise Next.js admin web project (TypeScript + TailwindCSS)

- **Epic:** E-04
- **Status:** done
- **Owner:** Frontend Eng
- **Size:** L
- **Priority:** P1
- **Due:** Phase 2 (reactivated 2026-07-12)
- **Spec refs:** wiki/architecture/integrations.md; engineering-standards.md
- **Done when:** `apps/admin-web` boots with Next.js + TS + Tailwind; can call local API with admin auth; README for `npm run dev -w @godai/admin-web`
- **Signed:** 2026-07-12 — `@godai/admin-web` on :3001; OTP/JWT login; assignments live; Next 15.5.9

### S0-29 — Configure ESLint, Prettier, Husky pre-commit hooks

- **Epic:** E-04
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P2
- **Due:** Day 3
- **Spec refs:** wiki/architecture/integrations.md

### S0-30 — Create .env template and secrets management (AWS Secrets Manager)

- **Epic:** E-04
- **Status:** pending
- **Owner:** DevOps
- **Size:** M
- **Priority:** P1
- **Due:** Day 4
- **Spec refs:** wiki/architecture/integrations.md

### S0-31 — Set up branch strategy (main / staging / develop + feature branches)

- **Epic:** E-04
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P2
- **Due:** Day 2
- **Spec refs:** wiki/architecture/integrations.md

### S0-32 — Write initial README with local dev setup instructions

- **Epic:** E-04
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P2
- **Due:** Day 5
- **Spec refs:** wiki/architecture/integrations.md

### S0-33 — Write GitHub Actions workflow — CI (lint + test on PR)

- **Epic:** E-05
- **Status:** pending
- **Owner:** DevOps
- **Size:** L
- **Priority:** P1
- **Due:** Day 5
- **Spec refs:** `wiki/operations/cicd.md`, `wiki/architecture/engineering-standards.md`
- **Done when:** PR runs lint, typecheck, test, Spectral on `wiki/api/godai-v1.yaml`; failing check blocks merge

### S0-34 — Write GitHub Actions workflow — CD (deploy to staging on merge)

- **Epic:** E-05
- **Status:** pending
- **Owner:** DevOps
- **Size:** L
- **Priority:** P1
- **Due:** Day 6
- **Spec refs:** wiki/architecture/integrations.md

### S0-35 — Dockerise backend service (Dockerfile + docker-compose)

- **Epic:** E-05
- **Status:** pending
- **Owner:** DevOps
- **Size:** L
- **Priority:** P1
- **Due:** Day 5
- **Spec refs:** wiki/architecture/integrations.md

### S0-36 — Set up staging ECS service and task definition

- **Epic:** E-05
- **Status:** pending
- **Owner:** DevOps
- **Size:** XL
- **Priority:** P1
- **Due:** Day 7
- **Spec refs:** wiki/architecture/integrations.md

### S0-37 — Configure Grafana + CloudWatch monitoring baseline

- **Epic:** E-05
- **Status:** pending
- **Owner:** DevOps
- **Size:** L
- **Priority:** P2
- **Due:** Day 9
- **Spec refs:** wiki/architecture/integrations.md

### S0-38 — Verify end-to-end staging deployment — Hello World API returns 200

- **Epic:** E-05
- **Status:** pending
- **Owner:** DevOps + Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 8
- **Spec refs:** wiki/architecture/integrations.md

### S0-39 — Write all database migration files (schema from dev documentation)

- **Epic:** E-06
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** XL
- **Priority:** P1
- **Due:** Day 6
- **Spec refs:** `wiki/architecture/database-schema.md` (23 tables)
- **Done when:** Prisma schema matches all 23 tables; `prisma migrate dev` succeeds locally; seed script stub exists

### S0-40 — Run migrations on staging RDS instance

- **Epic:** E-06
- **Status:** pending
- **Owner:** Backend Eng + DevOps
- **Size:** S
- **Priority:** P1
- **Due:** Day 7
- **Spec refs:** wiki/architecture/integrations.md

### S0-41 — Seed database with Kenya location data (47 Counties, Sub-counties, Wards)

- **Epic:** E-06
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 7
- **Spec refs:** wiki/architecture/integrations.md

### S0-42 — Seed Avocado Course skeleton (course, 10 weeks, 50 lesson stubs)

- **Epic:** E-06
- **Status:** pending
- **Owner:** Backend Eng + Content
- **Size:** L
- **Priority:** P2
- **Due:** Day 8
- **Spec refs:** wiki/architecture/integrations.md

### S0-43 — Seed database with 10 quiz stubs (question placeholders)

- **Epic:** E-06
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P2
- **Due:** Day 8
- **Spec refs:** wiki/architecture/integrations.md

### S0-44 — Run 2-day requirements discovery workshop

- **Epic:** E-07
- **Status:** pending
- **Owner:** PM
- **Size:** XL
- **Priority:** P1
- **Due:** Day 3–4
- **Spec refs:** `wiki/product/prd-phase1-mvp.md`, `wiki/product/open-questions.md`
- **Outputs:** Workshop notes; open questions updated; no new blockers without owner
- **Done when:** Team signs off PRD scope for Sprint 1; OQ-21–25 assigned owners

### S0-45 — Content readiness review — confirm all 50 lessons ready

- **Epic:** E-07
- **Status:** pending
- **Owner:** PM + Content
- **Size:** M
- **Priority:** P1
- **Due:** Day 4
- **Spec refs:** wiki/architecture/integrations.md

### S0-46 — Legal review — Kenya Data Protection Act compliance checklist

- **Epic:** E-07
- **Status:** pending
- **Owner:** PM
- **Size:** M
- **Priority:** P1
- **Due:** Day 5
- **Spec refs:** `wiki/operations/data-governance.md`, `wiki/security/threat-model.md`
- **Done when:** DPIA checklist in data-governance.md signed by legal; DPO assigned or interim named

### S0-47 — Compile and document Sprint 0 risk log

- **Epic:** E-07
- **Status:** pending
- **Owner:** PM
- **Size:** M
- **Priority:** P2
- **Due:** Day 9
- **Spec refs:** wiki/architecture/integrations.md

### S0-48 — Sprint 0 review & retrospective + Sprint 1 planning session

- **Epic:** E-07
- **Status:** pending
- **Owner:** PM + All Team
- **Size:** L
- **Priority:** P1
- **Due:** Day 10
- **Spec refs:** wiki/architecture/integrations.md

### S0-49 — Draft all 12 WhatsApp message templates

- **Epic:** E-08
- **Status:** pending
- **Owner:** Content + PM
- **Size:** L
- **Priority:** P1
- **Due:** Day 3
- **Spec refs:** `templates/whatsapp/`, `wiki/ux/whatsapp-templates.md`
- **Done when:** All 12 templates filled with final copy; variable placeholders match `message_templates.variables_map`

### S0-50 — Review templates for Meta policy compliance

- **Epic:** E-08
- **Status:** pending
- **Owner:** Integration Eng + PM
- **Size:** M
- **Priority:** P1
- **Due:** Day 4
- **Spec refs:** wiki/architecture/integrations.md

### S0-51 — Submit templates via Meta Business Manager for approval

- **Epic:** E-08
- **Status:** pending
- **Owner:** Integration Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 5
- **Spec refs:** wiki/architecture/integrations.md

### S0-52 — Track template approval status daily; resubmit rejected templates

- **Epic:** E-08
- **Status:** pending
- **Owner:** Integration Eng
- **Size:** S
- **Priority:** P2
- **Due:** Day 6–10
- **Spec refs:** `wiki/operations/channel-ops-playbook.md`

### S0-53 — Wire Spectral CI for OpenAPI in monorepo root

- **Epic:** E-09
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 3
- **Spec refs:** `wiki/api/godai-v1.yaml`, `wiki/operations/cicd.md`
- **Done when:** Spectral lint passes on PR; README documents how to extend spec

### S0-54 — Add dependency-cruiser boundary rules per ADR-003

- **Epic:** E-09
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 4
- **Spec refs:** `wiki/adr/ADR-003-modular-monolith.md`, `wiki/architecture/platform-kernel.md`
- **Done when:** `npm run lint:boundaries` fails on `gran → channels` direct import

### S0-55 — Create wiki/adr/ index README linking ADR-001–007

- **Epic:** E-09
- **Status:** pending
- **Owner:** PM
- **Size:** S
- **Priority:** P2
- **Due:** Day 2
- **Spec refs:** `wiki/adr/`, `templates/agent/decision-record.md`
- **Done when:** `wiki/adr/README.md` lists all ADRs with status and summary

### S0-56 — Implement docker-compose (postgres + redis) per engineering-standards

- **Epic:** E-04
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 3
- **Spec refs:** `wiki/architecture/engineering-standards.md`, `wiki/architecture/tech-stack.md`
- **Done when:** `docker compose up` starts Postgres 16 on 5432, Redis 7 on 6379; `.env.example` documents vars

### S0-57 — Scaffold ChannelGateway interface (no provider logic)

- **Epic:** E-09
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 5
- **Spec refs:** `wiki/adr/ADR-005-channel-abstraction.md`, `wiki/architecture/ussd-session-state-machine.md`
- **Done when:** TypeScript interfaces exported from `packages/channels`; unit test with mock adapter

### S0-58 — Seed `verticals` table with `farm-ops` row

- **Epic:** E-06
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P2
- **Due:** Day 8
- **Spec refs:** `wiki/adr/ADR-007-multi-vertical-data-model.md`, `wiki/architecture/database-schema.md`
- **Done when:** Seed inserts `farm-ops` vertical; avocado course linked via `vertical_id`
