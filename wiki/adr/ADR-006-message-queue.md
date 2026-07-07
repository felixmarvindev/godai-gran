# ADR-006: Message Queue for Async Delivery

**Date:** 2026-07-04  
**Status:** accepted

## Context

Lesson fan-out to N users, WhatsApp template sends, and SMS fallback must not block USSD responses (<2s). OQ-11 (BullMQ vs SQS) is unresolved. Pilot is 50 users; design target is 1M+ with burst sends at quiz deadlines and daily lesson drops (EA-009, EA-019).

## Decision

**Phase 1 (pilot → 50k):** **BullMQ** on existing Redis 7 cluster.

**Phase 2 scale (50k → 1M):** Migrate worker queues to **AWS SQS** (+ optional SNS fan-out) without changing domain job payloads.

### Queue topology (Phase 1)

| Queue                | Purpose                         | Concurrency              |
| -------------------- | ------------------------------- | ------------------------ |
| `notifications:high` | USSD-related, OTP, quiz results | 10 workers               |
| `notifications:bulk` | Daily lesson push, reminders    | 5 workers (rate-limited) |
| `webhooks:ingress`   | Async webhook processing        | 20 workers               |
| `scheduler:lessons`  | Cron-triggered lesson selection | 2 workers                |

### Job payload standard

```json
{
  "jobType": "send_notification",
  "idempotencyKey": "uuid",
  "correlationId": "uuid",
  "payload": { "msisdn": "+254...", "templateId": "lesson_daily", "params": {} },
  "attempt": 1,
  "maxAttempts": 5
}
```

### Rate limiting (SMS cost control)

- WA-first: if user `whatsapp_opt_in` and WA delivery succeeded in last 24h, skip SMS for lesson body
- SMS bulk: max 10 msg/sec per provider (configurable); BullMQ limiter
- Batch lesson send: stagger over 30-min window for cohorts >100

### Migration path to SQS

1. Abstract `JobQueue` interface in `platform-kernel`
2. BullMQ implementation for pilot
3. SQS implementation swaps via env `QUEUE_BACKEND=sqs`
4. Domain code never imports BullMQ directly

## Consequences

**Positive:**

- Reuse Redis already required for USSD sessions
- BullMQ dashboard for pilot debugging
- Clear scale trigger for SQS migration

**Negative:**

- Redis becomes single point of failure for jobs + sessions — use ElastiCache Multi-AZ in prod
- Dual implementation maintenance during migration window

## Alternatives considered

- **SQS from day one** — rejected; added AWS complexity for 50-user pilot
- **PostgreSQL LISTEN/NOTIFY** — rejected; poor retry/DLQ semantics
- **Kafka** — rejected; exotic for 2-person team
- **Synchronous sends** — rejected; fails USSD SLO and burst handling
