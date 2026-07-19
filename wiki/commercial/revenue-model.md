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

## Unit economics (live dashboard — S9-06 / EA-021)

| Input                            | Where tracked                                                                       |
| -------------------------------- | ----------------------------------------------------------------------------------- |
| Messages per learner per course  | Admin → Economics / `GET /v1/admin/unit-economics`                                  |
| WhatsApp / SMS / USSD unit rates | Env `COST_*_KES` — defaults in [messaging-cost-model.md](./messaging-cost-model.md) |
| SMS fallback rate                | Economics dashboard (`smsFallbackShare`)                                            |
| USSD sessions                    | `ussd.session_started` audit events                                                 |
| Cost per certified farmer        | Economics → `costPerCertifiedFarmerKes`                                             |

**Export / model file:** [messaging-cost-model.md](./messaging-cost-model.md) (update snapshot table after each pilot week).

**Action:** PM to keep snapshot log current; vendor invoice rates replace env defaults when available.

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
