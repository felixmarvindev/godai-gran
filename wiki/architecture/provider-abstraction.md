# Provider Abstraction — USSD, SMS, WhatsApp

## Principle

**Never bind business logic to a single vendor.** Africa's Talking and Meta are **Phase 1 default providers**, not architectural dependencies. All channel code goes through internal interfaces so providers can be swapped, combined, or failed over without rewriting core services.

## Architecture pattern

```
┌─────────────────────────────────────────────────────────┐
│  Business services (Auth, Enrolment, Lessons, Quiz…)   │
│  — provider-agnostic; only knows ChannelMessage types    │
└───────────────────────────┬─────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────┐
│  Notification / Channel Orchestrator                       │
│  — routing, retries, failover, delivery logs             │
└───────────────────────────┬─────────────────────────────┘
                            │
        ┌───────────────────┼───────────────────┐
        ▼                   ▼                   ▼
┌───────────────┐  ┌───────────────┐  ┌───────────────┐
│ UssdGateway   │  │ WhatsAppGateway│  │ SmsGateway    │
│ (interface)   │  │ (interface)    │  │ (interface)   │
└───────┬───────┘  └───────┬───────┘  └───────┬───────┘
        │                  │                  │
   ┌────┴────┐        ┌────┴────┐        ┌────┴────┐
   │ AT      │        │ Meta    │        │ AT      │
   │ Safaricom│       │ Twilio  │        │ Twilio  │
   │ (future)│        │ 360dialog│       │ Africas │
   └─────────┘        └─────────┘        └─────────┘
```

## Interface contracts (implementation)

### `UssdGateway`

| Method                             | Purpose                                         |
| ---------------------------------- | ----------------------------------------------- |
| `parseInbound(rawWebhook)`         | Normalize provider payload → `UssdSessionEvent` |
| `formatResponse(session, screen)`  | Return provider-specific CON/END body           |
| `validateSignature(headers, body)` | Webhook authenticity                            |

**Normalized event:** `{ sessionId, msisdn, text, networkCode, providerId }`

### `WhatsAppGateway`

| Method                                        | Purpose            |
| --------------------------------------------- | ------------------ |
| `parseInbound(rawWebhook)`                    | → `InboundMessage` |
| `sendTemplate(msisdn, templateId, variables)` | Outbound template  |
| `sendInteractive(msisdn, listMessage)`        | Quiz options       |
| `sendDocument(msisdn, url, caption)`          | Certificate PDF    |
| `verifyWebhook(mode, token, challenge)`       | GET challenge      |

### `SmsGateway`

| Method                         | Purpose                 |
| ------------------------------ | ----------------------- |
| `send(msisdn, body, senderId)` | Single SMS              |
| `sendBulk(messages[])`         | Batch (admin broadcast) |
| `getDeliveryStatus(messageId)` | Optional DLR            |

## Provider configuration (database)

```sql
-- channel_providers (config table)
provider_id       -- e.g. 'africas_talking_ussd', 'meta_whatsapp_primary'
channel_type      -- ussd | whatsapp | sms
vendor            -- africas_talking | meta | twilio | safaricom | ...
priority          -- 1 = primary, 2 = failover
region            -- KE | * (default)
config_encrypted  -- API keys, short codes (Secrets Manager refs)
is_active         -- boolean
webhook_path      -- /webhooks/ussd/africas-talking (per-provider ingress)
```

**Runtime:** Orchestrator selects active provider by `channel_type` + `region` + `priority`. Failover on error or health check failure.

## Webhook ingress

**Do not use a single opaque webhook per channel.** Use provider-specific ingress that normalizes immediately:

| Path                                  | Provider                 |
| ------------------------------------- | ------------------------ |
| `POST /webhooks/ussd/africas-talking` | Africa's Talking         |
| `POST /webhooks/ussd/safaricom`       | Direct operator (future) |
| `POST /webhooks/whatsapp/meta`        | Meta Cloud API           |
| `POST /webhooks/whatsapp/twilio`      | Twilio WhatsApp (future) |
| `POST /webhooks/sms/africas-talking`  | SMS DLR / inbound        |

All paths delegate to the same **USSD state machine** / **message router** after normalization.

## Phase 1 vs future

| Channel  | Phase 1 implement        | Interface ready for                 |
| -------- | ------------------------ | ----------------------------------- |
| USSD     | Africa's Talking adapter | Safaricom direct, other aggregators |
| WhatsApp | Meta Cloud API adapter   | Twilio, 360dialog, Gupshup          |
| SMS      | Africa's Talking adapter | Twilio, Vonage, Telkom              |

## Sprint 0 implication

- S0-16: Build AT adapter behind `UssdGateway` — not raw AT calls in handlers
- S0-20: Build Meta adapter behind `WhatsAppGateway`
- S0-24: Build AT SMS behind `SmsGateway`
- Add `channel_providers` migration alongside core schema

## Anti-patterns (forbidden)

- ❌ `if (africasTalking)` scattered in lesson/quiz services
- ❌ Lesson text hardcoded in code or static JSON files at runtime
- ❌ Meta template names hardcoded without DB mapping table
- ❌ Single webhook handler with provider-specific branches >50 lines — extract adapters

## Related

- [channel-adapters.md](./channel-adapters.md) — channel behaviour
- [scalability-and-expansion.md](./scalability-and-expansion.md) — queues and scaling
- [content-delivery.md](./content-delivery.md) — dynamic lesson payloads
