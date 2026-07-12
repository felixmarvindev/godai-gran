# Sprint 3 Exit Checklist

**Sprint:** 3 — Enrolment + Content + WhatsApp Inbound  
**Exit test:** TC-02 (USSD enrolment) + keyword parser unit suite

---

## Automated

- [ ] `npm run test` PASS (unit)
- [ ] `npm run test:integration` PASS (auth + enrolment API)
- [x] TC-02 USSD enrolment integration test PASS (`npm run test:ussd`)
- [x] Keyword parser unit tests PASS (`1`, `DONE`, `HELP`, `STOP`)

---

## USSD sandbox (manual)

- [ ] Register new MSISDN (or use existing registered user from Sprint 2)
- [ ] Re-dial `*384#` → enrolment flow (not registration)
- [ ] Select Horticulture → Commercial Avocado Farming → Enrol Now
- [ ] END success message displayed
- [ ] Postgres: `enrolments.status = active`, `current_week = 1`, `current_lesson = 1`
- [ ] Re-dial → main menu shell (not enrolment again)

---

## WhatsApp / content (manual or dev log)

- [x] Enrolment creates `notification_outbox` row (or dev log for `gran_enrolment_confirmation_v1`)
- [x] Weeks 1–2 lessons `status = published` in DB (minimum dev dataset)
- [x] Meta webhook verify challenge returns hub token (if S0-23 configured)
- [x] VasPro SMS milestones (OTP, reg welcome, enrolment) via outbox (`npm run test:sms`)

---

## Deferred (not Sprint 3 exit)

- [ ] All 50 lessons 160–300 words (S0-45 / pilot gate)
- [ ] Real WA template send (S0-22 approval)
- [ ] Lesson push scheduler (Sprint 4)
- [ ] USSD lesson pull / quiz (Sprints 4–5)

---

## Sign-off

| Role        | Name | Date | Notes            |
| ----------- | ---- | ---- | ---------------- |
| Integration |      |      | TC-02 USSD       |
| QA          |      |      | Keyword parser   |
| Content     |      |      | Week 1–2 publish |
