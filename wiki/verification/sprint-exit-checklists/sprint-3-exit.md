# Sprint 3 Exit Checklist

**Sprint:** 3 — Enrolment + Content + WhatsApp Inbound  
**Exit test:** TC-02 (USSD enrolment) + keyword parser unit suite  
**Exit date:** 2026-07-12

---

## Automated

- [x] `npm run test` PASS (unit) — 136 passed (2026-07-12)
- [x] `npm run test:integration` PASS (auth + enrolment + Gate 1 + USSD) — 8 passed
- [x] TC-02 USSD enrolment integration test PASS (`npm run test:ussd`)
- [x] Keyword parser unit tests PASS (`1`, `DONE`, `HELP`, `STOP`) — `npm run test:keywords`
- [x] SMS outbox milestones PASS (`npm run test:sms`)

---

## USSD sandbox (manual)

- [x] Register new MSISDN (or use existing registered user from Sprint 2)
- [x] Re-dial `*384#` → enrolment flow (not registration)
- [x] Select Horticulture → Commercial Avocado Farming → Enrol Now
- [x] END success message displayed
- [x] Postgres: `enrolments.status = active`, `current_week = 1`, `current_lesson = 1`
- [x] Re-dial → main menu shell (not enrolment again)
- [x] VasPro SMS received for OTP / enrolment confirmation (live credentials)

---

## WhatsApp / content (manual or dev log)

- [x] Enrolment creates `notification_outbox` row (or SMS for `gran_enrolment_confirmation_v1`)
- [x] Weeks 1–2 lessons `status = published` in DB (minimum dev dataset)
- [x] Meta webhook verify challenge returns hub token (supertest + `META_VERIFY_TOKEN`)
- [x] VasPro SMS milestones (OTP, reg welcome, enrolment) via outbox (`npm run test:sms`)

---

## Deferred (not Sprint 3 exit)

- [ ] All 50 lessons 160–300 words (S0-45 / pilot gate)
- [ ] Real WA template send (S0-22 approval)
- [ ] Lesson push scheduler (Sprint 4)
- [ ] USSD lesson pull / quiz (Sprints 4–5)
- [ ] TC-12 mid-registration resume (P2)

---

## Sign-off

| Role        | Name   | Date       | Notes                                         |
| ----------- | ------ | ---------- | --------------------------------------------- |
| Integration | Felix  | 2026-07-12 | TC-02 AT sandbox + VasPro SMS live            |
| QA          | Cursor | 2026-07-12 | `test` / `test:integration` / keywords green  |
| Content     | Eng    | 2026-07-12 | Week 1–2 published via import `--allow-short` |
