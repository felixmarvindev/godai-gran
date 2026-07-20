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

## WasenderAPI WhatsApp (Phase 1 default)

| Task                    | Owner       | Notes                                                      |
| ----------------------- | ----------- | ---------------------------------------------------------- |
| Create Wasender account | Integration | [wasenderapi.com](https://wasenderapi.com)                 |
| Link WhatsApp session   | Integration | Dashboard → create session → scan QR on phone              |
| Session API key         | DevOps      | Copy into `WASENDER_API_KEY` (Bearer)                      |
| Webhook secret          | DevOps      | `WASENDER_WEBHOOK_SECRET` for signature verify             |
| Webhook URL             | DevOps      | Tunnel/prod → `POST /v1/webhooks/whatsapp/wasender`        |
| Env                     | DevOps      | `WHATSAPP_PROVIDER=wasender` (default when key set)        |
| Smoke                   | QA          | Lesson dispatch → phone message → reply `1` → confirm-read |

Session must stay linked; re-scan QR if Wasender marks the session disconnected.

Manual smoke: [wasender-smoke-checklist.md](./wasender-smoke-checklist.md).

## Meta WhatsApp (alt / production cutover)

| Task                  | Owner       | Notes                                    |
| --------------------- | ----------- | ---------------------------------------- |
| Business verification | PM          | Dedicated SIM                            |
| Template submission   | Integration | Day 5 — all 12                           |
| Approval tracking     | Integration | Daily Days 6–10                          |
| Rejection resubmit    | Integration | Within 24h                               |
| Escalation            | PM          | If >14 days delayed                      |
| Switch                | DevOps      | `WHATSAPP_PROVIDER=meta` + Meta env vars |

**Full production cutover checklist (S7-07):** [production-channel-cutover.md](./production-channel-cutover.md).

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
