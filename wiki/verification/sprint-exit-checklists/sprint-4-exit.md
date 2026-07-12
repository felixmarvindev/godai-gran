# Sprint 4 Exit Checklist

**Sprint:** 4 — Lesson Delivery  
**Exit test:** Gate 2 (lesson push <60s of schedule/trigger) + TC-03 / TC-04 / TC-05 / TC-19  
**Exit date:** 2026-07-12

---

## Automated

- [x] `npm run test` PASS (unit) — 222 passed (2026-07-12)
- [x] `npm run test:lessons` / `test:gate2` PASS — 37 passed (Gate 2 + TC suite)
- [x] Lesson dispatch → `lesson_logs.delivered_at` (TC-03) — `gate2.integration.test.ts`
- [x] Keyword confirm `1` → `read_confirmed_at` (TC-04) — `gate2.integration.test.ts`
- [x] USSD Read Today's Lesson ≤5 screens (TC-05) — `gate2.integration.test.ts` + unit pull tests
- [x] SMS-preferred user gets SMS lesson (TC-19) — Gate 2 suite + `lesson-push.test.ts`
- [x] Gate 2 timing: delivery committed within 60s of dispatch trigger

**Command:** `npm run test:lessons` (alias `test:gate2`). Requires Postgres + seeds (`db:seed`).

---

## Scheduler / channels (proven by automation + unit)

- [x] Manual `POST` dispatch for enrolled test MSISDN — `POST /v1/admin/lessons/dispatch` (Gate 2 suite)
- [x] WA path: outbox / Meta send (or dev log) for `gran_lesson_delivery_v1` — unit + S4-08 (credentials optional)
- [x] SMS path: VasPro allowlist or suppressed log in local — TC-19 / allowlist policy
- [x] Paused enrolment skipped — `lesson-delivery-service.test.ts`
- [x] Weekend cron no-op — `lesson-cron.test.ts` / `enqueueDailyLessonDispatch` weekend skip
- [x] 3-day reminder scan skips confirmed / paused — `lesson-reminders.test.ts` + `remindLessonToUser` skips

---

## USSD (automated coverage of sandbox paths)

- [x] Enrolled user → main menu → `1` Read Today's Lesson — Gate 2 TC-05
- [x] Pagination Continue / Confirm read / Menu — `lesson-handler.test.ts`
- [x] Options 2–5 still stub / Available soon — `main-menu-handler.test.ts`

---

## Deferred (not Sprint 4 exit)

- [ ] All 50 lessons 160–300 words (S0-45 / pilot gate)
- [ ] Meta template APPROVED production sends (S0-22)
- [ ] Quiz / My Progress (Sprint 5)
- [ ] TC-12 mid-registration resume (P2)

---

## Sign-off

| Role        | Name   | Date       | Notes                                                     |
| ----------- | ------ | ---------- | --------------------------------------------------------- |
| Integration | Cursor | 2026-07-12 | Gate 2 via `npm run test:lessons` (dispatch <60s)         |
| QA          | Cursor | 2026-07-12 | TC-03/04/05/19 automated; unit suite 222 passed           |
| Product     | Eng    | 2026-07-12 | Gate 2 accepted on automated proof; AT/Meta live optional |
