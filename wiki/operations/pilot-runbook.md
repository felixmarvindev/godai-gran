# Pilot Runbook — 50 Users

Soft launch criteria from dev documentation (Sprint 7).

**Funding:** Grant-funded pilot — no farmer fees (see [revenue-model.md](../commercial/revenue-model.md)).

## Pre-launch checklist

- [ ] All Sprint 0 exit criteria met
- [ ] Sprints 1–7 deliverables complete
- [ ] 50 lessons ingested with 160–300 word bodies
- [ ] 10 quizzes × 5 questions in CMS
- [ ] 12 WhatsApp templates approved
- [ ] USSD production shortcode live
- [ ] Monitoring dashboards active
- [ ] Field agents trained per [field-agent-playbook.md](./field-agent-playbook.md)
- [ ] Farmer support MSISDN published

## Pilot cohort

- **Size:** 50 farmers
- **Geography:** Murang'a and Kisii counties (primary persona alignment); confirm with county extension partners
- **Devices:** Mix feature phone + WhatsApp users

## Recruitment script

> We are offering free avocado farming training on your phone — no smartphone app needed. Dial *384# or visit [venue] with your ID. One lesson each weekday for 10 weeks. Earn a GRAN certificate when you complete quizzes and assignments. **No cost** for this pilot.

Recruitment channels: farmer groups, county extension offices, NGO partner lists. Target 60 sign-ups for 50 active (buffer for dropout).

## Onboarding

1. Field agents ([field-agent-playbook.md](./field-agent-playbook.md)) assist registration
2. Enrol in Commercial Avocado Farming
3. Confirm WhatsApp or SMS delivery on Day 1 lesson

## Support escalation

| Tier | Channel               | Response                             |
| ---- | --------------------- | ------------------------------------ |
| L1   | USSD HELP keyword     | Auto message + USSD code             |
| L2   | Field agent           | In-person — see field-agent-playbook |
| L3   | Farmer support MSISDN | Published hotline (not Slack)        |

## Dropout handling

Triage source of truth: **Admin → Risk triage** (`/risk`) and `GET /v1/admin/risk-queue` (CSV via `/export`). Do **not** build call lists from ad-hoc SQL or manual spreadsheets.

1. **Day 3** — no lesson confirm → automatic reminder (scheduler); appears as elevated confirmation-lag risk on the queue
2. **Day 14** — inactive → `gran_reengagement_v1` (S9-03) + work the **medium/high** risk queue (export CSV for field agents)
3. **Day 21** — still inactive (high / critical inactivity) → agent phone visit; log outcome in **agent notes** on the risk queue
4. **Paused users** — STOP/PAUSE; agent may help resume on next field visit (notes retained on the learner)

## Success metrics

| Metric                     | Target                                                      |
| -------------------------- | ----------------------------------------------------------- |
| Registration completion    | >75%                                                        |
| Day 1 lesson confirm       | >80%                                                        |
| Week 1 quiz attempt        | >70%                                                        |
| Week 4 retention           | >50%                                                        |
| Certification rate (10 wk) | **30%** working hypothesis (revise after literature review) |

## Rollback

- Pause scheduler
- Broadcast SMS with support number
- Root cause in STATE.md blockers
