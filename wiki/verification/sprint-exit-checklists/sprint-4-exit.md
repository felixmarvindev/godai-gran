# Sprint 4 Exit Checklist

**Sprint:** 4 — Lesson Delivery  
**Exit test:** Gate 2 (lesson push <60s of schedule/trigger) + TC-03 / TC-04 / TC-05 / TC-19  
**Exit date:** _pending_

---

## Automated

- [ ] `npm run test` PASS (unit)
- [ ] `npm run test:integration` PASS
- [x] Lesson dispatch → `lesson_logs.delivered_at` (TC-03) — `npm run test:lessons`
- [x] Keyword confirm `1` → `read_confirmed_at` (TC-04) — `gate2.integration.test.ts`
- [x] USSD Read Today's Lesson ≤5 screens (TC-05) — `gate2.integration.test.ts`
- [x] SMS-preferred user gets SMS lesson (TC-19) — Gate 2 suite + `lesson-push.test.ts`
- [x] Gate 2 timing: delivery committed within 60s of dispatch trigger

**Command:** `npm run test:lessons` (alias `test:gate2`). Requires Postgres + seeds (`db:seed`).

---

## Scheduler / channels (manual or staging)

- [ ] Manual `POST` dispatch (or cron) for enrolled test MSISDN
- [ ] WA path: outbox / Meta send (or dev log) for `gran_lesson_delivery_v1`
- [ ] SMS path: VasPro (allowlisted) or suppressed log in local
- [ ] Paused enrolment skipped by scheduler
- [ ] Weekend cron no-op (or unit proof)
- [ ] 3-day reminder enqueued only when unconfirmed

---

## USSD sandbox (manual)

- [ ] Enrolled user → main menu → `1` Read Today's Lesson
- [ ] Pagination Continue works; Menu returns to main menu
- [ ] Options 2–5 still stub / Available soon

---

## Deferred (not Sprint 4 exit)

- [ ] All 50 lessons 160–300 words (S0-45 / pilot gate)
- [ ] Meta template APPROVED production sends (S0-22)
- [ ] Quiz / My Progress (Sprint 5)
- [ ] TC-12 mid-registration resume (P2)

---

## Sign-off

| Role        | Name | Date | Notes  |
| ----------- | ---- | ---- | ------ |
| Integration |      |      |        |
| QA          |      |      |        |
| Product     |      |      | Gate 2 |
