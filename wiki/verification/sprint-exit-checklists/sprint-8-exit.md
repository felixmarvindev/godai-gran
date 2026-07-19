# Sprint 8 Exit Checklist

**Sprint:** 8 — Foundations & Trust
**Exit test:** Trust/compliance gaps closed; WA two-way live; admin cockpit core live; Weeks 1–2 content published via studio
**Exit date:** _pending_

---

## Automated / tooling

- [ ] `npm run test` PASS (unit)
- [ ] Gates 1–4 suites + `test:e2e` still green
- [ ] New integration tests: RBAC 403, users lookup auth, consent writes, WA reply send

## Trust & compliance

- [ ] Learner access token receives 403 on all `/v1/admin/*` routes (S8-02)
- [ ] `GET /v1/users/:msisdn` requires auth; self-or-admin only (S8-03)
- [ ] National ID encrypted at rest; backfill migration applied; duplicate detection verified (S8-04)
- [ ] `consent_logs` rows written on registration + WA opt-in; admin consent view live (S8-05)

## Channels & events

- [ ] Keyword replies (PROGRESS/QUIZ/CERT/HELP/STOP/RESUME) delivered on WhatsApp in-window (S8-06)
- [ ] Week-blocked notification sent on real channel; stub path removed (S8-07)
- [ ] Domain events persisted from all catalog emit points with correlation ids (S8-08)

## Admin cockpit

- [ ] `GET /v1/admin/users` + Learners UI live (S8-09)
- [ ] Outbox + DLQ list/retry live; DLQ no longer write-only (S8-10)
- [ ] Lessons + Quizzes pages wired to existing admin APIs (S8-11)

## Content studio

- [ ] Weeks 1–2 lessons published at 160–300 words via LLM-draft + agronomist review (S8-12)
- [ ] Weeks 1–2 quizzes have 5 reviewed MCQs each; expert edit rate recorded (S8-13)
- [ ] No `--allow-short` used for Weeks 1–2

---

## Sign-off

| Role        | Name | Date | Notes |
| ----------- | ---- | ---- | ----- |
| Backend     |      |      |       |
| Integration |      |      |       |
| QA          |      |      |       |
| Product     |      |      |       |
| Content     |      |      |       |
