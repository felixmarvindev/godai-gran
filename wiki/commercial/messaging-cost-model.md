# Messaging cost model (EA-021 / S9-06)

Live figures: **GRAN Admin → Economics** (`GET /v1/admin/unit-economics`).

This doc is the commercial export of the unit-economics dashboard for [revenue-model.md](./revenue-model.md).

## Per-unit rates (KES)

Configurable via env (defaults used by the API):

| Channel            | Env                     | Default | Source                                      |
| ------------------ | ----------------------- | ------- | ------------------------------------------- |
| WhatsApp / message | `COST_WA_KES`           | 0.35    | Placeholder until Meta/Wasender invoice     |
| SMS / message      | `COST_SMS_KES`          | 0.80    | Placeholder; quotation has monthly SMS line |
| USSD / session     | `COST_USSD_SESSION_KES` | 1.25    | Midpoint of ~0.50–2.00 in channel-ops       |

Monthly vendor aggregates remain in [quotation-reference.md](./quotation-reference.md) (~KES 10k USSD rental, ~7.5k USSD sessions, ~5k SMS).

## How metrics are counted

| Metric                  | Source                                                                      |
| ----------------------- | --------------------------------------------------------------------------- |
| Messages by channel     | `notification_outbox` where `status=sent`                                   |
| SMS fallback share      | Outbox SMS rows whose `idempotency_key` contains `sms-fallback` ÷ (WA + FB) |
| Reminder volume         | Lesson / quiz / re-engagement templates + key prefixes                      |
| USSD sessions           | `audit_events.action = ussd.session_started` (written on new dial)          |
| Active learners         | `enrolments.status = active`                                                |
| Certified farmers       | `certificates` row count                                                    |
| Cost / active           | Estimated total KES ÷ active enrolments                                     |
| Cost / certified farmer | Estimated total KES ÷ certificates                                          |

Estimated total KES = `(WA msgs × COST_WA) + (SMS msgs × COST_SMS) + (USSD sessions × COST_USSD)`.

## Snapshot discipline

After each pilot week (or before donor reporting):

1. Open Admin → Economics and record KPIs below
2. Update the snapshot table
3. Link the date in STATE.md handoff if material

### Snapshot log

| Date       | Active | Certs | Msgs/active | SMS FB % | Cost/active | Cost/certified | Notes                              |
| ---------- | ------ | ----- | ----------- | -------- | ----------- | -------------- | ---------------------------------- |
| 2026-07-19 | —      | —     | —           | —        | —           | —              | Dashboard live; fill after traffic |

## Related

- [revenue-model.md](./revenue-model.md) — payer hypothesis + scale inputs
- [quotation-reference.md](./quotation-reference.md) — vendor monthly quotes
- [channel-ops-playbook.md](../operations/channel-ops-playbook.md) — USSD session cost band
