# Sprint 6 Exit Checklist

**Sprint:** 6 — Certification + Admin  
**Exit test:** AS-09 / AS-09b + TC-17 (certificate eligibility + PDF + verify)  
**Exit date:** _pending_

> **Note:** Roadmap Gate 4 (UAT ≥95%) is **Sprint 7**. Sprint 6 exit = cert engine + delivery + verify + minimal admin.

---

## Automated

- [ ] `npm run test` PASS (unit)
- [ ] `npm run test:cert` PASS
- [ ] Eligible → PDF + `certificates` row + notify (AS-09)
- [ ] Not eligible → remedial, no cert (AS-09b)
- [ ] Public verify by code (TC-17 / OQ-17)

---

## Channels / USSD

- [ ] `gran_certificate_delivery_v1` via outbox (Meta or SMS / dev log)
- [ ] USSD My Certificates (menu option 5)
- [ ] Keyword `CERT`

---

## Admin (minimal)

- [ ] Assignment submissions list (or deferred with note)
- [ ] Blocked-week remediation path (or deferred with note)

---

## Deferred (Sprint 7+)

- [ ] Gate 4 UAT ≥95%
- [ ] Full admin SPA (S0-28)
- [ ] Production S3-only cert storage

---

## Sign-off

| Role        | Name | Date | Notes |
| ----------- | ---- | ---- | ----- |
| Integration |      |      |       |
| QA          |      |      |       |
| Product     |      |      |       |
