# Gate 4 UAT Scorecard

**Sprint:** 7 — S7-02  
**Gate criteria:** ≥95% scenarios pass; **zero open P1/P2** bugs ([ussd-test-scenarios.md](./ussd-test-scenarios.md)).  
**Cohort:** 10 farmers (UAT) before 50-user soft launch (S7-12).  
**Channels:** USSD primary; WhatsApp/SMS as noted.

**How to use:** Fill **Result** (`pass` / `fail` / `blocked` / `n/a`), **Date**, **Tester**, **Notes**. Failures → bug ID in Notes; must be closed before Gate 4 sign-off.

---

## Summary (fill at end of S7-11)

| Metric             | Target | Actual |
| ------------------ | ------ | ------ |
| Scenarios executed | ≥22 P1 |        |
| Pass rate          | ≥95%   |        |
| Open P1            | 0      |        |
| Open P2            | 0      |        |
| Gate 4 decision    | Pass   |        |

---

## Scenario matrix

| ID    | Scenario                             | Channel      | Pri | Owner (role) | Result | Date | Tester | Notes |
| ----- | ------------------------------------ | ------------ | --- | ------------ | ------ | ---- | ------ | ----- |
| TC-01 | New user registration + OTP          | USSD / Web   | P1  | QA           |        |      |        |       |
| TC-02 | Enrol in Avocado course              | USSD         | P1  | QA           |        |      |        |       |
| TC-03 | Lesson 1 delivered Day 1             | WA / SMS     | P1  | Integration  |        |      |        |       |
| TC-04 | Reply `1` confirms read              | WA / SMS     | P1  | QA           |        |      |        |       |
| TC-05 | Pull lesson via USSD                 | USSD         | P1  | QA           |        |      |        |       |
| TC-06 | Quiz unlock after lesson 5           | WA / SMS     | P1  | QA           |        |      |        |       |
| TC-07 | Quiz pass 4/5 → week advances        | USSD         | P1  | QA           |        |      |        |       |
| TC-08 | Fail then retake pass (max 2)        | USSD         | P1  | QA           |        |      |        |       |
| TC-09 | Fail twice → week blocked + notify   | USSD / Admin | P2  | QA           |        |      |        |       |
| TC-10 | Assignment DONE                      | WA / SMS     | P1  | QA           |        |      |        |       |
| TC-11 | My Progress matches DB               | USSD         | P1  | QA           |        |      |        |       |
| TC-12 | Session timeout mid-registration     | USSD         | P2  | QA           |        |      |        |       |
| TC-13 | Duplicate MSISDN registration        | USSD         | P1  | QA           |        |      |        |       |
| TC-14 | Invalid National ID                  | USSD         | P1  | QA           |        |      |        |       |
| TC-15 | Returning user skips registration    | USSD         | P1  | QA           |        |      |        |       |
| TC-16 | STOP pauses lessons                  | WA / SMS     | P2  | QA           |        |      |        |       |
| TC-17 | Certificate eligibility → PDF + code | USSD / API   | P1  | QA           |        |      |        |       |
| TC-18 | County browse More… (>7)             | USSD         | P2  | QA           |        |      |        |       |
| TC-19 | SMS fallback user (not WA)           | SMS          | P1  | Integration  |        |      |        |       |
| TC-20 | Real SIM Safaricom + Airtel OTP      | SMS / USSD   | P1  | Field        |        |      |        |       |
| TC-21 | County search `muranga`              | USSD         | P1  | QA           |        |      |        |       |
| TC-22 | County search `ki` multi             | USSD         | P1  | QA           |        |      |        |       |
| TC-23 | County search no results             | USSD         | P2  | QA           |        |      |        |       |
| TC-24 | Sub-county/ward scoped               | USSD         | P1  | QA           |        |      |        |       |
| TC-25 | County number `21`                   | USSD         | P1  | QA           |        |      |        |       |
| TC-26 | Invalid county number `48`           | USSD         | P2  | QA           |        |      |        |       |

**P1 count:** 20 · **P2 count:** 6 · **Total:** 26  
**Pass rate formula:** `(pass) / (pass + fail)` excluding `n/a` and `blocked` (blocked counts as fail until unblocked).

---

## Automation cross-check (pre-UAT)

| Suite          | Command                                | Covers (approx.)          |
| -------------- | -------------------------------------- | ------------------------- |
| Gate 1         | `npm run test:gate1`                   | TC-01 / OTP slice         |
| USSD / enrol   | `npm run test:ussd` / `test:enrolment` | TC-02, TC-15, search      |
| Gate 2 lessons | `npm run test:lessons`                 | TC-03–05, TC-19           |
| Gate 3 quiz    | `npm run test:quiz`                    | TC-06–08, TC-11           |
| Cert engine    | `npm run test:cert`                    | TC-17 engine              |
| E2E (S7-03)    | `npm run test:e2e`                     | Critical path once landed |

Automation does **not** replace field UAT for TC-20 or human scorecard sign-off.

---

## Open defects (Gate 4 blockers)

| ID  | Severity | Scenario | Summary | Status |
| --- | -------- | -------- | ------- | ------ |
| —   | —        | —        | —       | —      |

---

## Sign-off (after S7-11)

| Role        | Name | Date | Notes |
| ----------- | ---- | ---- | ----- |
| QA          |      |      |       |
| Integration |      |      |       |
| Product     |      |      |       |
