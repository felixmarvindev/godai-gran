# Revenue Model — Godai / GRAN

## Phase 1 pilot (50 users)

| Item            | Decision                                                  |
| --------------- | --------------------------------------------------------- |
| **Payer**       | Grant / donor funds platform build and pilot operations   |
| **Farmer cost** | **Free** — no course fee, no airtime reimbursement in MVP |
| **Duration**    | 10-week avocado cohort + Sprint 0–7 build                 |

Decision date: 2026-07-04 (OQ-20 resolved). Commercial payer mix deferred post-pilot.

## Cost reference (vendor side)

See [quotation-reference.md](./quotation-reference.md) for development and monthly ops estimates:

- Phase 1 build: ~KES 3.1M (full platform quotation; GRAN MVP scope is narrower)
- Phase 2 ops run-rate: ~KES 117k/month (hosting, USSD, SMS, support)

## Unit economics (to model before scale)

| Input                                 | Estimate needed                            |
| ------------------------------------- | ------------------------------------------ |
| Messages per learner per course       | 50 lessons + 10 quizzes + reminders + cert |
| WhatsApp template cost                | Meta pricing tier at 50 → 50k users        |
| SMS fallback rate                     | % of cohort without WhatsApp               |
| USSD sessions per registration + quiz | ~15–25 sessions/user/course                |
| Cost per certified farmer             | Total pilot cost ÷ cert rate               |

**Action:** PM to build spreadsheet linked from Sprint 0 planning.

## Post-pilot revenue hypotheses (TBD)

Document and validate after 50-user pilot metrics:

| Stream                   | Hypothesis                                        | Validator                   |
| ------------------------ | ------------------------------------------------- | --------------------------- |
| **Donor / NGO**          | Fund cohorts by county or crop                    | Grant proposals             |
| **B2B exporter / buyer** | Pay per certified farmer for supplier pipeline    | Buyer interviews            |
| **County government**    | Subsidize extension digitization                  | Murang'a / Kisii engagement |
| **Farmer-paid**          | Low fee (KES 50–200) via M-Pesa after free Week 1 | Willingness-to-pay survey   |
| **Embedded finance**     | Cedric origination fees (Phase 2)                 | MFI partnership             |

## Cert economic value

GRAN certificate utility for:

- Export buyers (quality/traceability signal — weak until verification API live)
- Lenders (Cedric Phase 2 — weakened by honor-system assignments in pilot)
- Farmer employability (HIREDD Phase 2)

Validate in pilot: survey certified vs non-certified farmers on market access outcomes.

## Related docs

- [competitive-landscape.md](./competitive-landscape.md)
- [quotation-reference.md](./quotation-reference.md)
- [pilot-runbook.md](../operations/pilot-runbook.md)
