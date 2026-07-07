# ADR-005: Unified Channel Abstraction Layer

**Date:** 2026-07-04  
**Status:** accepted

## Context

`provider-abstraction.md` and `channel-adapters.md` define per-channel gateways (`UssdGateway`, `WhatsAppGateway`, `SmsGateway`) but lack a single channel-agnostic interface, idempotency contract, and delivery lifecycle (EA-006, EA-008). All user-facing modules (GRAN, future SME Ops) must send/receive without knowing AT vs Meta internals.

## Decision

Introduce a **`ChannelGateway`** facade in `packages/channels` used by all domain modules.

### Core interface (conceptual)

```typescript
interface ChannelGateway {
  send(request: OutboundMessage): Promise<SendResult>;
  parseInbound(raw: WebhookPayload, channel: Channel): InboundMessage;
}

interface OutboundMessage {
  idempotencyKey: string; // UUID v4, client-generated
  msisdn: string;
  channel: "ussd" | "whatsapp" | "sms";
  body: string;
  templateId?: string; // WA only
  templateParams?: Record<string, string>;
  priority: "transactional" | "bulk";
  correlationId: string;
}

interface SendResult {
  providerMessageId: string;
  status: "queued" | "sent" | "failed";
}
```

### Adapter registry

| Channel  | Phase 1 adapter  | Interface                                                 |
| -------- | ---------------- | --------------------------------------------------------- |
| USSD     | Africa's Talking | `UssdAdapter` implements session push (response XML/JSON) |
| WhatsApp | Meta Cloud API   | `WhatsAppAdapter`                                         |
| SMS      | AT SMS API       | `SmsAdapter`                                              |

Adapters are selected via config (`CHANNEL_USSD_PROVIDER=at`). No domain code imports AT SDKs.

### Inbound webhooks

1. All webhooks hit `/webhooks/{channel}/{provider}`
2. Verify signature (HMAC for AT, Meta app secret)
3. Extract `provider_event_id` → insert `webhook_events` with **unique constraint** (dedup)
4. Reject replays: reject if `timestamp` > 5 min skew or event already processed
5. Emit `InboundMessage` to domain handler via in-process bus or queue

### Outbound delivery

1. Domain writes to `notification_outbox` table (transactional outbox pattern)
2. Worker polls outbox → `ChannelGateway.send()`
3. Retry: exponential backoff 1s, 2s, 4s, 8s, 16s (max 5 attempts)
4. After max retries → **DLQ** table `notification_dlq` + alert

### USSD session state

- Redis key: `ussd:session:{sessionId}` TTL 180s (extend on each screen)
- State blob: `{ flow, screen, version, context, updatedAt }`
- Menu version in state; breaking menu changes bump version and reset stale sessions
- Resume: on dial, load state if TTL valid; else restart flow

### Idempotency

- Outbound: `idempotencyKey` unique per `(msisdn, idempotencyKey)` in `notification_outbox`
- Inbound: `provider_event_id` unique in `webhook_events`

## Consequences

**Positive:**

- GRAN scheduler sends lessons without channel knowledge
- Provider swap = adapter change only
- Dedup and DLQ prevent duplicate SMS charges and lost messages

**Negative:**

- Transactional outbox adds implementation complexity vs fire-and-forget
- USSD is request/response — "send" is really "respond to active session"; adapter must handle both modes

## Alternatives considered

- **Direct adapter calls from GRAN** — rejected; coupling and untestable
- **Single synchronous HTTP to providers** — rejected; blocks API thread; no retry
- **Event sourcing for all messages** — overkill for pilot; outbox sufficient
