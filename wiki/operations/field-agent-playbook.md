# Field Agent Playbook — GRAN Pilot

For **Agnes** persona and county extension workers assisting the 50-user pilot.

See also: [pilot-runbook.md](./pilot-runbook.md), [ADR-002](../adr/ADR-002-identity-recovery.md), [personas.md](../product/personas.md).

## Role

| Responsibility           | Detail                                                                   |
| ------------------------ | ------------------------------------------------------------------------ |
| Bulk assist registration | Help farmers complete USSD *384# or agent-assisted signup                |
| Identity vouch           | Verify National ID in person for SIM swap recovery                       |
| L2 support               | Troubleshoot lesson delivery, quiz access, OTP issues                    |
| Dropout outreach         | Call farmers inactive 14+ days from **Risk triage** in the Agent console |
| Progress monitoring      | Weekly check: registrations, Week 1 confirm rate via **My learners**     |

## Console-first SOPs (S10-04)

1. Sign in to **GRAN Agent** console with your `field_agent` account (OTP)
2. Open **Risk triage** — scoped to your assigned cohort only (medium/high by default)
3. Call / visit in score order; prioritize **high** and **≥14d inactive**
4. Log outcomes in **Agent notes** (saved on the learner) — this is the contact log
5. Use **My learners** for progress (week/lesson) and last-activity context from risk rows
6. CSV export remains available but is optional; prefer the live queue

Admins assign your cohort under **Admin → Cohorts** (`POST /v1/admin/agent-learners`).

## Agent-assisted registration

Use when farmer cannot complete USSD alone (literacy, shared phone, OTP failure):

1. Confirm farmer identity with National ID (physical card)
2. Collect: name, ID, county, sub-county, ward, user type
3. Register via admin UI or field-agent API (Phase 1: admin UI minimum; assisted flow S10-05)
4. Set `registration_channel = field_agent`
5. Confirm WhatsApp opt-in or SMS path with farmer
6. Walk through first enrolment in Commercial Avocado Farming
7. Ask admin to add the learner to your cohort if not auto-assigned

## Onboarding script (English / Swahili)

**English:**

> Welcome to GRAN Avocado Training on Godai. Dial *384# to register or I will help you register today. You will receive one lesson each weekday on WhatsApp or SMS. Reply 1 when you read each lesson. Every Friday, do the assignment and reply DONE. Pass the weekly quiz to continue. After 10 weeks you can earn a GRAN certificate.

**Swahili (summary):**

> Karibu GRAN. Piga *384# kujiandikisha. Kila siku utapata somo kwa WhatsApp au SMS. Jibu 1 umesoma. Ijumaa fanya kazi na jibu DONE. Fanya mtihani wa wiki. Baada ya wiki 10 unaweza kupata cheti.

## KPIs (pilot)

| Metric                                 | Target          |
| -------------------------------------- | --------------- |
| Assisted registrations / week          | Per county plan |
| Registration completion (assisted)     | >90%            |
| Day 1 lesson confirm (assisted cohort) | >85%            |
| Week 4 retention (assisted)            | >55%            |

## Escalation

| Tier | Channel                     | Who                                               |
| ---- | --------------------------- | ------------------------------------------------- |
| L1   | USSD HELP keyword           | Auto message                                      |
| L2   | Field agent (this playbook) | Agnes / county agents                             |
| L3   | Farmer support MSISDN       | **+254 XXX XXX XXX** (TBD — publish before pilot) |

### L2 dropout flow (use Risk triage queue)

1. Open **GRAN Agent → Risk triage** (cohort-scoped; admins see all)
2. Filter **medium + high** (default); optional county filter for your assignment
3. Call / visit in score order; prioritize **high** and **≥14d inactive**
4. Log outcome in the **Agent notes** column (saved on the learner)
5. Day-21 visits: note resume help, STOP clarification, or escalate to L3

Do **not** direct farmers to internal Slack.

## SIM swap recovery

1. Farmer visits with National ID
2. Agent verifies against admin user lookup
3. Agent submits recovery ticket with new MSISDN
4. Admin executes MSISDN update per [ADR-002](../adr/ADR-002-identity-recovery.md)

## Training checklist (before pilot)

- [ ] Agent can demo full USSD registration on own phone
- [ ] Agent knows WhatsApp vs SMS path for feature-phone farmers
- [ ] Agent has admin read access to **Risk triage** queue / CSV export (S9-04)
- [ ] Farmer support MSISDN posted at recruitment venues
