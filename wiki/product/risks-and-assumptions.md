# Risks and Assumptions

## Risks (from dev documentation + Sprint 0)

| ID   | Risk                                    | Likelihood | Impact | Mitigation                                                               |
| ---- | --------------------------------------- | ---------- | ------ | ------------------------------------------------------------------------ |
| R-01 | WhatsApp template approval delays       | Medium     | High   | Submit Day 5 Sprint 0; escalate if >14 days                              |
| R-02 | USSD shortcode provisioning delay       | Medium     | High   | Submit live code Day 3; use sandbox                                      |
| R-03 | Low literacy — USSD abandonment         | Medium     | Medium | Microlearning; numbered menus                                            |
| R-04 | USSD session timeout mid-flow           | Medium     | Medium | Redis state; resume logic                                                |
| R-05 | Lesson content not CMS-ready            | High       | High   | Content readiness review S0-45                                           |
| R-06 | Network differences Safaricom/Airtel    | Low        | Medium | Test both; AT multi-network                                              |
| R-07 | KDPA non-compliance                     | Low        | High   | S0-46 compliance checklist                                               |
| R-08 | Meta template rejection                 | Medium     | Medium | UTILITY category; resubmit fast                                          |
| R-09 | Scope creep to Phase 2 modules          | Medium     | Medium | Scope guard in AGENTS.md                                                 |
| R-10 | Agro-Shop POS needs richer UI than USSD | Medium     | Medium | Phase 2 channel decision (OQ-02)                                         |
| R-11 | Assignment fraud (honor-system DONE)    | Medium     | Medium | Accepted for pilot; weak Cedric signal; revisit Phase 2 (OQ-16, ADR-001) |

## Assumptions

- Africa's Talking for USSD/SMS MVP (not direct Safaricom code)
- English only for Phase 1
- One active course enrolment per user
- Dedicated SIM for WhatsApp Business API
- Client funds third-party accounts (AT, Meta, AWS)
- 50 pilot users for soft launch
- MSISDN from Safaricom session for OTP target
