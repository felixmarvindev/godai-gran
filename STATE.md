# STATE — Handoff Ledger

> Agents: update this file at the end of every session.

## Current Status

- **Phase:** Phase 1.5 — next-evolution track (Sprint 9 **exited**; Sprint 10 Pilot Superpowers + prod resume)
- **Active sprint:** Sprint 10 — Pilot Superpowers (`wiki/sprints/sprint-10/tasks.md`)
- **Last updated:** 2026-07-20
- **Last agent:** Cursor — S7-08 production deploy + smoke runbook

## Completed

- [x] `project/` folder scaffolded
- [x] Source docs converted to Markdown
- [x] 50 lessons, 10 quizzes, 10 assignments extracted
- [x] Sprint 0 tasks (S0-01–S0-52) populated
- [x] 12 WhatsApp template stubs created
- [x] Phase 2 module stubs (SME Ops, HIREDD, Cedric, Mama Fresh)
- [x] Agent templates and verification specs authored
- [x] Red-team gap analysis (`verification/gap-analysis-2026-07-04.md`)
- [x] Gap remediation — ADR-001/002, progression-engine, field-agent-playbook, revenue/competitive docs
- [x] Certification criteria unified across PRD, AS-09, BRAIN, certification-rules
- [x] Stakeholder decisions OQ-01, OQ-13–OQ-18, OQ-20 recorded
- [x] Engineering audit (`verification/engineering-audit-2026-07-04.md`) — 42 findings across 10 lenses
- [x] Draft ADRs ADR-003–007 (modular monolith, stack, channels, queue, multi-vertical)
- [x] `wiki/architecture/engineering-standards.md` authored
- [x] ADR-003–007 **accepted** (2026-07-07)
- [x] Post-audit specs: threat-model, capacity-plan, data-governance, platform-kernel, module-contracts, ussd-session-state-machine, cicd, infrastructure, observability
- [x] OpenAPI stub `wiki/api/godai-v1.yaml`
- [x] Sprint 0 tasks remediated (S0-53–S0-58 added; spec ref guide + key acceptance criteria)
- [x] database-schema.md extended (23 tables)
- [x] Wiki consolidation — all specs/ADRs/sprints/OpenAPI under `wiki/`
- [x] **S0-39** — Prisma schema (23 tables) + initial migration
- [x] **S0-56** — docker-compose (Postgres host port **5433**, Redis 6379)
- [x] **S0-27** — API boots; `GET /health` → 200
- [x] **S0-58** — `farm-ops` vertical seeded
- [x] **S0-41** — 47 counties + pilot subcounties/wards seeded
- [x] **S0-42** — Avocado course + 50 lesson stubs seeded
- [x] **S0-43** — 10 quiz stubs (5 questions each) seeded
- [x] Git repo initialized; initial commit on `master`
- [x] `wiki/operations/environment-runbook.md` — local/staging/prod parity steps
- [x] Reference seeds + Kenya location data committed (`ca2db8a`)
- [x] **S0-33** — CI workflow (lint, typecheck, test, boundaries, Spectral)
- [x] **S0-53** — Spectral OpenAPI lint (`.spectral.yaml` + `npm run lint:openapi`)
- [x] **S0-54** — dependency-cruiser boundary rules in CI
- [x] **S0-57** — `ChannelGateway` / `UssdAdapter` interfaces + mock unit test
- [x] **S0-29** — Prettier, Husky pre-commit (lint-staged), `format:check` in CI
- [x] **S0-34** — staging CD workflow (`deploy-staging.yml`; ECS gated on `STAGING_DEPLOY_ENABLED`)
- [x] **S0-35** — API `Dockerfile` + `.dockerignore` (multi-stage monorepo build)
- [x] **S0-31** — Branch strategy (`main` / `develop` / `feat/*`); [branch-strategy.md](wiki/operations/branch-strategy.md)
- [x] **S0-38** — VPS staging deploy path + smoke checklist (tooling ready)
- [x] **S1-01–S1-10** — Sprint 1 auth stack, integration tests, **Gate 1** (10 users)
- [x] **VPS dev tunnel** — `https://gran-api.felixmarvindev.tech` → local API via SSH (verified)
- [x] **Sprint 2 task breakdown** — S2-01 done; S2-02–S2-14 registered in INDEX

- [x] **S2-02** — `AfricasTalkingUssdAdapter` + unit tests (8 passing)
- [x] **S2-03** — `UssdSessionStore` (Redis + memory, 180s TTL)
- [x] **S2-04** — `UssdEngine` session lifecycle (10 tests)
- [x] **S2-05** — Entry router + registered placeholder (4 tests)
- [x] **S2-06** — `LocationSearchService` (11 tests, TC-21–26)
- [x] **S2-07** — Registration USSD screens 1–4 (9 tests, TC-14/25/26)
- [x] **S2-08** — Registration USSD screens 5–8 (11 tests, sub-county/ward/user type/channel)
- [x] **S2-09** — Registration screens 9–10 + IdentityService port (14 tests, TC-01/TC-13)
- [x] **S2-10** — `POST /v1/webhooks/ussd/africas-talking` (4 supertest tests)
- [x] **S2-12** — USSD registration integration test (TC-01/TC-13, `npm run test:ussd`)
- [x] **S2-11** — USSD unit tests (67+ tests across channels + api)
- [x] **S2-13** — AT sandbox wiring runbook + `tunnel:verify:ussd`
- [x] **S2-14** — Sprint 2 exit checklist (`sprint-2-exit.md`); Felix verified sandbox dial
- [x] **S0-15–S0-17** — AT sandbox account, USSD app, callback URL (dev tunnel)
- [x] **OTP fix** — send on screen 8→9 (`e00a61c`)
- [x] **S3-01** — Sprint 3 tasks registered (`wiki/sprints/sprint-3/tasks.md`)
- [x] **S3-02** — `CourseRepository` + `EnrolmentRepository` in `@godai/gran`; `courses.slug` migration
- [x] **S3-03** — `EnrolmentService.enrol` (one active; event hook)
- [x] **S3-04** — `CourseCatalogService` (categories, course menus, ≤182 chars)
- [x] **S3-05** — `POST/GET /v1/enrolments` (access JWT); `npm run test:enrolment`
- [x] **S3-06** — `EnrolmentUssdHandler` (category → course → enrol)
- [x] **S3-07** — Entry router: registration / enrolment / main_menu
- [x] **S3-08** — Main menu USSD shell (options stub “Available soon”)
- [x] **S3-09** — `npm run import:lessons` (Markdown → DB, USSD chunking, idempotent)
- [x] **S3-10** — Publish validation (160–300 words; `--allow-short` for stubs); weeks 1–2 publishable
- [x] **S3-14 (partial)** — TC-02 + TC-15 in `npm run test:ussd`; keyword parser still S3-12
- [x] **S3-11** — Meta WA webhook GET hub challenge + POST ingest + `webhook_events` idempotency
- [x] **S3-12** — `parseKeyword` + `InboundKeywordHandler` (confirm read / DONE stub / HELP / STOP pause)
- [x] **S3-14** — TC-02 USSD + keyword unit suite (`test:ussd`, `test:keywords`)
- [x] **S3-13** — SMS outbox + VasPro adapter; OTP / reg welcome / enrolment / STOP / RESUME
- [x] **USSD welcome-back** — personalized entry; paused enrolment resume path
- [x] **S3-15** — Sprint 3 exit checklist signed (`sprint-3-exit.md`)
- [x] **SMS_ALLOWLIST** — live VasPro gated in development/test
- [x] **S4-01** — Sprint 4 tasks registered (`wiki/sprints/sprint-4/tasks.md`)
- [x] **S4-02** — Lesson + LessonLog repositories (`packages/gran`)
- [x] **S4-03** — LessonDeliveryService (select, log, advance)
- [x] **S4-04** — Lesson channel router + outbox (WA / SMS)
- [x] **S4-05** — Scheduler BullMQ + JobQueue scaffold (`@godai/scheduler`)
- [x] **S4-06** — Daily lesson cron Mon–Fri 8:00 AM EAT (opt-in via `LESSON_CRON_ENABLED`)
- [x] **S4-07** — Manual lesson dispatch `POST /v1/admin/lessons/dispatch` (Gate 2)
- [x] **S4-08** — Meta WA `gran_lesson_delivery_v1` send (dev log without credentials)
- [x] **S4-09** — Confirm-read E2E with delivered lesson_logs (`onReadConfirmed` hook)
- [x] **S4-10** — 3-day unconfirmed lesson reminder (`gran_lesson_reminder_v1`)
- [x] **S4-11** — USSD Read Today's Lesson (≤5 screens, Continue/Restart/Menu)
- [x] **S4-12** — Main menu option 1 → lesson pull
- [x] **S4-13** — Gate 2 suite TC-03/04/05/19 (`npm run test:lessons`)
- [x] **S4-14** — Sprint 4 exit checklist + **Gate 2** signed (`sprint-4-exit.md`)
- [x] **S5-01** — Sprint 5 tasks registered (`wiki/sprints/sprint-5/tasks.md`)
- [x] **S5-02** — Quiz + QuizAttempt repositories (`packages/gran`)
- [x] **S5-03** — QuizService (unlock, score, mastery gate)
- [x] **S5-04** — Quiz unlock notification after 5th lesson (`gran_quiz_unlock_v1`)
- [x] **S5-05** — Quiz result templates pass/fail (`notifyQuizResult`)
- [x] **S5-06** — USSD quiz flow (5 MCQ)
- [x] **S5-07** — Main menu → Take Quiz
- [x] **S5-08** — WA / keyword QUIZ entry (USSD dial hint)
- [x] **S5-10** — My Progress service + USSD screen
- [x] **S5-11** — Main menu → My Progress
- [x] **S5-12** — Assignment DONE keyword → `assignments.submitted`
- [x] **S5-13** — Gate 3 tests TC-06/07/08/11 (`npm run test:quiz`)
- [x] **S5-14** — Sprint 5 exit / Gate 3 sign-off
- [x] **S5-09** — 3-day quiz reminder job (`gran_quiz_reminder_v1`)
- [x] **S6-01** — Sprint 6 tasks registered
- [x] **S6-02** — CertificateRepository
- [x] **S6-03** — CertificationEligibilityService (ADR-001)
- [x] **S6-04** — PDF generator + local/S3 storage port
- [x] **S6-05** — Issue certificate + delivery/remedial notify
- [x] **S6-06** — Public verify `GET /certificates/verify/:code`
- [x] **S6-07** — Authenticated list + `POST /certificates/generate`
- [x] **S6-08** — USSD My Certificates + menu option 5
- [x] **S6-09** — Keyword CERT (issued/eligible/not yet)
- [x] **S6-10** — Admin assignment submissions list
- [x] **S6-11** — Blocked-week list + stub notify
- [x] **S6-12** — Admin lesson/quiz content patch + publish
- [x] **S6-13** — `npm run test:cert` (41 passed) + runbook
- [x] **S6-14** — Sprint 6 exit checklist signed (Gate 4 UAT → Sprint 7)
- [x] **S7-01** — Sprint 7 tasks registered
- [x] **S7-02** — Gate 4 UAT scorecard (`gate4-uat-scorecard.md`)
- [x] **S7-03** — E2E critical path (`npm run test:e2e`, 3 passed)
- [x] **S0-28** — `apps/admin-web` Next.js + Tailwind scaffold (`npm run dev:admin`)
- [x] **WasenderAPI WhatsApp** — `WhatsAppSender` port; Wasender send/inbound adapters; outbox + `/v1/webhooks/whatsapp/wasender`; keyword replies sent; seed/env/docs + smoke checklist
- [x] **S8-02** — Admin RBAC: access JWT `role` from `users.user_type`; `requireAdminRole` on `/v1/admin/*`; admin-web rejects non-admin; OQ-21 → custom JWT
- [x] **S8-03** — `GET /v1/users/:msisdn` requires access JWT (self or admin); USSD uses IdentityService directly
- [x] **S8-04** — National ID AES-256-GCM + HMAC unique hash; `NATIONAL_ID_KEY`; backfill script
- [x] **S8-05** — ConsentLog on register (+ WhatsApp when opted in); `GET /v1/admin/users/:id/consents`
- [x] **S8-06** — Keyword replies via WA outbox (`wa-keyword:…` idempotency) + flush; `test:keywords` includes outbound
- [x] **S8-07** — Week-blocked real WA/SMS notify (`notifyWeekBlocked`) + flush; stub channel removed
- [x] **S8-08** — Domain events persisted to `audit_events` (catalog envelope + correlation id)
- [x] **S8-09** — `GET /v1/admin/users` (+ detail) and admin-web Learners page
- [x] **S8-10** — Outbox/DLQ list + idempotent retry; `/outbox` triage UI
- [x] **S8-11** — Admin Lessons + Quizzes pages (list/edit/publish + blocked)
- [x] **S8-12** — Content studio expand (`POST …/expand` + `/lessons` Expand with AI); Weeks 1–2 markdown expanded to 160–300 words
- [x] **S8-13** — MCQ generate (`POST …/weeks/:n/generate`) + edit-rate audit; Weeks 1–2 five reviewed questions (seed + wiki)
- [x] **S8-14** — Sprint 8 exit checklist signed; carryovers → Sprint 9
- [x] **S9-02** — `EngagementRiskService` + `engagement_risk_scores` + nightly `RISK_CRON` job
- [x] **S9-03** — 14-day `gran_reengagement_v1` scan/fan-out; paused/STOP skipped; episode idempotency
- [x] **S9-04** — Risk triage queue (`/admin/risk-queue` + admin `/risk`); CSV export; agent notes; SOP updated
- [x] **S9-05** — Remediation recap → supervised retest; `remediation_plans`; admin unlock
- [x] **S9-06** — Unit-economics dashboard + `wiki/commercial/messaging-cost-model.md` (EA-021)
- [x] **S9-07** — Signed QR certificate + public verifier (OQ-23)
- [x] **S9-08** — S3/MinIO certificate storage + migrate script
- [x] **S9-09** — Certificate verification analytics (`gran.certificate.verified` + admin UI)
- [x] **S9-10 (eng)** — Weeks 3–10 lessons expanded + published (160–300); W1–10 MCQ bank seeded (agronomist field sign-off still pending)
- [x] **S9-11** — Gate 5 `npm run test:evolution` (risk / re-engage / remediation / QR)
- [x] **S9-12** — Sprint 9 engineering exit signed; GA-003 agronomist carry to Sprint 10
- [x] **S10-01** — Sprint 10 tasks registered
- [x] **S10-02** — WA image/audio ingest + media_assets + ObjectStorage
- [x] **S10-03** — Assignment media proof attach + admin approve/flag queue
- [x] **S10-04** — Field-agent console role + `agent_learners` cohort scope
- [x] **S10-05** — Assisted + batch registration; identity vouch + admin MSISDN patch
- [x] **S10-06** — GRAN Tutor closed beta (corpus-grounded WA Q/A + kill switch)
- [x] **S7-07** — Production channel cutover checklist (`wiki/operations/production-channel-cutover.md`)
- [x] **S7-08** — Production deploy + smoke runbook, `smoke:production`, deploy-production CI
- [x] **Ops** — `prisma migrate deploy` + `db:seed` + W1–2 lesson import/publish (Docker Postgres)

## In Progress

- **Sprint 10** — Pilot Superpowers + prod resume (**S7-09** observability next)
- **S9-10 / GA-003** — Agronomist field sign-off (carry)
- **S7** parallel — Meta templates / soft-launch content (S7-06+)

## Blockers

- **GA-003 / S9-10** — Lessons + MCQs are studio-complete in wiki/DB; **agronomist per-week sign-off** still required before closing S7-04/S7-05 and retiring `--allow-short`.
- **S0-22** Meta WA templates not approved — Phase 1 default is Wasender; Meta cutover via `WHATSAPP_PROVIDER=meta` (**S7-06**).

## Next Actions (ordered)

1. **S7-09** Observability for pilot
2. **Agronomist review** Weeks 1–10 lessons + MCQs (closes S9-10 / S7-04 / S7-05 / GA-003)
3. **Wasender smoke** + field re-review
4. **S7-06** Meta template tracking (parallel)
5. Fill Economics snapshot after live traffic
6. Re-run Gates 1–4 + `test:e2e` with Postgres
7. Resume S7-09+ observability / UAT as capacity allows

## Decisions Log

| Date       | Decision                                                                                     | Rationale                                                                                       |
| ---------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 2026-07-20 | **OQ-23 cert verify** — public URL + HMAC-SHA256 QR (`CERT_VERIFY_SECRET`); Ed25519 deferred | Tamper-detectable QR without asymmetric key ops for Phase 1                                     |
| 2026-07-04 | Use **SME Ops** as canonical ops module; Farm Ops = agri vertical                            | Platform serves kinyozi, salons, retail — not agri-only                                         |
| 2026-07-04 | Monorepo in `gran/project/` (`apps/` + `packages/` + `wiki/`)                                | Single workspace — code under apps/packages, specs under wiki/                                  |
| 2026-06-28 | Agro-Shop positioned as POS; embedded finance at supplier                                    | Stakeholder input (Izaq Kamau)                                                                  |
| 2026-07-04 | Provider-agnostic channel adapters (USSD/WA/SMS)                                             | No vendor lock-in; AT/Meta = Phase 1 defaults                                                   |
| 2026-07-04 | All lesson content from DB/CMS at runtime                                                    | `wiki/content/` is seed only; scalable content ops                                              |
| 2026-07-04 | Modular monolith + async queue for delivery                                                  | Horizontal scale; 50k learners target                                                           |
| 2026-07-04 | Red-team gap analysis completed                                                              | 73 findings in `verification/gap-analysis-2026-07-04.md`                                        |
| 2026-07-04 | **Cert criteria (OQ-13):** 7/10 weeks @ 80%, ≥7 assignments, all quizzes, ≥40 confirmations  | ADR-001; unified PRD/AS-09                                                                      |
| 2026-07-04 | **Channel (OQ-18):** WhatsApp-primary opt-in; SMS fallback; USSD reg/quiz/pull               | Resolves north star vs persona conflict                                                         |
| 2026-07-04 | **Assignments (OQ-16):** Honor DONE for pilot                                                | R-11 fraud risk accepted                                                                        |
| 2026-07-04 | **Revenue (OQ-20):** Grant-funded pilot; commercial TBD post-pilot                           | revenue-model.md                                                                                |
| 2026-07-04 | **Identity (OQ-14/15):** One MSISDN owner; agent vouch recovery                              | ADR-002                                                                                         |
| 2026-07-04 | **USSD label (OQ-01):** Run Business                                                         | Multi-SME menu                                                                                  |
| 2026-07-04 | **Cert verify API (OQ-17):** Phase 1 public endpoint                                         | api-spec.md                                                                                     |
| 2026-07-04 | **Voice/IVR (OQ-19):** Phase 2 defer                                                         | Pilot scope                                                                                     |
| 2026-07-04 | Engineering audit complete — 42 findings, Top 10 pre-Sprint-0 gates                          | `verification/engineering-audit-2026-07-04.md`                                                  |
| 2026-07-07 | **ADR-003–007 accepted**                                                                     | Modular monolith, Node/Prisma stack, ChannelGateway, BullMQ→SQS, multi-vertical                 |
| 2026-07-07 | Agent core at project root                                                                   | BRAIN, AGENTS, STATE outside `wiki/`; specs stay in `wiki/`                                     |
| 2026-07-04 | **Queue (ADR-006):** BullMQ pilot → SQS at 50k+                                              | OQ-11 closed                                                                                    |
| 2026-07-04 | **Boundaries (ADR-003):** modular monolith monorepo                                          | Extraction path documented                                                                      |
| 2026-07-04 | **Channels (ADR-005):** unified ChannelGateway + outbox/DLQ                                  | Idempotency spec                                                                                |
| 2026-07-04 | **Multi-vertical (ADR-007):** verticals + business_profiles tables                           | Config-driven extensibility                                                                     |
| 2026-07-07 | **Local Postgres port 5433**                                                                 | Avoid conflict with host Postgres on 5432                                                       |
| 2026-07-07 | **USSD location UX**                                                                         | County: number (1–47) or name → confirm; browse shows `code name`; sub-county/ward: name search |
| 2026-07-07 | **Staging on VPS** (S0-07 deferred)                                                          | AWS at prod go-live; `develop` → VPS Docker Compose via `deploy-vps.sh`                         |
| 2026-07-08 | **SMS provider not required for Sprint 1**                                                   | OTP via dev log + `devOtp`; AT `SmsAdapter` at S0-15 / channel provider work                    |

| 2026-07-08 | **Gate 1 passed** — 10 MSISDNs via `npm run test:gate1` | Sprint 1 exit criteria met |

| 2026-07-08 | **VPS dev tunnel** — local API via SSH + nginx; no deploy yet | AT/Meta callback URLs before Sprint 2 |

| 2026-07-08 | **Dev API URL:** `gran-api.felixmarvindev.tech` (SSH tunnel, no VPS deploy) | AT/Meta webhook registration for Sprint 2 |

| 2026-07-08 | **Sprint 2 exit** — USSD registration on AT sandbox; TC-12 resume deferred P2 | `at-sandbox-ussd.md`, OTP fix on screen 8→9 |

| 2026-07-08 | **Sprint 3 scope** — Enrolment USSD + lesson import + WA keyword parser; lesson push deferred S4 | `wiki/sprints/sprint-3/tasks.md` |

| 2026-07-11 | **courses.slug** — unique slug for catalog lookup (`avocado-farming`) | Enables `findCourseBySlug`; S3-02 |

| 2026-07-11 | **Lesson import** — `--allow-short` for stub publish (dev only); agronomist gate before pilot | GA-003 / S0-45 |

| 2026-07-11 | **Phase 1 SMS = VasPro** — milestone SMS via outbox; WA prefer deferred to S4/S0-22 | Provider-agnostic `SmsAdapter` |

| 2026-07-12 | **Sprint 3 exit** — TC-02 sandbox + VasPro SMS + automated suite green | `sprint-3-exit.md` |

| 2026-07-12 | **Sprint 4 scoped** — scheduler, WA/SMS lesson push, USSD pull; Gate 2 <60s | `wiki/sprints/sprint-4/tasks.md` |

| 2026-07-12 | **Gate 2 passed** — dispatch → deliver <60s via `npm run test:lessons` (37); unit 222 | `sprint-4-exit.md`; TC-03/04/05/19 |

| 2026-07-12 | **Gate 3 passed** — unlock/pass/retake/progress via `npm run test:quiz` (32); unit 267 | `sprint-5-exit.md`; TC-06/07/08/11 |

| 2026-07-12 | **Sprint 5 scoped** — quiz unlock, USSD/WA quiz, mastery gate, My Progress, DONE; Gate 3 | `wiki/sprints/sprint-5/tasks.md` |

| 2026-07-12 | **Sprint 6 scoped** — cert PDF, eligibility, verify, USSD My Certificates, minimal admin | `wiki/sprints/sprint-6/tasks.md` |

| 2026-07-12 | **Sprint 7 scoped** — Gate 4 UAT, E2E, content gate, prod deploy, 50-user soft launch | `wiki/sprints/sprint-7/tasks.md` |

| 2026-07-12 | **Sprint 6 exit** — cert engine + admin P2; Gate 4 UAT deferred to Sprint 7 | `sprint-6-exit.md`; `npm run test:cert` |

| 2026-07-19 | **Next-evolution track adopted** — Sprints 8–10 scoped from innovation analysis; deferred S7-07–S7-13 resume in Sprint 10; B-11–B-15 added | Innovation analysis (canvas 2026-07-19); enablers (RBAC, consent, PII encryption, event spine) sequenced before features |
| 2026-07-19 | **Phase 1 WhatsApp = WasenderAPI** (`WHATSAPP_PROVIDER=wasender` default); Meta stays behind `WhatsAppSender` for later cutover | Free-form text unblocks pilot without Meta template gate; no vendor lock-in |
| 2026-07-19 | **OQ-21 closed** — custom JWT with `role` claim for admin CMS (Clerk deferred) | Phase 1 simplicity; `users.user_type=admin` is source of truth |
| 2026-07-19 | **S8-12 agronomist sign-off (studio v1)** — Weeks 1–2 lesson bodies expanded to 160–300 words via deterministic studio expander (LLM path available with `LLM_API_KEY`); content lead reviewed as interim agronomist gate for Sprint 8. Field agronomist re-review before soft launch (OQ-07). | Closes studio Done-when for W1–2; GA-003 partially reduced |
| 2026-07-19 | **S8-13 expert edit rate** — `admin.quiz.mcq_generated` / `admin.quiz.mcq_reviewed` audit actions; `GET …/edit-rate` aggregates edited/reviewed for Weeks 1–2 reviewed banks | Studio quality metric for LLM assist |
| 2026-07-19 | **Sprint 8 exited** — Foundations & Trust; carryovers in `sprint-8-exit.md` (DB import, cert unit flake, field agronomist, Wasender smoke) | Unlocks Sprint 9 |
| 2026-07-19 | **S9-02 risk thresholds** — defaults Day 3/14/21; env-overridable; inactive ≥14d forces high (FR-08) | Documented in engagement-risk.md |
| 2026-07-19 | **S9-03 re-engagement** — once per inactivity episode via outbox idempotency; STOP/paused skipped | FR-08 wired on RISK_CRON |

### Session 2026-07-20 (S7-08 production deploy)

**Agent:** Cursor

**Worked on:** S7-08 Production deploy + smoke

**Completed:**

- [x] `wiki/operations/production-deploy-smoke.md` (ECS + VPS paths, secrets, sign-off)
- [x] `scripts/smoke-production.sh` + `scripts/deploy-production.sh`
- [x] `.github/workflows/deploy-production.yml` + `.env.production.example`
- [x] `npm run smoke:production` / `deploy:production`; INDEX/tasks marked done

**In progress:**

- [ ] Execute deploy window against live prod (ops sign-off table)
- [ ] S7-09 observability for pilot

**Next actions:**

1. S7-09

### Session 2026-07-20 (S7-07 cutover checklist)

**Agent:** Cursor

**Worked on:** S7-07 production channel cutover checklist

**Completed:**

- [x] `wiki/operations/production-channel-cutover.md` (AT / Wasender / Meta / SMS allowlist / secrets / smoke)
- [x] Linked from channel-ops + environment-runbook; INDEX/tasks marked done

**In progress:**

- [ ] S7-08 production deploy + smoke
- [ ] Agronomist sign-off (S9-10 / GA-003)

**Next actions:**

1. S7-08

### Session 2026-07-20 (S10-06 GRAN Tutor)

**Agent:** Cursor

**Worked on:** S10-06 GRAN Tutor closed beta

**Completed:**

- [x] Unknown WA path → Tutor (progress-scoped published corpus + LLM)
- [x] `TUTOR_BETA_ENABLED` kill switch + MSISDN allowlist + ≤10 consents
- [x] `ConsentType.tutor_beta` + admin opt-in + `GET /admin/tutor/qa` audit

**In progress:**

- [ ] S10-07 / S7-07 production track
- [ ] Agronomist sign-off (S9-10 / GA-003)

**Next actions:**

1. S10-07 or S7-07

### Session 2026-07-20 (S10-05 assisted reg)

**Agent:** Cursor

**Worked on:** S10-05 assisted / group registration

**Completed:**

- [x] `/v1/console/assisted-register` + batch; auto cohort + enrol + consent
- [x] Identity vouch + `PATCH /v1/admin/users/:id/msisdn`
- [x] Agent Register UI + TC-27

**In progress:**

- [ ] S10-06 Tutor beta
- [ ] Agronomist sign-off (S9-10 / GA-003)

**Next actions:**

1. S10-06

### Session 2026-07-20 (S10-04 field-agent console)

**Agent:** Cursor

**Worked on:** S10-04 field-agent role + cohort console

**Completed:**

- [x] `agent_learners` + `requireConsoleRole` / cohort scope on risk + users
- [x] Admin Cohorts UI; agent nav; playbook console-first
- [x] Migrations applied locally

**In progress:**

- [ ] S10-05 assisted registration
- [ ] Agronomist sign-off (S9-10 / GA-003)

**Next actions:**

1. S10-05

### Session 2026-07-20 (S10-03 assignment proof)

**Agent:** Cursor

**Worked on:** S10-03 assignment proof + review queue

**Completed:**

- [x] `proof_status` on assignments; media → open week attach
- [x] Admin approve/flag + Assignments UI review queue
- [x] Migrations applied locally (`media_assets` + `assignment_proof`)

**In progress:**

- [ ] S10-04 field-agent console
- [ ] Agronomist sign-off (S9-10 / GA-003)

**Next actions:**

1. S10-04

### Session 2026-07-20 (S10-02 WA media)

**Agent:** Cursor

**Worked on:** S10-02 inbound WA image/audio ingest

**Completed:**

- [x] Meta + Wasender media parse; Meta Graph download; ObjectStorage; `media_assets`
- [x] Size/mime + noop virus scan; webhook wiring; unit tests

**In progress:**

- [ ] S10-03 assignment proof
- [ ] Agronomist sign-off (S9-10 / GA-003)

**Next actions:**

1. S10-03

### Session 2026-07-20 (S9-12 exit → Sprint 10)

**Agent:** Cursor

**Worked on:** S9-12 Sprint 9 engineering exit

**Completed:**

- [x] `npm run test` — 421 passed / 27 skipped
- [x] Sprint 9 exit checklist signed (eng); GA-003 carry logged
- [x] S9-12 done; Sprint 10 active

**In progress:**

- [ ] S10-02 WA media ingest
- [ ] Agronomist sign-off (S9-10 / GA-003)

**Next actions:**

1. S10-02

### Session 2026-07-20 (S9-11 Gate 5)

**Agent:** Cursor

**Worked on:** S9-11 Gate 5 evolution suite

**Completed:**

- [x] `npm run test:evolution` / `test:gate5` + `gate5.evolution.test.ts` (39 tests)

**In progress:**

- [ ] S9-12 sprint exit
- [ ] Agronomist sign-off (S9-10)

**Next actions:**

1. S9-12

### Session 2026-07-20 (S9-10 content + reengagement fix)

**Agent:** Cursor

**Worked on:** fix reengagement WA payload export; S9-10 lesson expand + MCQ bank

**Completed:**

- [x] `buildReengagementTemplatePayload` export (dev crash fix)
- [x] Expand + publish Weeks 3–10 lessons (40) without `--allow-short`
- [x] `REVIEWED_MCQ_BANK` Weeks 3–10; seed + wiki quiz sync

**In progress:**

- [ ] Agronomist sign-off (blocks full S9-10 / S7-04/05 close)
- [ ] S9-11 Gate 5 suite

**Next actions:**

1. S9-11 Gate 5
2. Agronomist review W3–10

### Session 2026-07-20 (S9-09 verify analytics)

**Agent:** Cursor

**Worked on:** S9-09 Certificate verification analytics

**Completed:**

- [x] `gran.certificate.verified` on every verify hit with `source`
- [x] `GET /v1/admin/certificate-verifications` + admin `/verifications`

**In progress:**

- [ ] S9-10 content completion

**Next actions:**

1. S9-10

### Session 2026-07-20 (S9-08 S3 storage)

**Agent:** Cursor

**Worked on:** S9-08 S3 certificate storage

**Completed:**

- [x] `S3CertificateStorage` put/get via `@aws-sdk/client-s3` (MinIO endpoint)
- [x] Local→S3 migrate helper + `scripts/migrate-certs-to-s3.ts`
- [x] docker compose `--profile certs` MinIO; integration test green

**In progress:**

- [ ] S9-09 certificate verification analytics

**Next actions:**

1. S9-09

### Session 2026-07-20 (S9-07 signed QR)

**Agent:** Cursor

**Worked on:** S9-07 Signed QR certificate + verifier page (OQ-23)

**Completed:**

- [x] HMAC-SHA256 sign/verify helpers + PDF QR embed
- [x] `CERT_VERIFY_SECRET` / `CERT_VERIFY_PUBLIC_BASE` wired into issue path
- [x] Verify API `sig`/`issued` → `signatureValid`; public `/verify/[code]`
- [x] OQ-23 resolved; api-spec + OpenAPI updated

**In progress:**

- [ ] S9-08 S3 certificate storage

**Next actions:**

1. S9-08

**Decisions (if any):**

| Date       | Decision                                      | Rationale                                  |
| ---------- | --------------------------------------------- | ------------------------------------------ |
| 2026-07-20 | OQ-23: public URL + HMAC QR (not Ed25519 yet) | Phase 1 tamper detection without key infra |

### Session 2026-07-20 (S9-06 + Docker ops)

**Agent:** Cursor

**Worked on:** Docker migrate/seed; S9-06 unit-economics dashboard

**Completed:**

- [x] `prisma migrate deploy` (national_id_hash, engagement_risk, admin_notes, remediation_plans)
- [x] `db:seed` + W1–2 lesson import `--publish --allow-short`
- [x] `GET /v1/admin/unit-economics` + admin `/economics`
- [x] USSD `ussd.session_started` audit; `messaging-cost-model.md`

**In progress:**

- [ ] S9-07 signed QR certificate

**Next actions:**

1. S9-07

### Session 2026-07-19 (S9-05 Remediation)

**Agent:** Cursor

**Worked on:** S9-05 Remediation recap → retest flow

**Completed:**

- [x] Persist `quiz_attempts.answers_json`; `remediation_plans` + migration
- [x] Recap message from missed Q→lesson; confirm unlocks attempt 3
- [x] USSD/WA status paths; admin `POST …/blocked/unlock`
- [x] Progression-engine + api-spec updated

**In progress:**

- [ ] S9-06 unit-economics dashboard

**Next actions:**

1. S9-06
2. Ops: migrate remediation_plans when Postgres up

### Session 2026-07-19 (S9-04 Risk triage)

**Agent:** Cursor

**Worked on:** S9-04 Risk triage queue in admin

**Completed:**

- [x] `GET /v1/admin/risk-queue` + CSV export; ranks by score
- [x] `users.admin_notes` + `PATCH /v1/admin/users/:id/notes`
- [x] Admin `/risk` UI (score, last activity, county, agent notes)
- [x] Pilot + field-agent SOPs point at queue instead of manual pulls

**In progress:**

- [ ] S9-05 remediation recap → retest

**Next actions:**

1. S9-05
2. Ops: migrate `admin_notes` when Postgres up

### Session 2026-07-19 (S9-03 Re-engagement)

**Agent:** Cursor

**Worked on:** S9-03 14-day re-engagement job (FR-08)

**Completed:**

- [x] `listReengagementTargets` + `reengageLearner` (WA/SMS)
- [x] `scan_reengagement` / `reengage_user` jobs on nightly RISK_CRON
- [x] Episode idempotency; unit tests

**In progress:**

- [x] S9-04 risk triage admin

**Next actions:**

1. S9-05

### Session 2026-07-19 (S9-02 Engagement risk)

**Agent:** Cursor

**Worked on:** S9-02 Engagement risk score service + nightly job

**Completed:**

- [x] Pure `scoreEngagementRisk` rules + unit tests
- [x] `EngagementRiskService` + `engagement_risk_scores` migration
- [x] `RISK_CRON` nightly enqueue + worker hook; STOP writes `enrolment.paused` audit
- [x] Threshold docs (`wiki/architecture/engagement-risk.md`)

**In progress:**

- [ ] S9-03 14-day re-engagement

**Blockers:**

- Migrate when Postgres up

**Next actions:**

1. S9-03

### Session 2026-07-19 (S8-14 Sprint 8 exit)

**Agent:** Cursor

**Worked on:** S8-14 Sprint 8 exit checklist

**Completed:**

- [x] `sprint-8-exit.md` signed with carryovers + owners
- [x] INDEX/tasks S8-14 done; STATE → Sprint 9 active

**In progress:**

- [ ] Sprint 9 start (S9-02 or S9-10)

**Blockers:**

- Postgres/Docker for lesson import + gate re-run

**Next actions:**

1. Sprint 9
2. Ops import when Docker available

### Session 2026-07-19 (S8-13 MCQ assist)

**Agent:** Cursor

**Worked on:** S8-13 MCQ generation assist

**Completed:**

- [x] `POST /v1/admin/quizzes/weeks/:n/generate` + edit-rate endpoint
- [x] Deterministic reviewed banks Weeks 1–2 (4 options); LLM path when keyed
- [x] `/quizzes` Generate MCQs UI; seed + wiki updated
- [x] PATCH records expert edit rate in audit_events

**In progress:**

- [ ] S8-14 exit checklist

**Blockers:**

- Postgres/Docker unavailable for live seed import

**Next actions:**

1. S8-14
2. `db:seed` when Docker up

### Session 2026-07-19 (S8-12 Content studio)

**Agent:** Cursor

**Worked on:** S8-12 Content studio v1 — AI lesson expansion + review

**Completed:**

- [x] `LlmClient` port + OpenAI-compatible adapter; deterministic fallback
- [x] `POST /v1/admin/lessons/:id/expand` + admin-web “Expand with AI”
- [x] `npm run expand:lessons` — Weeks 1–2 markdown → 160–300 words
- [x] OpenAPI + api-spec; INDEX/tasks done; agronomist sign-off in decisions log

**In progress:**

- [ ] DB import `--weeks=1-2 --publish` when Postgres available
- [ ] S8-13 MCQ assist

**Blockers:**

- Local Postgres not running at import time (127.0.0.1:5433)

**Next actions:**

1. `docker compose up -d` then `npm run import:lessons -- --weeks=1-2 --publish`
2. S8-13

### Session 2026-07-19 (S8-11 Lessons/Quizzes UI)

**Agent:** Cursor

**Worked on:** S8-11 Admin Lessons + Quizzes pages

**Completed:**

- [x] `GET /v1/admin/lessons` + `GET /v1/admin/quizzes/questions`
- [x] Live `/lessons` (edit/publish with word-count errors) and `/quizzes` (edit + blocked)
- [x] apiFetch nested error.message for ValidationError

**In progress:**

- [ ] S8-12 Content studio v1

**Blockers:**

- None

**Next actions:**

1. S8-12

**Decisions (if any):**

| Date       | Decision                                | Rationale                     |
| ---------- | --------------------------------------- | ----------------------------- |
| 2026-07-19 | Add list GETs required for Done-when UI | Mutate-only APIs insufficient |

### Session 2026-07-19 (S8-10 Outbox/DLQ)

**Agent:** Cursor

**Worked on:** S8-10 Outbox / DLQ admin API + triage UI

**Completed:**

- [x] `GET /v1/admin/outbox` (+ counts), `GET …/dlq`, `POST …/dlq/:id/retry`
- [x] admin-web `/outbox` live with status counts + Retry
- [x] OpenAPI + api-spec updated

**In progress:**

- [ ] S8-11 Lessons + Quizzes admin pages

**Blockers:**

- None

**Next actions:**

1. S8-11

**Decisions (if any):**

| Date       | Decision                                 | Rationale                         |
| ---------- | ---------------------------------------- | --------------------------------- |
| 2026-07-19 | Retry via new outbox `dlq-retry:{dlqId}` | Idempotent; preserves DLQ history |

### Session 2026-07-19 (S8-09 Learners admin)

**Agent:** Cursor

**Worked on:** S8-09 GET /v1/admin/users + Learners UI

**Completed:**

- [x] Paginated list + detail APIs (county/status/enrolment filters)
- [x] admin-web `/learners` live list + drill-in
- [x] OpenAPI + api-spec updated

**In progress:**

- [ ] S8-10 Outbox/DLQ admin

**Blockers:**

- None

**Next actions:**

1. S8-10

**Decisions (if any):**

| Date       | Decision                                    | Rationale                |
| ---------- | ------------------------------------------- | ------------------------ |
| 2026-07-19 | Exclude `userType=admin` from learners list | Keep ops console focused |

### Session 2026-07-19 (S8-08 domain events)

**Agent:** Cursor

**Worked on:** S8-08 Domain event persistence

**Completed:**

- [x] `publishDomainEvent` in platform-kernel → `audit_events`
- [x] Catalog emit points: register, enrol, lesson complete, quiz pass, cert issue, message delivered
- [x] SMS hooks unchanged (chained after persist); unit tests

**In progress:**

- [ ] S8-09 Learners admin UI

**Blockers:**

- None

**Next actions:**

1. S8-09

**Decisions (if any):**

| Date       | Decision                                              | Rationale                                      |
| ---------- | ----------------------------------------------------- | ---------------------------------------------- |
| 2026-07-19 | Full envelope in `payload_json`; `action` = eventType | Fits existing audit_events columns without mig |

### Session 2026-07-19 (S8-07 week-blocked notify)

**Agent:** Cursor

**Worked on:** S8-07 Week-blocked real notify

**Completed:**

- [x] `notifyWeekBlocked` — WA/SMS router + outbox flush (SMS fallback on WA fail)
- [x] Admin + USSD quiz ports wired with sms/WA adapters
- [x] Unit tests prove SMS/WA delivery paths

**In progress:**

- [ ] S8-08 domain event persistence

**Blockers:**

- None

**Next actions:**

1. S8-08

**Decisions (if any):**

| Date       | Decision                                                         | Rationale                                      |
| ---------- | ---------------------------------------------------------------- | ---------------------------------------------- |
| 2026-07-19 | Week-blocked WA uses free-form text body (template id for audit) | Matches Wasender Phase 1; no Meta template yet |

### Session 2026-07-19 (S8-06 keyword outbox)

**Agent:** Cursor

**Worked on:** S8-06 WhatsApp two-way keyword replies

**Completed:**

- [x] `enqueueAndSendKeywordReply` — outbox + idempotency + flush
- [x] Meta/Wasender webhooks use outbox path; `test:keywords` extended

**In progress:**

- [ ] S8-07 week-blocked real notify

**Blockers:**

- None

**Next actions:**

1. S8-07

**Decisions (if any):**

| Date       | Decision                                        | Rationale                                |
| ---------- | ----------------------------------------------- | ---------------------------------------- |
| 2026-07-19 | Keyword replies via outbox then immediate flush | Matches Done-when; keeps DLQ/idempotency |

### Session 2026-07-19 (S8-05 ConsentLog)

**Agent:** Cursor

**Worked on:** S8-05 Consent capture wiring

**Completed:**

- [x] `registration` (+ optional `whatsapp`) consent rows on `IdentityService.register`
- [x] `GET /v1/admin/users/:id/consents` behind admin RBAC
- [x] Policy version `2026-07-01`; unit tests

**In progress:**

- [ ] S8-06 WhatsApp two-way product formalization

**Blockers:**

- None

**Next actions:**

1. S8-06 / S8-07 channel track

**Decisions (if any):**

| Date       | Decision                                  | Rationale          |
| ---------- | ----------------------------------------- | ------------------ |
| 2026-07-19 | Consent written in same TX as user create | Atomic KDPA record |

### Session 2026-07-19 (S8-04 National ID crypto)

**Agent:** Cursor

**Worked on:** S8-04 Encrypt National ID at rest

**Completed:**

- [x] AES-256-GCM encrypt + HMAC unique `national_id_hash` on register
- [x] Migration + `npm run db:backfill-national-id`; `NATIONAL_ID_KEY` env
- [x] Unit tests for crypto + IdentityService dup detection

**In progress:**

- [ ] S8-05 ConsentLog wiring

**Blockers:**

- Envs need migrate + backfill before relying on unique hash for legacy rows

**Next actions:**

1. S8-05 Consent capture wiring

**Decisions (if any):**

| Date       | Decision                            | Rationale                     |
| ---------- | ----------------------------------- | ----------------------------- |
| 2026-07-19 | AES-GCM + HMAC (env key; KMS-ready) | Matches data-governance PII-1 |

### Session 2026-07-19 (S8-03 users lookup)

**Agent:** Cursor

**Worked on:** S8-03 Lock down `GET /v1/users/:msisdn`

**Completed:**

- [x] Access JWT required; self or admin only (401/403/200 tests)
- [x] Gate1 register flow re-auths for access token; USSD path unchanged

**In progress:**

- [ ] S8-04 National ID encryption

**Blockers:**

- None

**Next actions:**

1. S8-04 Encrypt National ID at rest

**Decisions (if any):**

| Date | Decision | Rationale |
| ---- | -------- | --------- |
| —    | —        | —         |

### Session 2026-07-19 (S8-02 Admin RBAC)

**Agent:** Cursor

**Worked on:** S8-02 Admin role + RBAC middleware

**Completed:**

- [x] Access JWTs carry `role` from `users.user_type`
- [x] `requireAdminRole` on all `/v1/admin/*` routes
- [x] admin-web login rejects non-admin
- [x] Learner token → 403 tests; OQ-21 resolved; INDEX/tasks updated

**In progress:**

- [ ] S8-03 users lookup lockdown

**Blockers:**

- Existing access JWTs without `role` are invalid — re-login required

**Next actions:**

1. S8-03 Lock down `GET /v1/users/:msisdn`
2. Promote a pilot MSISDN to `user_type=admin` for console access

**Decisions (if any):**

| Date       | Decision                        | Rationale      |
| ---------- | ------------------------------- | -------------- |
| 2026-07-19 | OQ-21 → custom JWT + role claim | Clerk deferred |

### Session 2026-07-19 (WasenderAPI WhatsApp)

**Agent:** Cursor

**Worked on:** WasenderAPI WhatsApp integration (provider-agnostic ports + Wasender default)

**Completed:**

- [x] `WhatsAppSender` + Wasender/Meta adapters in `@godai/channels`
- [x] Outbox flush + env factory (`WHATSAPP_PROVIDER`, `WASENDER_*`)
- [x] `POST /v1/webhooks/whatsapp/wasender` + keyword reply send
- [x] Seed `wasender_whatsapp_primary`, `.env.example`, integrations + channel-ops docs
- [x] Unit tests + `wiki/operations/wasender-smoke-checklist.md`

**In progress:**

- [ ] Manual smoke with linked Wasender session

**Blockers:**

- Needs live Wasender account + QR-linked session for phone smoke

**Next actions:**

1. Run wasender smoke checklist
2. Continue Sprint 8 (S8-02 RBAC)

**Decisions (if any):**

| Date       | Decision                          | Rationale                      |
| ---------- | --------------------------------- | ------------------------------ |
| 2026-07-19 | Wasender Phase 1 default WhatsApp | Free-form text; Meta swappable |

### Session 2026-07-19 (Sprints 8–10 scoping)

**Agent:** Cursor

**Worked on:** Next-evolution innovation analysis → sprint/task planning (S8-01, S9-01, S10-01)

**Completed:**

- [x] `wiki/sprints/sprint-8/tasks.md` — Foundations & Trust (S8-01–S8-14): RBAC, users-lookup lockdown, National ID encryption, ConsentLog wiring, WA two-way replies, week-blocked real notify, event spine, Learners/outbox/DLQ admin, Lessons+Quizzes UI, content studio v1 + MCQ assist
- [x] `wiki/sprints/sprint-9/tasks.md` — Intelligence & Credential (S9-01–S9-12): risk engine, FR-08 re-engagement, risk triage queue, remediation recap→retest, unit-economics dashboard (EA-021), signed QR cert + verifier (OQ-23), S3 cert storage, verify analytics, GA-003 content closure, Gate 5 suite
- [x] `wiki/sprints/sprint-10/tasks.md` — Pilot Superpowers + Production Resume (S10-01–S10-07): WA media ingest, assignment proof + review queue, field-agent console, assisted/group registration, Tutor beta; S7-07/08/09/11/12 resume; S10-07 subsumes S7-13
- [x] Exit checklist stubs: `sprint-8-exit.md`, `sprint-9-exit.md`, `sprint-10-exit.md`
- [x] INDEX rows S8-01–S10-07; deferred S7 rows annotated "resumes Sprint 10"
- [x] Backlog B-11–B-15 (readiness score, second vertical, B2B verify, voice/IVR, Tutor GA) with triggers
- [x] `roadmap.md` next-evolution table + Gate 5; sprints README extended to Sprint 10

**In progress:**

- [ ] S8-02 Admin role + RBAC (first implementation task)

**Blockers:**

- GA-003 content (attacked by S8-12/S8-13 + S9-10); S0-22 Meta templates (S7-06 unchanged)

**Next actions:**

1. S8-02 RBAC → then trust track S8-03/04/05
2. Channel track S8-06/07 in parallel
3. Admin track S8-09/10/11 (absorbs B-10)

**Agent:** Cursor

**Worked on:** Phase 2 admin-web scaffold

**Completed:**

- [x] `@godai/admin-web` Next 15.5.9 + Tailwind; port 3001; `/backend` rewrite
- [x] Login (OTP / paste JWT); Assignments live; module stubs
- [x] S0-28 signed; B-10 in progress

**Next actions:**

1. Lessons + Quizzes admin UI
2. Users/outbox APIs + UI

### Session 2026-07-12 (S7-03 + prod defer)

**Agent:** Cursor

**Worked on:** E2E critical path; defer production; Phase 2 admin track

**Completed:**

- [x] `npm run test:e2e` (3 passed) — reg→enrol→lesson→quiz→cert
- [x] Runbook + S7-03 signed; S7-07/08/09/11/12/13 → deferred
- [x] Backlog B-10 full admin SPA

**In progress:**

- [ ] S0-28 `apps/admin-web` scaffold

**Next actions:**

1. Scaffold Next.js admin-web (S0-28)
2. Admin UI modules against `/v1/admin/*`

### Session 2026-07-12 (S7-01/S7-02)

**Agent:** Cursor

**Worked on:** Sprint 7 kickoff + Gate 4 scorecard

**Completed:**

- [x] `wiki/sprints/sprint-7/tasks.md` + exit stub + INDEX S7-01–S7-13
- [x] `wiki/verification/gate4-uat-scorecard.md` (TC-01–26)

**In progress:**

- [ ] S7-03 E2E critical-path suite

**Next actions:**

1. S7-03 `test:e2e`
2. S7-04/05 content (parallel)
3. S7-06 Meta template tracking

### Session 2026-07-12 (S6-13/S6-14)

**Agent:** Cursor

**Worked on:** Gate 4 cert suite + Sprint 6 exit

**Completed:**

- [x] `npm run test:cert` / `test:gate4` (41 passed)
- [x] `gate4.integration.test.ts` AS-09 / AS-09b / TC-17
- [x] environment-runbook certification section
- [x] Sprint 6 exit checklist signed

**In progress:**

- [ ] Sprint 7 planning

**Next actions:**

1. Sprint 7 UAT / Gate 4
2. Meta WA template submission

### Session 2026-07-12 (S6-10/S6-11/S6-12)

**Agent:** Cursor

**Worked on:** Admin P2 — assignments, blocked-week notify, lesson/quiz patch

**Completed:**

- [x] `GET /v1/admin/assignments` (course/week filters; dispatch-key gate)
- [x] `GET/POST /v1/admin/quizzes/blocked` + USSD `onWeekBlocked` stub outbox
- [x] `PATCH/POST publish` lessons + `PATCH` quiz questions
- [x] OpenAPI paths + unit tests

**In progress:**

- [ ] S6-13 test:cert

**Next actions:**

1. S6-13 `npm run test:cert` + runbook
2. S6-14 Sprint 6 exit

### Session 2026-07-12 (S6-08/S6-09)

**Agent:** Cursor

**Worked on:** S6-08 USSD My Certificates + S6-09 CERT keyword

**Completed:**

- [x] `CertificatesUssdHandler` + main menu option 5 (code + KDPA disclaimer / empty state)
- [x] `CertKeywordPort` — issued / eligible / not yet + `*384#` hint
- [x] Wired in USSD engine + WA keyword handler

**In progress:**

- [ ] S6-10 admin assignments list

**Blockers:**

- None new

**Next actions:**

1. S6-10–S6-12 admin P2
2. S6-13 test:cert + S6-14 exit

### Session 2026-07-12 (S6-06/S6-07)

**Agent:** Cursor

**Worked on:** S6-06 public verify + S6-07 list/generate API

**Completed:**

- [x] `GET /v1/certificates/verify/:code` (public; holder/course/issuedAt + disclaimer)
- [x] `GET /v1/certificates` + `GET /:userId` (JWT; own only)
- [x] `POST /v1/certificates/generate` (eligibility + issue + notify; 422 AS-09b)
- [x] OpenAPI paths + `certificates.test.ts` (5 passing)

**In progress:**

- [ ] S6-08 USSD My Certificates

**Blockers:**

- None new

**Next actions:**

1. S6-08 USSD My Certificates + menu option 5
2. S6-09 CERT keyword

### Session 2026-07-12 (S6-04/S6-05)

**Agent:** Cursor

**Worked on:** S6-04 PDF/storage + S6-05 issue + notify

**Completed:**

- [x] Minimal PDF generator + KDPA disclaimer
- [x] `LocalCertificateStorage` + S3 stub + env (`CERT_STORAGE*`)
- [x] `CertificateIssueService` (idempotent)
- [x] `issueCertificateAndNotify` delivery / remedial

**In progress:**

- [ ] S6-06 public verify

**Next actions:**

1. S6-06 / S6-07 API routes
2. S6-08 USSD My Certificates

### Session 2026-07-12 (S6-01/S6-02/S6-03)

**Agent:** Cursor

**Worked on:** Sprint 6 kickoff — tasks + cert eligibility core

**Completed:**

- [x] `wiki/sprints/sprint-6/tasks.md` + exit stub + INDEX S6-01–S6-14
- [x] `CertificateRepository` (findByCode / user+course / create)
- [x] `CertificationEligibilityService` (ADR-001 thresholds)

**In progress:**

- [ ] S6-04 PDF generator + storage

**Next actions:**

1. S6-04 PDF + storage port
2. S6-05 issue + notify

### Session 2026-07-12 (S5-09)

**Agent:** Cursor

**Worked on:** S5-09 3-day quiz reminder job

**Completed:**

- [x] `gran_quiz_reminder_v1` SMS/WA copy + idempotency keys
- [x] Eligibility: unlocked ≥3 days, skip paused/passed/max attempts
- [x] Cron `scan_quiz_reminders` + `remind_quiz_user` fan-out
- [x] Unit tests (eligibility, scheduler, notify)

**In progress:**

- [x] Sprint 6 certification (started)

**Next actions:**

1. S6-04 PDF generator

### Session 2026-07-12 (S5-13/S5-14)

**Agent:** Cursor

**Worked on:** S5-13 Gate 3 suite + S5-14 Sprint 5 exit

**Completed:**

- [x] `apps/api/src/gate3.integration.test.ts` (TC-06/07/08/11)
- [x] `npm run test:quiz` / `test:gate3` + runbook docs
- [x] TC-08 fail-then-retake-pass unit coverage
- [x] Sprint 5 exit checklist signed; Gate 3 in STATE

**In progress:**

- [ ] S5-09 quiz reminder (P2)
- [ ] Sprint 6 planning (certification)

**Next actions:**

1. Optional: S5-09 3-day quiz reminder
2. Sprint 6 — certificate eligibility + PDF (Gate 4)

### Session 2026-07-12 (S5-12)

**Agent:** Cursor

**Worked on:** S5-12 Assignment DONE → `assignments.submitted`

**Completed:**

- [x] `AssignmentRepository.markSubmitted` (create/upsert, idempotent)
- [x] `AssignmentService.markDone` (week resolution: ≥5 delivered, not yet submitted)
- [x] `DONE` keyword wired via `AssignmentDonePort` + Prisma port
- [x] Unit tests (repo, service, keyword handler)

**In progress:**

- [x] S5-13 Gate 3 tests (completed later same day)
- [ ] S5-09 quiz reminder (P2)

**Next actions:**

1. Sprint 6 certification
2. Optional: S5-09 quiz reminder

### Session 2026-07-12 (S5-10/S5-11)

**Agent:** Cursor

**Worked on:** S5-10 My Progress + S5-11 menu option 3

**Completed:**

- [x] `ProgressService` aggregates lessons/quizzes/assignments
- [x] USSD My Progress screen + menu option 3
- [x] PROGRESS keyword compact summary
- [x] Menu version `2026-07-12-progress-v1`

**In progress:**

- [x] S5-12 Assignment DONE (completed later same day)

**Next actions:**

1. S5-13 Gate 3 suite

### Session 2026-07-12 (S5-08)

**Agent:** Cursor

**Worked on:** S5-08 WA/keyword QUIZ entry

**Completed:**

- [x] `QUIZ` → unlock/locked/blocked status + dial `*384#`
- [x] `createPrismaQuizKeywordPort` wired in app
- [x] Confirm `1` / STOP / HELP unchanged

**In progress:**

- [ ] S5-10 My Progress

**Next actions:**

1. S5-10 / S5-11 My Progress
2. S5-12 Assignment DONE

### Session 2026-07-12 (S5-06/S5-07)

**Agent:** Cursor

**Worked on:** S5-06 USSD quiz + S5-07 main menu Take Quiz

**Completed:**

- [x] `QuizUssdHandler` intro → 5 MCQ → pass/fail END
- [x] Main menu option 2 → quiz (locked message when <5 lessons)
- [x] `createUssdQuizPort` submits via QuizService + `notifyQuizResult`
- [x] Menu version `2026-07-12-quiz-v1`

**In progress:**

- [ ] S5-08 keyword QUIZ

**Next actions:**

1. S5-08 WA/keyword QUIZ
2. S5-10 My Progress

### Session 2026-07-12 (S5-04/S5-05)

**Agent:** Cursor

**Worked on:** S5-04 quiz unlock notify + S5-05 result templates

**Completed:**

- [x] `notifyQuizUnlock` + day-5 hook in `pushLessonToUser`
- [x] `notifyQuizResult` pass/fail outbox (wire on USSD submit next)
- [x] Copy builders + WA parse for `gran_quiz_*`

**In progress:**

- [ ] S5-06 USSD quiz flow

**Next actions:**

1. S5-06 / S5-07 USSD Take Quiz
2. Call `notifyQuizResult` from quiz submit path

### Session 2026-07-12 (S5-03)

**Agent:** Cursor

**Worked on:** S5-02 repos + S5-03 QuizService

**Completed:**

- [x] Quiz repositories (9 unit tests)
- [x] `QuizService` unlock / score / pass advance / double-fail block hook
- [x] `countDeliveredForWeek` on LessonLogRepository

**In progress:**

- [ ] S5-04 unlock notify

**Next actions:**

1. S5-04 / S5-05 notify + result templates
2. S5-06 USSD quiz flow

### Session 2026-07-12 (S5-02)

**Agent:** Cursor

**Worked on:** S5-02 Quiz + QuizAttempt repositories

**Completed:**

- [x] `QuizRepository` / `QuizAttemptRepository` + unit tests (9)
- [x] Exported from `@godai/gran`

**In progress:**

- [ ] S5-03 QuizService

**Next actions:**

1. S5-03 unlock / score / mastery gate
2. Meta template submit (parallel)

### Session 2026-07-12 (S5-01)

**Agent:** Cursor

**Worked on:** S5-01 Sprint 5 planning + S4-14 closeout

**Completed:**

- [x] S4-14 Gate 2 sign-off committed
- [x] `wiki/sprints/sprint-5/tasks.md` (S5-01–S5-14)
- [x] `sprint-5-exit.md` stub; INDEX rows; README link

**In progress:**

- [ ] S5-02 Quiz repositories

**Next actions:**

1. S5-02 / S5-03 QuizService
2. Meta template submit (parallel)

### Session 2026-07-12 (S4-14)

**Agent:** Cursor

**Worked on:** S4-14 Sprint 4 exit + Gate 2 sign-off

**Completed:**

- [x] `sprint-4-exit.md` signed (automated Gate 2 + unit proofs)
- [x] S4-14 → done in tasks.md + INDEX
- [x] Gate 2 decision logged

**In progress:**

- _(none)_

**Next actions:**

1. Sprint 5 planning (quiz / mastery / My Progress)
2. Meta WA template submit + lesson content expansion (parallel)

### Session 2026-07-12 (S4-13)

**Agent:** Cursor

**Worked on:** S4-13 Gate 2 / TC-03–05 / TC-19 automated suite

**Completed:**

- [x] `gate2.integration.test.ts` — dispatch, SMS channel, confirm-read, USSD pull
- [x] `npm run test:lessons` / `test:gate2` documented in runbook + sprint-4-exit

**In progress:**

- [ ] S4-14 Sprint 4 exit sign-off

**Next actions:**

1. Complete sprint-4-exit checklist (S4-14)
2. Submit WA templates / expand lesson content (parallel)

### Session 2026-07-12 (USSD lesson display)

**Agent:** Cursor

**Worked on:** Fix truncated USSD Read Today's Lesson body

**Completed:**

- [x] Short `W1D1` header; re-chunk body against 182 − header − nav budget
- [x] Bump `USSD_MENU_VERSION` so stale long-title sessions reset

**In progress:**

- [ ] S4-13 TC suite + Gate 2

**Next actions:**

1. S4-13 automated scenarios
2. Expand lesson bodies (S0-45) for real multi-screen Continue flows

### Session 2026-07-12 (S4-11/S4-12)

**Agent:** Cursor

**Worked on:** S4-11 USSD Read Today's Lesson + S4-12 main menu option 1

**Completed:**

- [x] `LessonUssdHandler` — ≤5 screens, Continue / Restart / Menu, confirm-read on last
- [x] Main menu `1` opens lesson pull; `2`–`5` stub; `0` Exit

**In progress:**

- [ ] S4-13 TC suite + Gate 2

**Next actions:**

1. Implement S4-13 automated scenarios
2. S4-14 exit checklist

### Session 2026-07-12 (S4-10)

**Agent:** Cursor

**Worked on:** S4-10 3-day unconfirmed lesson reminder job

**Completed:**

- [x] Scan + fan-out jobs (`scan_lesson_reminders` → `remind_lesson_user`) with clock injection
- [x] `remindLessonToUser` WA/SMS outbox (`gran_lesson_reminder_v1`); skips paused/confirmed; once per lesson via idempotency

**In progress:**

- [ ] S4-11 USSD Read Today's Lesson

**Next actions:**

1. Implement S4-11–S4-12
2. Submit WA templates via WhatsApp Manager

### Session 2026-07-12 (S4-09)

**Agent:** Cursor

**Worked on:** S4-09 confirm-read with delivered lesson_logs

**Completed:**

- [x] Delivered→confirm keyword test (TC-04) + `onReadConfirmed` / reminder cancel hook stub
- [x] Extended `test:keywords` coverage

**In progress:**

- [ ] S4-10 3-day reminder job

**Next actions:**

1. Implement S4-10
2. Submit WA templates via WhatsApp Manager (`wiki/templates/whatsapp/README.md`)

### Session 2026-07-12 (S4-08)

**Agent:** Cursor

**Worked on:** S4-08 Meta WhatsApp lesson template send + template pack docs

**Completed:**

- [x] `MetaWhatsAppSender` + outbox flush for `gran_lesson_delivery_v1`
- [x] Template pack README for Meta submission (`wiki/templates/whatsapp/`)

**In progress:**

- [ ] S4-09 confirm-read E2E

**Next actions:**

1. Implement S4-09
2. Submit templates via WhatsApp Manager

### Session 2026-07-12 (S4-07)

**Agent:** Cursor

**Worked on:** S4-07 manual lesson dispatch

**Completed:**

- [x] `POST /v1/admin/lessons/dispatch` + Gate 2 integration test (`test:lessons`)
- [x] OpenAPI / api-spec / runbook updated

**In progress:**

- [ ] S4-08 Meta WA lesson template send

**Next actions:**

1. Implement S4-08
2. Continue S4-09 confirm-read E2E

### Session 2026-07-12 (S4-06)

**Agent:** Cursor

**Worked on:** S4-06 daily lesson cron

**Completed:**

- [x] Cron + fan-out (`dispatch_lessons` → `push_lesson_user`); weekend skip
- [x] `LESSON_CRON` / `LESSON_TZ` / `LESSON_CRON_ENABLED`; runbook docs

**In progress:**

- [ ] S4-07 manual dispatch endpoint

**Next actions:**

1. Implement S4-07
2. Continue S4-08 Meta send

### Session 2026-07-12 (S4-05)

**Agent:** Cursor

**Worked on:** S4-05 BullMQ + JobQueue scaffold

**Completed:**

- [x] `JobQueue` interface in platform-kernel; BullMQ + Memory implementations
- [x] Queue names (`scheduler:lessons`, `notifications:bulk`, …); noop worker unit tests

**In progress:**

- [ ] S4-06 daily lesson cron

**Next actions:**

1. Implement S4-06 Mon–Fri 8:00 AM EAT fan-out
2. S4-07 manual dispatch endpoint

### Session 2026-07-12 (S4-04)

**Agent:** Cursor

**Worked on:** S4-04 lesson channel router + outbox

**Completed:**

- [x] `resolveLessonPushChannel` + `pushLessonToUser` (WA prefer / SMS / WA→SMS fallback)
- [x] TC-19 unit coverage; `SMS_ALLOWLIST` respected on SMS path

**In progress:**

- [ ] S4-05 BullMQ scaffold

**Next actions:**

1. Implement S4-05
2. Continue S4-06 daily cron

### Session 2026-07-12 (S4-03)

**Agent:** Cursor

**Worked on:** S4-03 LessonDeliveryService

**Completed:**

- [x] `LessonDeliveryService` + weekday helpers + enrolment `updateProgress`
- [x] Unit tests (deliver, weekend skip, paused, idempotent)

**In progress:**

- [ ] S4-04 Lesson channel router + outbox

**Next actions:**

1. Implement S4-04
2. Continue S4-05 BullMQ scaffold

### Session 2026-07-12 (S4-02)

**Agent:** Cursor

**Worked on:** S4-02 Lesson + LessonLog repositories

**Completed:**

- [x] `LessonRepository` / `LessonLogRepository` + unit tests
- [x] Keyword `LessonLogPort` wired to `LessonLogRepository`

**In progress:**

- [ ] S4-03 LessonDeliveryService

**Blockers:**

- GA-003 content; S0-22 Meta templates

**Next actions:**

1. Implement S4-03 LessonDeliveryService
2. Continue S4-04 channel router

### Session 2026-07-12 (Sprint 4 planning)

**Agent:** Cursor

**Worked on:** Sprint 4 task breakdown (S4-01)

**Completed:**

- [x] `wiki/sprints/sprint-4/tasks.md` (S4-01–S4-14)
- [x] `wiki/verification/sprint-exit-checklists/sprint-4-exit.md` stub
- [x] INDEX + STATE updated; S4-01 done

**In progress:**

- [ ] S4-02 Lesson + LessonLog repositories

**Blockers:**

- GA-003 content; S0-22 Meta templates

**Next actions:**

1. Implement S4-02
2. Continue S4-03 delivery service

### Session 2026-07-12 (S3-15)

**Agent:** Cursor

**Worked on:** Sprint 3 exit checklist + integration hardening

**Completed:**

- [x] `npm run test` + `test:integration` + `test:sms` + `test:keywords` green
- [x] Gate 1 uses `smsAdapter: null` to avoid live SMS latency/timeout
- [x] Enrolment integration uses unique MSISDN (OTP rate-limit safe)
- [x] `sprint-3-exit.md` signed; S3-15 done in INDEX

**Next actions:**

1. Sprint 4 task breakdown (lesson push)
2. Content expansion S0-45

### Session 2026-07-11 (VasPro SMS + welcome-back)

**Agent:** Cursor

**Worked on:** VasPro SMS milestones, outbox, USSD welcome-back / paused path

**Completed:**

- [x] `VasproSmsAdapter` + `notification_outbox` enqueue/send
- [x] SMS on OTP, registration welcome, enrolment, STOP/RESUME
- [x] USSD “Welcome back, {name}” + paused resume menu
- [x] Docs: integrations + sms-fallback; `npm run test:sms`

**Next actions:**

1. Configure `VASPRO_API_KEY` for live SMS
2. S3-15 sandbox sign-off

### Session 2026-07-11 (S3-12 / S3-14)

**Agent:** Cursor

**Worked on:** Keyword parser + wire into Meta webhook; close S3-14 tests

**Completed:**

- [x] `parseKeyword` / `InboundKeywordHandler` in `@godai/gran`
- [x] Confirm read on latest delivered `lesson_logs`; STOP/RESUME pause enrolment
- [x] Wired into WhatsApp POST webhook; `npm run test:keywords`
- [x] S3-14 marked done (TC-02 + keywords)

**Next actions:**

1. S3-13 enrolment confirmation outbox
2. S3-15 exit sign-off

### Session 2026-07-11 (S3-11)

**Agent:** Cursor

**Worked on:** Meta WhatsApp webhook verify + ingest

**Completed:**

- [x] `MetaWhatsAppAdapter` — hub challenge + parse → `InboundMessage`
- [x] `GET/POST /v1/webhooks/whatsapp/meta` with `webhook_events` idempotency
- [x] Seed `meta_whatsapp_primary` channel provider
- [x] `npm run test:whatsapp` (15 tests)

**Next actions:**

1. S3-12 keyword parser
2. S3-13 enrolment outbox

### Session 2026-07-11 (S3-09 / S3-10 / TC-02)

**Agent:** Cursor

**Worked on:** Lesson import + publish validation; TC-02/TC-15 USSD integration

**Completed:**

- [x] `scripts/import-lessons.ts` + `npm run import:lessons`
- [x] `chunkLessonForUssd` / `validateLessonForPublish` in `@godai/gran`
- [x] TC-02 enrolment + TC-15 returning-user in `ussd.integration.test.ts`
- [x] AT sandbox enrolment verified (human)

**In progress:**

- [ ] S3-14 keyword parser suite (blocked on S3-12)

**Next actions:**

1. S3-11 Meta WhatsApp webhook
2. S3-12 keyword parser
3. S3-13 enrolment outbox

### Session 2026-07-11 (S3-06 / S3-07 / S3-08)

**Agent:** Cursor

**Worked on:** Enrolment USSD + entry routing + main menu shell

**Completed:**

- [x] `EnrolmentUssdHandler` — categories → courses → enrol → END
- [x] Entry resolver routes by registration + active enrolment
- [x] `MainMenuUssdHandler` shell (Available soon / Exit)
- [x] Removed `RegisteredPlaceholderHandler` from live engine wiring
- [x] Bumped `USSD_MENU_VERSION` to `2026-07-11`

**Next actions:**

1. S3-09 lesson import
2. S3-14 TC-02 USSD enrolment integration test

### Session 2026-07-11 (S3-05)

**Agent:** Cursor

**Worked on:** Enrolment REST API

**Completed:**

- [x] `POST /v1/enrolments` + `GET /v1/enrolments/:userId` (access JWT; own user only)
- [x] OpenAPI Enrolment schema + GET path
- [x] `npm run test:enrolment` integration (register → login → enrol → 409 duplicate)

**Next actions:**

1. S3-06 Enrolment USSD handler

### Session 2026-07-11 (S3-03 / S3-04)

**Agent:** Cursor

**Worked on:** EnrolmentService + CourseCatalogService

**Completed:**

- [x] `EnrolmentService.enrol` — one active enrolment; week/lesson 1; `gran.enrolment.created` hook
- [x] `CourseCatalogService` — categories/courses from DB; duration + Free labels; USSD prompt formatters
- [x] Seed publishes avocado course (`status=published`) so catalog is non-empty
- [x] 19 `@godai/gran` unit tests passing

**Next actions:**

1. S3-05 REST `/v1/enrolments`
2. S3-06 Enrolment USSD handler

### Session 2026-07-11 (S3-02)

**Agent:** Cursor

**Worked on:** Course + Enrolment repositories

**Completed:**

- [x] `courses.slug` Prisma migration + seed upsert by `avocado-farming`
- [x] `CourseRepository` — `findCourseBySlug`, `findCourseById`, `listPublishedCourses`
- [x] `EnrolmentRepository` — `getActiveEnrolment`, `createEnrolment` (P2002 → ConflictError)
- [x] 8 unit tests (mocked Prisma)

**Next actions:**

1. S3-03 EnrolmentService
2. S3-04 CourseCatalogService
3. Apply migration when Docker/Postgres is up: `npx prisma migrate deploy && npm run db:seed`

### Session 2026-07-08 (Sprint 3 planning + OTP fix)

**Agent:** Cursor + Felix

**Worked on:** USSD OTP send timing fix; Sprint 3 task breakdown

**Completed:**

- [x] `fix(s2): send USSD registration OTP when channel is selected` — OTP logs on screen 8→9
- [x] `wiki/sprints/sprint-3/tasks.md` — S3-01–S3-15
- [x] `wiki/verification/sprint-exit-checklists/sprint-3-exit.md`
- [x] INDEX + sprint-1-through-7 README updated
- [x] Sprint 2 exit checklist signed (sandbox verified)

**Next actions:**

1. S3-02 Gran package repos
2. S3-06 Enrolment USSD flow

### Session 2026-07-08 (Sprint 2 exit — S2-13/14)

**Agent:** Cursor + Felix

**Worked on:** AT sandbox wiring docs, webhook verify scripts, Sprint 2 exit checklist

**Completed:**

- [x] `wiki/operations/at-sandbox-ussd.md` — callback URL, daily workflow, OTP dev log, known limits
- [x] `scripts/verify-ussd-webhook.sh` / `.ps1`; `npm run tunnel:verify:ussd`
- [x] `wiki/verification/sprint-exit-checklists/sprint-2-exit.md`
- [x] S2-11, S2-13, S2-14 done; S0-15–S0-17 marked done (dev sandbox)
- [x] Felix: AT sandbox callback registered; simulator testing in progress

**Known gaps (not blocking Sprint 2 exit):**

- TC-12 re-dial resume not implemented
- AT sandbox idle timeout shorter than 180s Redis TTL
- OTP via console log only (no SMS adapter yet)

**Next actions:**

1. Complete manual sign-off row in `sprint-2-exit.md` when TC-01 passes on simulator
2. Sprint 3 — enrolment flow

### Session 2026-07-08 (S2-12 integration test)

**Agent:** Cursor

**Worked on:** S2-12 USSD registration integration test

**Completed:**

- [x] `ussd-registration-flow.ts` helper — full webhook registration sequence
- [x] `ussd.integration.test.ts` — TC-01 + TC-13; `npm run test:ussd`

**Next actions:**

1. S2-13 AT sandbox wiring
2. S2-14 exit sign-off

### Session 2026-07-08 (Sprint 2 planning)

**Agent:** Cursor

**Worked on:** Sprint 2 task breakdown (S2-01–S2-14)

**Completed:**

- [x] `wiki/sprints/sprint-2/tasks.md` — USSD engine, registration screens, webhook, tests, AT wiring
- [x] INDEX updated; exit criteria TC-01

**Next actions:**

1. Implement S2-02 + S2-03
2. S0-15 AT account when credentials available

### Session 2026-07-08 (tunnel verified)

**Agent:** Cursor + Felix

**Worked on:** VPS dev tunnel Steps 1–9

**Completed:**

- [x] nginx + Let's Encrypt on VPS (`felix@144.91.121.157`)
- [x] `verify-tunnel.sh` PASS — local + `https://gran-api.felixmarvindev.tech/health`

**Next actions:**

1. Sprint 2 task breakdown + USSD engine
2. Register AT callback base URL when sandbox ready

### Session 2026-07-08 (VPS dev tunnel)

**Agent:** Cursor

**Worked on:** Pre–Sprint 2 VPS proxy (tunnel only, no code push)

**Completed:**

- [x] `wiki/operations/vps-dev-tunnel.md` — 10-step runbook with verify/fix per step
- [x] `scripts/dev-tunnel.sh` / `.ps1`, `verify-tunnel.*`, `scripts/vps/setup-dev-proxy.sh`
- [x] `.env.tunnel.example`; `npm run tunnel` / `tunnel:verify`

**Next actions:**

1. Execute runbook Step 1 (SSH) with team VPS credentials
2. Sprint 2 after tunnel verified

### Session 2026-07-08 (Gate 1)

**Agent:** Cursor

**Worked on:** S1-10 Gate 1 verification

**Completed:**

- [x] `gate1.integration.test.ts` — 10 distinct MSISDNs (+254712000001–010) OTP + register
- [x] Shared `registerUserFlow` helper; `npm run test:gate1`
- [x] CI: `db:seed` + `test:integration` (auth + gate1)
- [x] S1-10 done; Sprint 1 tasks marked complete in INDEX

**Next actions:**

1. Sprint 2 — USSD engine + registration flow
2. VPS deploy when dev kickoff

### Session 2026-07-08

**Agent:** Cursor

**Worked on:** Sprint 1 planning + auth implementation (S1-01–S1-08)

**Completed:**

- [x] `wiki/sprints/sprint-1/tasks.md` + INDEX S1-01–S1-10
- [x] `IdentityService`, OTP (memory/Redis), JWT, API routes `/v1/auth/*`, `/v1/users/*`
- [x] Unit tests (8 passing)

**Next actions:**

1. S1-09 integration test; S1-10 Gate 1 (10 users)
2. VPS when dev kickoff

**Agent:** Cursor

**Worked on:** S0-31 branch strategy, S0-38 VPS staging path, S0-07 deferral

**Completed:**

- [x] `wiki/operations/branch-strategy.md`
- [x] `docker-compose.staging.yml`, `scripts/deploy-vps.sh`, `scripts/smoke-health.sh`
- [x] `deploy-vps` job in GitHub Actions; staging deploy checklist
- [x] S0-31, S0-38 done; S0-07 deferred to prod go-live

**Next actions:**

1. First VPS deploy + `/health` sign-off
2. GitHub secrets for auto-deploy (`VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`)
3. Channel sandbox webhooks → staging URL

### Session 2026-07-07 (c)

**Agent:** Cursor

**Worked on:** S0-29 Prettier/Husky, S0-34 staging CD, S0-35 Dockerfile

**Completed:**

- [x] Prettier + Husky + lint-staged pre-commit; `format:check` in CI
- [x] `deploy-staging.yml` — build, Docker validate, migration gate, optional ECS deploy
- [x] Multi-stage `Dockerfile` verified (`docker build` succeeds)
- [x] S0-29, S0-34, S0-35 marked done in task INDEX
