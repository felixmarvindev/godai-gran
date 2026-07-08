# Sprint 3 Tasks — Enrolment + Content + WhatsApp Inbound

**Sprint:** 3 (Weeks 7–8)  
**Goal:** Registered users can **enrol in Commercial Avocado Farming via USSD**; lessons are **publishable in DB**; Meta webhook ingests inbound messages with a **keyword parser** (confirm read, DONE, HELP).

**Exit criteria (Sprint 3):** TC-02 — registered MSISDN completes USSD enrolment; `enrolments` row `status=active`; dev log or outbox entry for `gran_enrolment_confirmation_v1`. Keyword parser unit tests pass for `1`, `DONE`, `HELP`, `STOP`.

## Spec reference guide

| Epic / area      | Primary specs                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------ |
| Enrolment USSD   | `wiki/ux/ussd-flows.md` (Enrolment), `wiki/verification/ussd-test-scenarios.md` (TC-02, TC-15)               |
| Domain services  | `wiki/architecture/module-contracts.md`, `wiki/architecture/database-schema.md` (`courses`, `enrolments`)    |
| API              | `wiki/api/godai-v1.yaml` (`POST /enrolments`, `GET /enrolments/:userId`)                                     |
| WhatsApp inbound | `wiki/architecture/api-spec.md` (`POST /webhooks/whatsapp/meta`), `wiki/ux/whatsapp-templates.md` (keywords) |
| Content          | `wiki/content/content-authoring-pipeline.md`, `wiki/architecture/content-delivery.md`                        |
| Acceptance       | `wiki/verification/acceptance-criteria-phase1.md` (AS-02)                                                    |
| Reuse            | Sprint 2 `UssdEngine`, `UssdSessionStore`, entry resolver; Sprint 1 `IdentityService`                        |

---

## Provider dependencies

| Capability              | Sprint 3 (now)                       | Blocked on / notes                                                            |
| ----------------------- | ------------------------------------ | ----------------------------------------------------------------------------- |
| USSD enrolment flow     | **Implement** `EnrolmentUssdHandler` | Replaces `RegisteredPlaceholderHandler`                                       |
| Main learning menu      | **Shell only**                       | Options 1–4 stub “Opens Sprint 4/5”; shows week/lesson header if enrolled     |
| Meta WA webhook         | **Implement** verify + ingest        | S0-19–S0-23; dev can mock Meta payloads until Business Manager ready          |
| WA template send        | **Outbox + dev log**                 | Real send when S0-22 templates approved; same pattern as OTP dev log          |
| 50 lessons published    | **Content workstream** (parallel)    | GA-003 / OQ-07; eng delivers import + validation; agronomist sign-off (S0-45) |
| Lesson scheduler / push | **Out of scope**                     | Sprint 4 (Gate 2)                                                             |
| USSD lesson pull / quiz | **Out of scope**                     | Sprints 4–5                                                                   |

---

## Implementation order (recommended)

```
S3-01 INDEX
  → S3-02 Gran package repos (Course, Enrolment)
  → S3-03 EnrolmentService + S3-04 CourseCatalogService
  → S3-05 REST /v1/enrolments
  → S3-06 Enrolment USSD handler + S3-07 Entry router update
  → S3-08 Main menu USSD shell
  → S3-09 Lesson import script + S3-10 Publish validation (week 1–2 min for dev)
  → S3-11 Meta webhook + S3-12 Keyword parser + lesson confirm
  → S3-13 Enrolment confirmation outbox (dev log)
  → S3-14 Tests (TC-02, keyword parser)
  → S3-15 Sprint 3 exit sign-off
```

**Parallel (content team):** Expand stub lessons to 160–300 words; 5 MCQ/week (OQ-08). Engineering unblocks with import script — do not block S3-06 on all 50 lessons.

---

### S3-01 — Register Sprint 3 tasks in INDEX

- **Epic:** E-12
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 1
- **Spec refs:** `wiki/sprints/sprint-3/tasks.md`
- **Done when:** All S3-xx rows in `wiki/tasks/INDEX.md`; STATE.md next actions updated

### S3-02 — Course + Enrolment repositories (`packages/gran`)

- **Epic:** E-12
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 2
- **Depends on:** S0-39, S0-42 (seeded course)
- **Spec refs:** `wiki/architecture/database-schema.md`
- **Done when:** Prisma-backed repos: `findCourseBySlug`, `listPublishedCourses`, `getActiveEnrolment(userId)`, `createEnrolment`; unit tests with test DB or mocks

### S3-03 — EnrolmentService

- **Epic:** E-12
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 3
- **Depends on:** S3-02
- **Spec refs:** PRD FR-02, `wiki/product/risks-and-assumptions.md` (one active enrolment)
- **Done when:** `enrol(userId, courseId)` rejects duplicate active enrolment; sets `current_week=1`, `current_lesson=1`, `status=active`; emits domain event hook for notifications; unit tests

### S3-04 — CourseCatalogService

- **Epic:** E-12
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 3
- **Depends on:** S3-02
- **Spec refs:** `wiki/ux/ussd-flows.md` (Enrolment screens)
- **Done when:** Returns MVP categories (Horticulture + pilot course list); USSD prompts built from DB not hardcoded strings; Commercial Avocado Farming visible with duration/fee labels

### S3-05 — REST `POST /v1/enrolments` + `GET /v1/enrolments/:userId`

- **Epic:** E-12
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 4
- **Depends on:** S3-03, S3-04
- **Spec refs:** `wiki/api/godai-v1.yaml`, `wiki/architecture/api-spec.md`
- **Done when:** Endpoints documented in api-spec; JWT or internal auth as per Sprint 1 patterns; integration test creates enrolment for registered user

### S3-06 — Enrolment USSD handler (screens 1–4)

- **Epic:** E-12
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 6
- **Depends on:** S3-03, S3-04, S2-04
- **Spec refs:** `wiki/ux/ussd-flows.md`, TC-02
- **Done when:** Flow `enrolment`: (1) categories ≤7 items, (2) courses in category, (3) course detail + Enrol Now, (4) END success; calls `EnrolmentService.enrol`; prompts ≤182 chars; unit tests mirror registration handler pattern

### S3-07 — Entry router: registered user routing

- **Epic:** E-12
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 7
- **Depends on:** S3-06, S2-05
- **Spec refs:** `wiki/ux/ussd-flows.md` (entry routing table)
- **Done when:** Unknown MSISDN → registration; registered, no active enrolment → `flow=enrolment` screen 1; registered + active enrolment → `flow=main_menu`; removes `RegisteredPlaceholderHandler`

### S3-08 — Main menu USSD shell

- **Epic:** E-12
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P2
- **Due:** Day 8
- **Depends on:** S3-07
- **Spec refs:** `wiki/ux/ussd-flows.md` (Main learning menu)
- **Done when:** Shows course name, week, lesson progress header; options 1–4 return CON “Available soon” or END with support line; option 0 Exit; enables TC-15 returning-user path without full lesson/quiz (Sprint 4/5)

### S3-09 — Lesson import script (Markdown → DB)

- **Epic:** E-13
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 5
- **Depends on:** S0-42
- **Spec refs:** `wiki/content/content-authoring-pipeline.md`
- **Done when:** CLI `npm run import:lessons` (or similar) reads `wiki/content/avocado-farming/lessons/`; upserts lessons with `ussd_screens` chunking; idempotent re-run; documents agronomist review as manual gate before `--publish`

### S3-10 — Lesson publish validation

- **Epic:** E-13
- **Status:** pending
- **Owner:** Backend Eng + Content
- **Size:** M
- **Priority:** P1
- **Due:** Day 8
- **Depends on:** S3-09
- **Spec refs:** content-authoring-pipeline (160–300 words, 5 USSD screens)
- **Done when:** Validator rejects publish if word count out of range; **minimum dev dataset:** weeks 1–2 published for integration tests; tracker note for remaining 48 lessons (S0-45)

### S3-11 — Meta WhatsApp webhook (verify + ingest)

- **Epic:** E-14
- **Status:** pending
- **Owner:** Integration Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 9
- **Depends on:** S0-57
- **Spec refs:** `wiki/architecture/api-spec.md`, Meta Cloud API webhook docs
- **Done when:** `GET /v1/webhooks/whatsapp/meta` hub challenge; `POST` normalizes to `InboundMessage`; idempotency via `webhook_events`; supertest with sample Meta payload

### S3-12 — Inbound keyword parser + lesson read confirm

- **Epic:** E-14
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 10
- **Depends on:** S3-11, S3-02
- **Spec refs:** `wiki/ux/whatsapp-templates.md` (keywords), test-strategy (1, DONE, QUIZ, STOP, HELP)
- **Done when:** `KeywordParser` maps normalized text → action; `1`/`READ` sets `lesson_logs.read_confirmed_at` for latest delivered lesson; `DONE`/`HELP`/`STOP` handlers stub or minimal impl; unit tests per keyword; QUIZ/PROGRESS deferred response OK for Sprint 3

### S3-13 — Enrolment confirmation notification (outbox + dev log)

- **Epic:** E-14
- **Status:** pending
- **Owner:** Integration Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 10
- **Depends on:** S3-03, S3-06
- **Spec refs:** `wiki/templates/whatsapp/gran_enrolment_confirmation_v1.md`, AS-02
- **Done when:** On successful enrolment, row in `notification_outbox` with template `gran_enrolment_confirmation_v1`; dev mode logs payload (like OTP); production send gated on S0-22

### S3-14 — Tests: TC-02 enrolment + keyword parser

- **Epic:** E-12 / E-14
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 11
- **Depends on:** S3-06, S3-12
- **Spec refs:** TC-02, WA-02 (partial), test-strategy
- **Done when:** `npm run test:ussd` extended or `test:enrolment` for TC-02; keyword parser unit suite; CI green

### S3-15 — Sprint 3 exit checklist + sandbox sign-off

- **Epic:** E-12
- **Status:** pending
- **Owner:** QA + Integration Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 12
- **Depends on:** S3-14
- **Spec refs:** `wiki/verification/sprint-exit-checklists/sprint-3-exit.md` (create)
- **Done when:** Registered user completes USSD enrolment on AT sandbox; enrolment row verified in Postgres; checklist signed; STATE.md updated

---

## Out of scope (Sprint 4+)

- Scheduled lesson push Mon–Fri 8 AM (Sprint 4, Gate 2)
- USSD lesson pull pagination (Sprint 4, AS-05)
- Quiz flow USSD + WA interactive (Sprint 5, Gate 3)
- Admin CMS UI (S0-28) — use import script + SQL until admin web lands
- WhatsApp welcome after registration (AS-01 WA line — optional stretch)
- TC-12 re-dial session resume (P2 backlog)

## Risks

| Risk                         | Mitigation                                                        |
| ---------------------------- | ----------------------------------------------------------------- |
| GA-003 content not ready     | Ship eng with weeks 1–2 published; content parallel track S0-45   |
| Meta template approval delay | Dev log + outbox; enrolment USSD success does not require WA send |
| Meta webhook credentials     | Mock adapter + supertest; S0-19–23 in parallel with S3-11         |
| USSD 7-item menu limit       | Single pilot course under Horticulture for MVP                    |
| One enrolment rule           | Clear END message if user already enrolled                        |

## Sprint 3 → Sprint 4 handoff

Sprint 4 picks up **lesson delivery scheduler**, WA push, SMS fallback, and USSD “Read Today's Lesson” (FR-03, FR-04). Requires at least **week 1 lessons published** and active enrolments from Sprint 3 exit.
