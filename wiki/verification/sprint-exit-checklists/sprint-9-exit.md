# Sprint 9 Exit Checklist

**Sprint:** 9 — Intelligence & Credential
**Exit test:** Risk engine + re-engagement automated; remediation loop closed; unit economics answered; QR-verifiable certificate; GA-003 closed
**Exit date:** 2026-07-20

> Engineering exit signed for S9-01–S9-09 + S9-11. **GA-003 / S9-10** agronomist field sign-off, `--allow-short` retirement, and S7-04/S7-05 close carried to Sprint 10. Sprint 10 already scoped (`wiki/sprints/sprint-10/tasks.md`).

---

## Automated / tooling

- [x] `npm run test` PASS (unit) — **421 passed**, 27 skipped (2026-07-20)
- [~] Gates 1–4 suites + `test:e2e` — not re-run this session (integration needs Postgres/`RUN_INTEGRATION_TESTS=1`); prior sprint coverage intact; Gate 5 green below
- [x] `npm run test:evolution` (S9-11) PASS — risk transitions, re-engagement idempotency, block→recap→retest→unblock, QR verify valid + tampered (**39 tests**)

## Engagement intelligence

- [x] Nightly risk score persisted for every active enrolment (S9-02) — `EngagementRiskService` + `RISK_CRON_ENABLED` cron
- [x] 14-day re-engagement fires once per inactivity episode; paused users skipped (S9-03)
- [x] Risk triage queue live in admin; dropout SOP updated (S9-04) — `/risk` + `GET /v1/admin/risk-queue`
- [x] Blocked learner completes recap → retest → unblock on USSD and WA (S9-05) — eng + Gate 5; live channel smoke optional ops

## Economics & events

- [x] Dashboard reports messages/learner, SMS-fallback %, cost per active + per certified learner (S9-06) — `/economics`
- [x] Figures exported to `wiki/commercial/` and referenced by revenue-model.md (EA-021) — `messaging-cost-model.md` (live snapshot TBD after traffic)

## Credential

- [x] Cert PDF embeds signed QR; verifier page validates + detects tampering (S9-07); OQ-23 resolved
- [x] S3 certificate storage live; local stub retired for staging/prod (S9-08)
- [x] Verification hits logged as events with source (S9-09)

## Content (GA-003 closure)

- [~] All 50 lessons published at 160–300 words with agronomist sign-off (S9-10) — **eng published**; **agronomist per-week sign-off pending**
- [~] All 10 quizzes have 5 reviewed MCQs (S9-10) — **bank seeded weeks 1–10**; **agronomist review pending**
- [ ] `--allow-short` unused anywhere; S7-04/S7-05 closed in INDEX — **blocked on agronomist gate**

---

## Carry to Sprint 10 (owners)

| Item                                                 | Owner       | Notes                                     |
| ---------------------------------------------------- | ----------- | ----------------------------------------- |
| Agronomist W1–10 lesson + MCQ field sign-off         | Content     | Closes S9-10 / GA-003                     |
| Retire `--allow-short`; close S7-04 / S7-05 in INDEX | Backend     | After agronomist sign-off                 |
| Re-run Gates 1–4 + `test:e2e` with Postgres          | QA / Ops    | `RUN_INTEGRATION_TESTS=1`                 |
| Fill economics snapshot after live traffic           | Product     | `wiki/commercial/messaging-cost-model.md` |
| Wasender smoke + field re-review                     | Integration | Soft-launch gate                          |

---

## Sign-off

| Role        | Name   | Date       | Notes                                                    |
| ----------- | ------ | ---------- | -------------------------------------------------------- |
| Backend     | Cursor | 2026-07-20 | S9-01–S9-09 + S9-11; eng exit; GA-003 carry to Sprint 10 |
| Integration | —      | —          | Gate/e2e re-run when Postgres up                         |
| QA          | Cursor | 2026-07-20 | Unit 421 + Gate 5 / `test:evolution` green               |
| Product     | —      | —          | Economics live figures after traffic                     |
| Content     | —      | —          | Agronomist field sign-off required before full GA-003    |
