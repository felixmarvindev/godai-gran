# Channel Operations Playbook

## Africa's Talking

| Task                    | Owner       | Notes                              |
| ----------------------- | ----------- | ---------------------------------- |
| Sandbox funding         | PM          | Day 1 Sprint 0                     |
| USSD app + shortcode    | Integration | Simulator then real SIM test Day 8 |
| Live shortcode request  | PM          | Day 3 — lead time variable         |
| SMS sender ID "GRAN"    | Integration | 3–5 business days                  |
| Webhook URL             | DevOps      | staging → production cutover       |
| Session cost monitoring | PM          | ~KES 0.50–2.00/session             |

## Meta WhatsApp

| Task                  | Owner       | Notes               |
| --------------------- | ----------- | ------------------- |
| Business verification | PM          | Dedicated SIM       |
| Template submission   | Integration | Day 5 — all 12      |
| Approval tracking     | Integration | Daily Days 6–10     |
| Rejection resubmit    | Integration | Within 24h          |
| Escalation            | PM          | If >14 days delayed |

## SMS costs

- Budget ~10,000 SMS/month (quotation)
- Monitor fallback rate vs WhatsApp

## Uptime

- Target 99.5%
- Alert: error rate >5% (CloudWatch)
- USSD gateway failover via AT

## Incident response

1. Detect (Grafana/CloudWatch)
2. Triage (#blockers Slack)
3. Channel-specific rollback (pause scheduler, SMS-only mode)
4. Post-mortem in STATE decisions log
