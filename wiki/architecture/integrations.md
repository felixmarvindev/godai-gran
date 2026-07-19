# Integrations

Integrations are **pluggable providers** configured in `channel_providers`, not hardcoded dependencies.

## USSD providers

| Vendor               | Phase       | Sprint 0    | Adapter package                        |
| -------------------- | ----------- | ----------- | -------------------------------------- |
| **Africa's Talking** | 1 (default) | S0-15–S0-18 | `channels/ussd/africas-talking`        |
| Safaricom direct     | 2+          | —           | `channels/ussd/safaricom`              |
| Other aggregators    | 2+          | —           | New adapter implementing `UssdGateway` |

Webhook: `/webhooks/ussd/africas-talking` (not generic `/api/ussd/session` without vendor scope).

## WhatsApp providers

| Vendor              | Phase       | Sprint 0    | Adapter package              |
| ------------------- | ----------- | ----------- | ---------------------------- |
| **WasenderAPI**     | 1 (default) | —           | `channels/whatsapp/wasender` |
| Meta Cloud API      | 1 (alt)     | S0-19–S0-23 | `channels/whatsapp/meta`     |
| Twilio WhatsApp     | 2+          | —           | `channels/whatsapp/twilio`   |
| 360dialog / Gupshup | 2+          | —           | New adapter                  |

**Phase 1 default:** WasenderAPI session-linked WhatsApp (`WHATSAPP_PROVIDER=wasender`). Free-form text for lessons and keyword replies. Webhook: `/v1/webhooks/whatsapp/wasender`.

**Meta switch:** set `WHATSAPP_PROVIDER=meta` + Meta env vars. Webhook: `/v1/webhooks/whatsapp/meta`. Templates in `message_templates` with `provider` + `external_name`.

Both implement `WhatsAppSender` in `@godai/channels`; outbox flush selects one active provider via env (not multi-provider fan-out).

## SMS providers

| Vendor           | Phase       | Sprint 0 | Adapter package                |
| ---------------- | ----------- | -------- | ------------------------------ |
| **VasPro**       | 1 (default) | S3 SMS   | `channels/sms/vaspro`          |
| Africa's Talking | 1 (alt)     | S0-24    | `channels/sms/africas-talking` |
| Twilio / Vonage  | 2+          | —        | New adapter                    |

**Phase 1 default for this deploy:** VasPro transactional SMS (`POST /v3/BulkSMS/api/create`). Sender ID `GRAN` (or account shortCode).

Milestone SMS (not every USSD keypress) — see [sms-fallback.md](../ux/sms-fallback.md).

## AWS (infrastructure — not swappable at app level)

| Service              | Use                              |
| -------------------- | -------------------------------- |
| RDS PostgreSQL       | Content, users, providers config |
| ElastiCache Redis    | USSD sessions, job queue         |
| S3                   | Certificates, assets             |
| ECS + ALB            | Stateless API                    |
| SQS (scale path)     | Lesson delivery workers          |
| Secrets Manager      | Provider API keys                |
| CloudWatch + Grafana | Per-provider metrics             |

## M-Pesa / Airtel Money (Phase 2)

Use same **payment provider abstraction** pattern as channels when implementing Cedric.

## Kenya location data

KNBS lists → seed once → served from DB (`locations` table), not static files at runtime.

## Domain

- `api.godai.africa` (production)
- `staging-api.godai.africa` (staging)

## Environment config

```env
# Default providers (overridable per region in DB)
DEFAULT_USSD_PROVIDER=africas_talking
DEFAULT_WHATSAPP_PROVIDER=meta
DEFAULT_SMS_PROVIDER=vaspro
```

Secrets per provider in AWS Secrets Manager — referenced by `channel_providers.config_encrypted`.
