# Domain Events Catalog

**Date:** 2026-07-07  
**Transport (Phase 1):** In-process event bus + optional BullMQ for async handlers  
**Transport (Phase 2+):** Same schemas on SQS/SNS

---

## Envelope (all events)

```json
{
  "eventId": "uuid",
  "eventType": "gran.certificate.issued",
  "eventVersion": 1,
  "occurredAt": "2026-07-07T07:00:00.000Z",
  "correlationId": "uuid",
  "producer": "gran",
  "payload": {}
}
```

---

## Kernel events

### kernel.user.registered (v1)

```json
{
  "userId": "uuid",
  "msisdn": "+254712345678",
  "userType": "smallholder",
  "registrationChannel": "ussd"
}
```

### kernel.user.msisdn_changed (v1)

```json
{
  "userId": "uuid",
  "oldMsisdn": "+254712345678",
  "newMsisdn": "+254798765432",
  "changedBy": "admin-uuid",
  "reason": "sim_swap"
}
```

---

## GRAN events

### gran.enrolment.created (v1)

```json
{
  "enrolmentId": "uuid",
  "userId": "uuid",
  "courseId": "uuid",
  "courseTitle": "Commercial Avocado Farming"
}
```

### gran.lesson.completed (v1)

```json
{
  "userId": "uuid",
  "lessonId": "uuid",
  "weekNumber": 3,
  "channel": "whatsapp"
}
```

### gran.quiz.passed (v1)

```json
{
  "userId": "uuid",
  "quizId": "uuid",
  "weekNumber": 3,
  "score": 4,
  "maxScore": 5
}
```

### gran.certificate.issued (v1)

```json
{
  "certificateId": "uuid",
  "userId": "uuid",
  "courseId": "uuid",
  "certificateCode": "GRAN-AVO-2026-XXXX",
  "issuedAt": "2026-07-07T07:00:00.000Z"
}
```

**Consumers (Phase 2):** Cedric (credit signal), HIREDD (skills), SME Ops (badges).

### gran.certificate.verified (v1) — S9-09

```json
{
  "certificateCode": "GRAN-AVO-2026-XXXX",
  "source": "qr",
  "found": true,
  "certificateId": "uuid",
  "userId": "uuid",
  "courseId": "uuid",
  "signatureValid": true
}
```

`source`: `api` | `page` | `qr`. Written on every public verify hit (including 404). Admin dashboard: `GET /admin/certificate-verifications`.

---

## Channel events

### channels.message.delivered (v1)

```json
{
  "outboxId": "uuid",
  "msisdn": "+254712345678",
  "channel": "whatsapp",
  "providerMessageId": "wamid.xxx"
}
```

---

## Versioning policy

- Additive changes: same `eventVersion`, new optional fields
- Breaking changes: increment `eventVersion`; consumers handle both for 90 days

---

## Schema location (implementation repo)

`packages/platform-kernel/src/events/schemas/*.json` — validated with Zod at publish time.
