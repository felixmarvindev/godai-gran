# Sprint 4 Tasks — Lesson Delivery

**Sprint:** 4 (Weeks 9–10)  
**Goal:** Active learners receive the **correct weekday lesson** via WhatsApp (SMS fallback) on a **Mon–Fri 8:00 AM EAT** schedule; they can **confirm read** (`1`) and **pull today's lesson on USSD** (≤5 screens).

**Exit criteria (Sprint 4 / Gate 2):** TC-03 — scheduled (or manual) dispatch delivers lesson within **60s** of trigger; `lesson_logs.delivered_at` set. TC-04 — reply `1` sets `read_confirmed_at`. TC-05 — USSD “Read Today's Lesson” paginates ≤5 screens. TC-19 — SMS-preferred user gets SMS lesson, not WA.

## Spec reference guide

| Epic / area         | Primary specs                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------- |
| Scheduler           | `wiki/ux/progression-engine.md`, ADR-006, `wiki/architecture/module-contracts.md` (scheduler)           |
| Delivery            | PRD FR-03, AS-03; `wiki/architecture/content-delivery.md`, `wiki/ux/sms-fallback.md`                    |
| Confirm read        | AS-04, WA-04; S3-12 keyword path                                                                        |
| USSD pull           | PRD FR-04, AS-05, TC-05; `wiki/ux/ussd-flows.md` (Lesson pull)                                          |
| Templates           | `wiki/ux/whatsapp-templates.md` (`gran_lesson_delivery_v1`, `gran_lesson_reminder_v1`)                  |
| Schema              | `wiki/architecture/database-schema.md` (`lessons`, `lesson_logs`, `enrolments`, `notification_outbox`)  |
| Acceptance / Gate 2 | `wiki/verification/acceptance-criteria-phase1.md` (AS-03–05); roadmap Gate 2                            |
| Reuse               | Sprint 3 enrolment, main menu shell, keyword confirm, SMS outbox + allowlist; `packages/scheduler` stub |

---

## Provider dependencies

| Capability                    | Sprint 4 (now)                             | Blocked on / notes                                                  |
| ----------------------------- | ------------------------------------------ | ------------------------------------------------------------------- |
| Lesson select + `lesson_logs` | **Implement**                              | Needs week 1+ lessons `published` (S3-09/10)                        |
| BullMQ / cron fan-out         | **Implement** in `packages/scheduler`      | ADR-006; Redis already in compose                                   |
| WhatsApp template send        | **Outbox + Meta adapter (or dev log)**     | Real Cloud API send when S0-22 approved; same pattern as SMS outbox |
| SMS lesson fallback           | **Implement** via VasPro + `SMS_ALLOWLIST` | Prefer WA if `whatsapp_opted_in`; else SMS (OQ-18)                  |
| 3-day reminder                | **Implement** job                          | `gran_lesson_reminder_v1`                                           |
| Friday assignment push        | **Minimal** (attach/note with day-5)       | Full assignment DONE tracking remains Sprint 5/6 (AS-08)            |
| Quiz unlock notify            | **Out of scope**                           | Sprint 5 (Gate 3)                                                   |
| Admin CMS UI                  | **Out of scope**                           | Manual dispatch API for Gate 2 testing                              |

---

## Implementation order (recommended)

```
S4-01 INDEX
  → S4-02 Lesson + LessonLog repositories (packages/gran)
  → S4-03 LessonDeliveryService (select, route channel, log, advance enrolment)
  → S4-04 Lesson notification outbox (WA preferred / SMS fallback)
  → S4-05 packages/scheduler BullMQ + JobQueue scaffold
  → S4-06 Daily Mon–Fri 8:00 AM EAT cron → fan-out jobs
  → S4-07 Manual / admin dispatch endpoint (Gate 2 without waiting for cron)
  → S4-08 Meta WA lesson template send (adapter + outbox flush)
  → S4-09 Confirm-read E2E with delivered lesson_logs (extend S3-12)
  → S4-10 3-day unconfirmed reminder job
  → S4-11 USSD Read Today's Lesson (≤5 screens)
  → S4-12 Main menu option 1 → lesson pull
  → S4-13 Tests TC-03/04/05/19 + Gate 2 timing
  → S4-14 Sprint 4 exit / Gate 2 sign-off
```

**Parallel (content):** Expand remaining weeks to 160–300 words (S0-45). Engineering unblocks with published week-1 lessons — do not block S4-03 on all 50.

**Parallel (Meta):** S0-19–S0-23 template approval — use outbox + dev log until APPROVED.

---

### S4-01 — Register Sprint 4 tasks in INDEX

- **Epic:** E-15
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 1
- **Spec refs:** `wiki/sprints/sprint-4/tasks.md`
- **Done when:** All S4-xx rows in `wiki/tasks/INDEX.md`; STATE.md next actions updated; `sprint-4-exit.md` stub exists

### S4-02 — Lesson + LessonLog repositories (`packages/gran`)

- **Epic:** E-15
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 2
- **Depends on:** S3-02, S3-09
- **Spec refs:** `wiki/architecture/database-schema.md` (`lessons`, `lesson_logs`)
- **Done when:** Prisma-backed: `findPublishedLesson(courseId, week, dayOfWeek)` or by `lessonNumber`; `getLessonForEnrolment(enrolment)`; `createDeliveryLog` / `markDelivered`; `findLatestDelivered`; unit tests

### S4-03 — LessonDeliveryService

- **Epic:** E-15
- **Status:** done
- **Owner:** Backend Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 4
- **Depends on:** S4-02
- **Spec refs:** PRD FR-03; `wiki/ux/progression-engine.md`; AS-03
- **Done when:** For an active enrolment, selects next published lesson matching `current_lesson`; skips `paused` / weekend when cron-driven; writes `lesson_logs` with channel; on success advances `current_lesson` (and week when day 5→next Mon); idempotent per user+lesson+channel; unit tests

### S4-04 — Lesson channel router + outbox

- **Epic:** E-15
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 5
- **Depends on:** S4-03, S3-13
- **Spec refs:** `wiki/ux/sms-fallback.md`; OQ-18; ADR-005
- **Done when:** `whatsapp_opted_in` → enqueue WA `gran_lesson_delivery_v1`; else SMS lesson body via existing outbox; WA failure path can enqueue SMS; respects `SMS_ALLOWLIST` in non-prod; TC-19 covered by unit/integration

### S4-05 — Scheduler package: BullMQ + JobQueue scaffold

- **Epic:** E-15
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 5
- **Depends on:** S0-56 (Redis), ADR-006
- **Spec refs:** ADR-006; `wiki/architecture/module-contracts.md`
- **Done when:** `packages/scheduler` exports queue names (`scheduler:lessons`, `notifications:bulk`); worker can process a no-op/test job; API or worker process boots against Redis; unit test with memory/fake Redis or ioredis mock

### S4-06 — Daily lesson cron (Mon–Fri 8:00 AM EAT)

- **Epic:** E-15
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 6
- **Depends on:** S4-03, S4-05
- **Spec refs:** `wiki/ux/progression-engine.md`; capacity-plan (enqueue, don’t sync HTTP)
- **Done when:** Cron (or BullMQ repeatable) at 8:00 Africa/Nairobi Mon–Fri enqueues one job per active enrolment (or batched); weekend no-op; env override `LESSON_CRON` / `LESSON_TZ` for staging; documented in env runbook

### S4-07 — Manual lesson dispatch endpoint

- **Epic:** E-15
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 6
- **Depends on:** S4-03, S4-04
- **Spec refs:** Gate 2; `wiki/architecture/api-spec.md` (extend)
- **Done when:** Authenticated admin or `NODE_ENV≠production` endpoint (e.g. `POST /v1/admin/lessons/dispatch`) triggers delivery for one user or all active; OpenAPI stub updated; enables Gate 2 without waiting for 8 AM

### S4-08 — Meta WhatsApp lesson template send

- **Epic:** E-15
- **Status:** done
- **Owner:** Integration Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 7
- **Depends on:** S4-04, S3-11
- **Spec refs:** WA-03; `wiki/ux/whatsapp-templates.md`; S0-20–S0-22
- **Done when:** Outbox flush (or direct adapter) sends `gran_lesson_delivery_v1` vars from DB `body_text`; without Meta credentials, marks sent via dev log (parity with SMS); body ≤1024 after vars; unit test with mock fetch

### S4-09 — Confirm-read path with delivered lessons

- **Epic:** E-15
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 8
- **Depends on:** S4-03, S3-12
- **Spec refs:** AS-04; TC-04; WA-04
- **Done when:** After a delivery log exists, inbound `1`/`READ` sets `read_confirmed_at`; integration or keyword test covers delivered→confirm; no reminder scheduled after confirm (hooks for S4-10)

### S4-10 — 3-day lesson reminder job

- **Epic:** E-15
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 9
- **Depends on:** S4-05, S4-09
- **Spec refs:** FR-03; WA-05; `gran_lesson_reminder_v1`
- **Done when:** Job finds deliveries with `delivered_at` ≥3 days ago and null `read_confirmed_at`; enqueues reminder once per lesson; skips paused users; unit tests with clock injection

### S4-11 — USSD Read Today's Lesson handler

- **Epic:** E-16
- **Status:** done
- **Owner:** Backend Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 10
- **Depends on:** S4-02, S3-08
- **Spec refs:** PRD FR-04; AS-05; TC-05; `wiki/ux/ussd-flows.md`
- **Done when:** Renders `ussd_screens` (or chunked `body_text`) ≤5 CON screens; Continue / Restart / Menu; optional confirm-read on last screen; ≤182 chars/screen; unit tests

### S4-12 — Main menu option 1 → lesson pull

- **Epic:** E-16
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 10
- **Depends on:** S4-11, S3-08
- **Spec refs:** `wiki/ux/ussd-flows.md` (main learning menu)
- **Done when:** Option `1` leaves stub and opens lesson pull; options 2–5 remain stub or END “Available soon”; option `0` Exit; TC-15 path still works

### S4-13 — Tests TC-03 / TC-04 / TC-05 / TC-19 + Gate 2

- **Epic:** E-15
- **Status:** done
- **Owner:** QA / Backend
- **Size:** M
- **Priority:** P1
- **Due:** Day 11
- **Depends on:** S4-06, S4-07, S4-09, S4-12
- **Spec refs:** `wiki/verification/ussd-test-scenarios.md`; Gate 2
- **Done when:** Automated: dispatch→`lesson_logs.delivered_at`; keyword confirm; USSD pull ≤5 screens; SMS route for non-WA user; Gate 2 timing assertion (<60s from dispatch trigger); scripts documented (`test:lessons` or extend existing)
- **Run:** `npm run test:lessons` (alias `npm run test:gate2`) — see `apps/api/src/gate2.integration.test.ts`

### S4-14 — Sprint 4 exit checklist + Gate 2 sign-off

- **Epic:** E-15
- **Status:** done
- **Owner:** Integration / QA
- **Size:** S
- **Priority:** P1
- **Due:** Day 12
- **Depends on:** S4-13
- **Spec refs:** `wiki/verification/sprint-exit-checklists/sprint-4-exit.md`
- **Done when:** Checklist signed; Gate 2 noted in STATE; sandbox or staging dispatch verified; STATE.md handoff updated
- **Signed:** 2026-07-12 — Gate 2 via `npm run test:lessons` (see sprint-4-exit.md)

---

## Out of scope (Sprint 5+)

- USSD / WA quiz flow + mastery gate (Sprint 5, Gate 3)
- My Progress accuracy (AS-10) — Sprint 5
- Assignment DONE tracking beyond Friday tip (AS-08) — Sprint 5/6
- Certificate PDF (Sprint 6)
- TC-12 re-dial session resume (P2 backlog)
- Full agronomist content sign-off for all 50 lessons (S0-45 / pilot gate)

## Risks

| Risk                        | Mitigation                                                            |
| --------------------------- | --------------------------------------------------------------------- |
| Meta templates not approved | Outbox + dev log; Gate 2 can use SMS path + manual dispatch           |
| GA-003 stub lessons         | Week 1 published is enough for eng; `--allow-short` remains for stubs |
| Cron timezone mistakes      | Explicit `Africa/Nairobi`; override env for tests                     |
| Double delivery             | Idempotent `lesson_logs` unique (user, lesson, channel)               |
| SMS cost / spam             | `SMS_ALLOWLIST` in dev/test; rate limit bulk queue (ADR-006)          |
| BullMQ complexity for pilot | Start with Redis BullMQ; keep JobQueue interface for SQS later        |

## Sprint 4 → Sprint 5 handoff

Sprint 5 picks up **quiz unlock after 5 lessons**, USSD/WA quiz, scoring, mastery gate, and My Progress (FR-05, FR-06, Gate 3). Requires reliable lesson delivery + confirm counts from Sprint 4.
