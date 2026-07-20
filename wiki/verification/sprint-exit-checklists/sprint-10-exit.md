# Sprint 10 Exit Checklist

**Sprint:** 10 — Pilot Superpowers + Production Resume
**Exit test:** Evidence assignments + agent console + Tutor beta shipped; Gate 4 ≥95%; 50-user soft launch executed
**Exit date:** _pending_

---

## Automated / tooling

- [ ] `npm run test` PASS (unit)
- [ ] All prior gate suites + `test:e2e` + `test:evolution` green
- [ ] Production smoke (`/health`, OTP, USSD webhook, WA/SMS outbox) from prod URLs — runbook + script ready (S7-08); execute at go-live

## Pilot superpowers

- [ ] WA image/audio ingested, stored, linked to sender; idempotent (S10-02)
- [ ] Assignment proof attaches to open week; admin review queue live; DONE fallback intact (S10-03)
- [ ] Field-agent role sees only assigned cohort: risk queue, progress, contact log (S10-04)
- [ ] Assisted + group registration with learner-phone OTP and per-learner consent (S10-05)
- [ ] Tutor beta: ≤10 consented users; corpus-grounded; all Q/A logged; kill switch verified (S10-06)

## Production resume (deferred S7 track)

- [ ] S7-07 production channel cutover checklist executed
- [ ] S7-08 production deploy + smoke green (runbook signed at go-live)
- [ ] S7-09 observability dashboards/alerts live
- [ ] S7-11 Gate 4 UAT scorecard ≥95%; zero open P1/P2
- [ ] S7-12 soft launch ≥50 active enrolments; Day-1 confirm rate logged

## Pilot readiness

- [ ] Agents onboarded to cohort console before launch day
- [ ] Support MSISDN + escalation table live (S7-10)
- [ ] Rollback path rehearsed

---

## Sign-off

| Role        | Name | Date | Notes |
| ----------- | ---- | ---- | ----- |
| Backend     |      |      |       |
| Integration |      |      |       |
| QA          |      |      |       |
| Product     |      |      |       |
| Field ops   |      |      |       |
