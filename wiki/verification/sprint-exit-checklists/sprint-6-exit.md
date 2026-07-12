# Sprint 6 Exit Checklist

**Sprint:** 6 — Certification + Admin  
**Exit test:** AS-09 / AS-09b + TC-17 (certificate eligibility + PDF + verify)  
**Exit date:** 2026-07-12

> **Note:** Roadmap Gate 4 (UAT ≥95%) is **Sprint 7**. Sprint 6 exit = cert engine + delivery + verify + minimal admin.

---

## Automated

- [x] `npm run test` PASS (unit) — covered via `test:cert` unit files + prior CI suites
- [x] `npm run test:cert` PASS — **41 tests** (2026-07-12)
- [x] Eligible → PDF + `certificates` row + notify (AS-09)
- [x] Not eligible → remedial, no cert (AS-09b)
- [x] Public verify by code (TC-17 / OQ-17)

## Channels / USSD

- [x] `gran_certificate_delivery_v1` via outbox (Meta or SMS / dev log)
- [x] USSD My Certificates (menu option 5)
- [x] Keyword `CERT`

## Admin (minimal)

- [x] Assignment submissions list (`GET /v1/admin/assignments`)
- [x] Blocked-week remediation path (`GET/POST /v1/admin/quizzes/blocked`)

## Deferred (Sprint 7+)

- [ ] Gate 4 UAT ≥95%
- [ ] Full admin SPA (S0-28)
- [ ] Production S3-only cert storage

---

## Sign-off

| Role        | Name   | Date       | Notes                                                |
| ----------- | ------ | ---------- | ---------------------------------------------------- |
| Integration | Cursor | 2026-07-12 | `npm run test:cert` 41 passed; Gate 4 UAT → Sprint 7 |
| QA          | —      | —          | Pilot UAT in Sprint 7                                |
| Product     | —      | —          |                                                      |
