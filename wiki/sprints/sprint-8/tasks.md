# Sprint 8 Tasks — Foundations & Trust

**Sprint:** 8 (Weeks 17–18)
**Goal:** Close the trust/compliance gaps that block every next-evolution feature (consent, PII encryption, admin RBAC), make WhatsApp truly two-way, persist domain events, finish the admin cockpit core, and stand up the AI content studio that unblocks GA-003.

**Source:** Next-evolution innovation analysis (2026-07-19) — Must-have tier + security blockers. Roadmap slice: Days 0–30.

**Exit criteria (Sprint 8):** Learner tokens rejected on `/v1/admin/*`; National ID encrypted at rest; consent rows written on registration/opt-in; WA keyword replies actually sent; domain events persisted; Learners + Outbox admin modules live; Weeks 1–2 lessons published at 160–300 words via studio review; Sprint 8 exit checklist signed.

## Spec reference guide

| Epic / area       | Primary specs                                                                           |
| ----------------- | --------------------------------------------------------------------------------------- |
| Trust/compliance  | `wiki/compliance/kdpa-consent.md`; `wiki/operations/data-governance.md`; ADR-002; OQ-21 |
| Two-way WhatsApp  | `wiki/ux/whatsapp-templates.md` keywords; `apps/api/src/routes/webhooks-whatsapp.ts`    |
| Event spine       | `wiki/architecture/domain-events.md`; `audit_events` table (migrated, unused)           |
| Admin cockpit     | B-10; `apps/admin-web`; `notification_outbox` / `notification_dlq`                      |
| Content studio    | GA-003; OQ-07/OQ-08; `validateLessonForPublish`; `PATCH /v1/admin/lessons` + publish    |
| Security blockers | `GET /v1/users/:msisdn` (public PII); `middleware/admin-access.ts` (no role check)      |

---

## Implementation order (recommended)

```
S8-01 INDEX + exit stub
  → S8-02 Admin role + RBAC middleware
  → S8-03 Lock down GET /v1/users/:msisdn
  → S8-04 Encrypt National ID at rest
  → S8-05 Consent capture wiring (ConsentLog)
  → S8-06 WhatsApp two-way keyword replies
  → S8-07 Week-blocked real notify (replace stub channel)
  → S8-08 Domain event persistence (event spine)
  → S8-09 GET /v1/admin/users + Learners UI
  → S8-10 Outbox/DLQ admin API + triage UI
  → S8-11 Admin Lessons + Quizzes pages wired
  → S8-12 Content studio v1 — AI lesson expansion + review
  → S8-13 MCQ generation assist
  → S8-14 Sprint 8 exit checklist
```

**Parallel:** Trust track (S8-02–S8-05), channel track (S8-06/07), and admin track (S8-09–S8-11) are independent after S8-02. Content studio (S8-12/13) starts once S8-11 gives it a UI home.

---

### S8-01 — Register Sprint 8 tasks in INDEX

- **Epic:** E-23
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 1
- **Depends on:** S7-03
- **Spec refs:** next-evolution analysis (2026-07-19); roadmap.md
- **Done when:** `wiki/sprints/sprint-8/tasks.md` + exit stub exist; INDEX rows S8-01–S8-14
- **Signed:** 2026-07-19

### S8-02 — Admin role + RBAC middleware (OQ-21)

- **Epic:** E-23
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 2
- **Depends on:** S1-04, S1-09
- **Spec refs:** OQ-21; `middleware/admin-access.ts`; `users.user_type` enum (admin already present)
- **Done when:** Access JWTs carry a role claim derived from `users.user_type`; new `requireAdminRole` middleware guards all `/v1/admin/*` routes (dispatch key remains as second factor in prod); admin-web login rejects non-admin users; integration test proves a learner token gets 403
- **Signed:** 2026-07-19

### S8-03 — Lock down `GET /v1/users/:msisdn`

- **Epic:** E-23
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 2
- **Depends on:** S8-02
- **Spec refs:** `apps/api/src/routes/users.ts` (currently public PII); data-governance PII classes
- **Done when:** Endpoint requires access JWT (self-lookup) or admin role; USSD/webhook internal callers unaffected; integration test covers 401/403/200 paths
- **Signed:** 2026-07-19

### S8-04 — Encrypt National ID at rest

- **Epic:** E-23
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 4
- **Depends on:** S1-05
- **Spec refs:** BRAIN.md hard constraints ("National ID encrypted"); data-governance PII-1; ADR-002
- **Done when:** `nationalId` encrypted with env-provided key (AES-GCM or libsodium; KMS-ready port) on write in `IdentityService.register`; backfill migration for existing rows; duplicate-ID detection still works (deterministic HMAC index or equivalent); unit + integration tests green
- **Signed:** 2026-07-19
- **Notes:** `NATIONAL_ID_KEY` env; `npm run db:backfill-national-id` after migrate

### S8-05 — Consent capture wiring (ConsentLog)

- **Epic:** E-23
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 5
- **Depends on:** S8-04
- **Spec refs:** `kdpa-consent.md`; `consent_logs` table + `ConsentType` enum (migrated, zero writers); USSD reg screen 1; WA opt-in screen 8
- **Done when:** `registration` consent row written on every successful registration (USSD + API) with policy version; `whatsapp` consent row on opt-in; `GET /v1/admin/users/:id/consents` returns the ledger; tests cover both channels
- **Signed:** 2026-07-19
- **Notes:** Policy version `CONSENT_POLICY_VERSION` = `2026-07-01`

### S8-06 — WhatsApp two-way keyword replies

- **Epic:** E-24
- **Status:** done
- **Owner:** Integration
- **Size:** M
- **Priority:** P1
- **Due:** Day 6
- **Depends on:** S3-11, S3-12
- **Spec refs:** `webhooks-whatsapp.ts`; Wasender/Meta senders; outbox
- **Done when:** Computed keyword replies (PROGRESS / QUIZ / CERT / HELP / STOP / RESUME / unknown) are sent back as in-window free-form WhatsApp messages via outbox with idempotency keys; dev mode logs without credentials; `test:keywords` extended with outbound assertions
- **Signed:** 2026-07-19
- **Notes:** `enqueueAndSendKeywordReply` — idempotency `wa-keyword:{providerEventId}:{action}`

### S8-07 — Week-blocked real notify

- **Epic:** E-24
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 6
- **Depends on:** S6-11, S8-06
- **Spec refs:** `apps/api/src/notifications/week-blocked.ts` (stub channel, never flushed); TC-09; progression-engine fail-twice rule
- **Done when:** Blocked-week notification enqueues on the real WA/SMS channel router and is flushed with other outbox rows; stub channel removed; unit test proves delivery path
- **Signed:** 2026-07-19
- **Notes:** `notifyWeekBlocked` — WA/SMS via `resolveLessonPushChannel` + flush; idempotency `quiz-blocked:…:{sms|whatsapp|sms-fallback}`

### S8-08 — Domain event persistence (event spine)

- **Epic:** E-26
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 8
- **Depends on:** S8-01
- **Spec refs:** `wiki/architecture/domain-events.md` (envelope + catalog); `audit_events` table (unused); ADR-005/006
- **Done when:** Events from the catalog (`kernel.user.registered`, `gran.enrolment.created`, `gran.lesson.completed`, `gran.quiz.passed`, `gran.certificate.issued`, `channels.message.delivered`) are persisted with envelope fields + correlation id at their emit points; existing SMS hooks unchanged; repository + emit-point unit tests
- **Signed:** 2026-07-19
- **Notes:** `publishDomainEvent` → `audit_events.payload_json` (full envelope); `action` = eventType; SMS hooks chained after persist

### S8-09 — `GET /v1/admin/users` + Learners UI

- **Epic:** E-25
- **Status:** done
- **Owner:** Backend + Frontend
- **Size:** M
- **Priority:** P1
- **Due:** Day 9
- **Depends on:** S8-02
- **Spec refs:** B-10; STATE next actions; admin-web `/learners` stub
- **Done when:** Paginated learners list API (filter by county, status, enrolment) behind admin role; `/learners` page renders live data with per-learner drill-in (enrolment, progress, consents); OpenAPI updated
- **Signed:** 2026-07-19
- **Notes:** `GET /v1/admin/users` + `GET /v1/admin/users/:id`; admin-web Learners page live

### S8-10 — Outbox / DLQ admin API + triage UI

- **Epic:** E-25
- **Status:** done
- **Owner:** Backend + Frontend
- **Size:** M
- **Priority:** P1
- **Due:** Day 10
- **Depends on:** S8-02
- **Spec refs:** `notification_outbox` (status/attempts); `notification_dlq` (write-only today); observability.md DLQ metric
- **Done when:** List/filter APIs for outbox + DLQ; retry action re-enqueues a DLQ row idempotently; `/outbox` page live with status counts; failed sends no longer invisible
- **Signed:** 2026-07-19
- **Notes:** `dlq-retry:{dlqId}` idempotency; status counts on list response

### S8-11 — Admin Lessons + Quizzes pages wired

- **Epic:** E-25
- **Status:** done
- **Owner:** Frontend
- **Size:** M
- **Priority:** P1
- **Due:** Day 10
- **Depends on:** S6-12, S8-02
- **Spec refs:** existing `PATCH /v1/admin/lessons/:id`, publish, `PATCH /v1/admin/quizzes/questions/:id`; admin-web stubs
- **Done when:** `/lessons` lists lessons with edit + publish (word-count errors surfaced); `/quizzes` lists questions with edit + blocked-learner view; both behind admin role
- **Signed:** 2026-07-19
- **Notes:** Added `GET /v1/admin/lessons` + `GET /v1/admin/quizzes/questions`; apiFetch reads nested `error.message`

### S8-12 — Content studio v1 — AI lesson expansion + review

- **Epic:** E-27
- **Status:** done
- **Owner:** Backend + Content
- **Size:** L
- **Priority:** P1
- **Due:** Day 12
- **Depends on:** S8-11
- **Spec refs:** GA-003; OQ-07/OQ-08; `validateLessonForPublish` (160–300 words); `chunkLessonForUssd`; course-overview.md
- **Done when:** Admin action drafts a 160–300-word expansion of a stub lesson via LLM (course overview + stub as context) into `draft` status; reviewer edits/approves in `/lessons`; publish goes through the existing gate without `--allow-short`; Weeks 1–2 fully published this way with agronomist sign-off logged in STATE
- **Signed:** 2026-07-19

### S8-13 — MCQ generation assist

- **Epic:** E-27
- **Status:** done
- **Owner:** Backend + Content
- **Size:** M
- **Priority:** P1
- **Due:** Day 12
- **Depends on:** S8-12
- **Spec refs:** GA-031; S7-05; quiz seeds (1 of 5 questions real per week)
- **Done when:** Admin action generates candidate MCQs (prompt + 4 options + single correct) from published lesson bodies; reviewer accepts/edits via existing question PATCH; Weeks 1–2 have 5 reviewed questions each; expert edit rate recorded
- **Signed:** 2026-07-19

### S8-14 — Sprint 8 exit checklist

- **Epic:** E-23
- **Status:** done
- **Owner:** Integration / QA / Product
- **Size:** S
- **Priority:** P1
- **Due:** Day 14
- **Depends on:** S8-02–S8-13
- **Spec refs:** `wiki/verification/sprint-exit-checklists/sprint-8-exit.md`
- **Done when:** Checklist signed; STATE handoff; unresolved items carried to Sprint 9 with owners
- **Signed:** 2026-07-19

---

## Out of scope (Sprint 9+)

- Engagement risk engine + FR-08 re-engagement (Sprint 9)
- Remediation recap/retest flow beyond real notify (Sprint 9)
- QR-signed certificates, S3 storage (Sprint 9)
- Photo/voice assignment proof, field-agent console, GRAN Tutor (Sprint 10)
- Readiness score, second vertical, Swahili, voice/IVR (backlog B-11–B-14)

## Risks

| Risk                                      | Mitigation                                                           |
| ----------------------------------------- | -------------------------------------------------------------------- |
| National ID backfill breaks dup checks    | HMAC index migration rehearsed on staging dump before prod           |
| LLM lesson quality below agronomy bar     | Human review is mandatory gate; measure edit rate on Weeks 1–2 first |
| Meta 24h window limits reply delivery     | In-window replies only; template fallback tracked under S7-06        |
| RBAC change locks out existing admin JWTs | Migration note + re-login instructions in environment-runbook        |
