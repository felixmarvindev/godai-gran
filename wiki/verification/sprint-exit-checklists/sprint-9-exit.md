# Sprint 9 Exit Checklist

**Sprint:** 9 — Intelligence & Credential
**Exit test:** Risk engine + re-engagement automated; remediation loop closed; unit economics answered; QR-verifiable certificate; GA-003 closed
**Exit date:** _pending_

---

## Automated / tooling

- [ ] `npm run test` PASS (unit)
- [ ] Gates 1–4 suites + `test:e2e` still green
- [ ] `npm run test:evolution` (S9-11) PASS — risk transitions, re-engagement idempotency, block→recap→retest→unblock, QR verify valid + tampered

## Engagement intelligence

- [ ] Nightly risk score persisted for every active enrolment (S9-02)
- [ ] 14-day re-engagement fires once per inactivity episode; paused users skipped (S9-03)
- [ ] Risk triage queue live in admin; dropout SOP updated (S9-04)
- [ ] Blocked learner completes recap → retest → unblock on USSD and WA (S9-05)

## Economics & events

- [ ] Dashboard reports messages/learner, SMS-fallback %, cost per active + per certified learner (S9-06)
- [ ] Figures exported to `wiki/commercial/` and referenced by revenue-model.md (EA-021)

## Credential

- [x] Cert PDF embeds signed QR; verifier page validates + detects tampering (S9-07); OQ-23 resolved
- [x] S3 certificate storage live; local stub retired for staging/prod (S9-08)
- [ ] Verification hits logged as events with source (S9-09)

## Content (GA-003 closure)

- [ ] All 50 lessons published at 160–300 words with agronomist sign-off (S9-10)
- [ ] All 10 quizzes have 5 reviewed MCQs (S9-10)
- [ ] `--allow-short` unused anywhere; S7-04/S7-05 closed in INDEX

---

## Sign-off

| Role        | Name | Date | Notes |
| ----------- | ---- | ---- | ----- |
| Backend     |      |      |       |
| Integration |      |      |       |
| QA          |      |      |       |
| Product     |      |      |       |
| Content     |      |      |       |
