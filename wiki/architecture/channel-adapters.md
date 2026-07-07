# Channel Adapters

Channels are **behaviour contracts**. **Providers** are **vendor implementations** behind gateway interfaces. See [provider-abstraction.md](./provider-abstraction.md) and [ADR-005](../adr/ADR-005-channel-abstraction.md).

**Unified interface:** `ChannelGateway` — all outbound/inbound flows through [platform-kernel](./platform-kernel.md) outbox + webhook dedup.

## USSD

| Aspect         | Detail                                                                                            |
| -------------- | ------------------------------------------------------------------------------------------------- |
| Ingress        | `POST /webhooks/ussd/{vendor}` — normalized to `UssdSessionEvent`                                 |
| Response       | `CON` / `END` — formatted per provider by adapter                                                 |
| Session store  | Redis (sessionId + MSISDN) — see [ussd-session-state-machine.md](./ussd-session-state-machine.md) |
| Content source | `lessons.ussd_screens` from **database** at runtime                                               |
| Limits         | 182 chars/screen, 7 menu items, 180s timeout                                                      |

**Phase 1 provider:** Africa's Talking  
**Future:** Safaricom direct, other aggregators

**Uses:** Registration, enrolment, main menu, lesson pull, quizzes, progress, certificates.

## WhatsApp

| Aspect         | Detail                                                     |
| -------------- | ---------------------------------------------------------- |
| Ingress        | `POST /webhooks/whatsapp/{vendor}`                         |
| Outbound       | Template + interactive + document via `WhatsAppGateway`    |
| Content source | `lessons.body_text`, `message_templates` from **database** |
| Templates      | Logical name → provider external ID mapping table          |

**Phase 1 provider:** Meta Cloud API  
**Future:** Twilio, 360dialog, Gupshup

**Uses:** Lesson push, assignments, quiz (secondary), progress, certificate, reminders.

## SMS

| Aspect         | Detail                                                     |
| -------------- | ---------------------------------------------------------- |
| Outbound       | `SmsGateway.send()` via orchestrator                       |
| Failover       | Secondary provider if primary fails                        |
| Content source | Condensed `body_text` from DB or SMS-specific template row |

**Phase 1 provider:** Africa's Talking  
**Future:** Twilio, Vonage, regional MNO APIs

**Uses:** OTP, lesson fallback, reminders.

## Orchestrator routing

```
1. Resolve user channel preference (whatsapp_opted_in)
2. Load active providers for channel + region (priority order)
3. Build payload from DB content
4. Send via primary adapter; failover to secondary on failure
5. Log delivery_attempts { provider_id, status, latency }
```

## Channel selection (push)

```
IF user.whatsapp_opted_in:
  TRY WhatsApp (primary provider → failover)
  ON failure → SMS (primary → failover)
ELSE:
  SMS
```

USSD pull is always available regardless of push channel.

## Not tied to single providers

Business services call **orchestrator** and **gateways** only — never `africastalking.send()` or `meta.sendTemplate()` directly in lesson/quiz/auth code.

## Idempotency, retry & DLQ

| Concern        | Implementation                                                                  |
| -------------- | ------------------------------------------------------------------------------- |
| Inbound dedup  | `webhook_events.idempotency_key` UNIQUE; reject replay if timestamp >5 min skew |
| Outbound dedup | `notification_outbox.idempotency_key` UNIQUE per msisdn                         |
| Retry          | Exponential backoff 1s→16s, max 5 attempts (BullMQ)                             |
| DLQ            | `notification_dlq` after max attempts; alert if depth >10                       |
| Signature      | AT HMAC + Meta app secret on all webhooks                                       |

See [ADR-005](../adr/ADR-005-channel-abstraction.md) and [threat-model.md](../security/threat-model.md).
