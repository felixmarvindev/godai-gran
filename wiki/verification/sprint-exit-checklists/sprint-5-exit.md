# Sprint 5 Exit Checklist

**Sprint:** 5 — Quiz + Progress  
**Exit test:** Gate 3 (quiz scoring + mastery gate) + TC-06 / TC-07 / TC-08 / TC-11  
**Exit date:** 2026-07-12

---

## Automated

- [x] `npm run test` PASS (unit) — 267 passed | 3 skipped (2026-07-12)
- [x] `npm run test:quiz` / `test:gate3` PASS — 32 passed (Gate 3 + TC suite)
- [x] Quiz unlock after 5 lessons (TC-06) — `gate3.integration.test.ts` + `quiz-unlock.test.ts`
- [x] Pass 4/5 → week advances + pass notify (TC-07 / AS-06) — Gate 3 + `quiz-service.test.ts` / `quiz-result.test.ts`
- [x] Fail then retake pass; max 2 attempts (TC-08 / AS-07) — Gate 3 + `quiz-service.test.ts`
- [x] My Progress matches DB (TC-11 / AS-10) — Gate 3 + `progress-service.test.ts`

**Command:** `npm run test:quiz` (alias `test:gate3`). Requires Postgres + seeds (`db:seed`).

---

## Channels (proven by automation + unit)

- [x] Unlock / result templates via outbox (Meta or SMS / dev log) — `quiz-unlock.test.ts` / `quiz-result.test.ts`
- [x] USSD Take Quiz from main menu — `quiz-handler.test.ts` (S5-06/S5-07)
- [x] Keyword `QUIZ` / `DONE` paths — `inbound-keyword-handler.test.ts` (S5-08 / S5-12)
- [x] Quiz reminder skips passed / paused / max attempts — S5-09 (`quiz-reminder.test.ts`)

---

## Deferred (not Sprint 5 exit)

- [ ] Certificate PDF (Sprint 6)
- [ ] TC-09 full admin remediation UI
- [ ] All quiz MCQ copy finalized (content / GA-031)
- [ ] Meta interactive quiz if USSD-first accepted
- [x] S5-09 3-day quiz reminder job (P2) — completed 2026-07-12

---

## Sign-off

| Role        | Name   | Date       | Notes                                      |
| ----------- | ------ | ---------- | ------------------------------------------ |
| Integration | Cursor | 2026-07-12 | Gate 3 via `npm run test:quiz` (32 passed) |
| QA          | Cursor | 2026-07-12 | Unit 267; TC-06/07/08/11 covered           |
| Product     | —      | —          | Optional product countersign               |
