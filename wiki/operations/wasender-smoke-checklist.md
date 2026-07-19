# Wasender WhatsApp — manual smoke checklist

Use after linking a Wasender session (QR) and setting env:

```bash
WHATSAPP_PROVIDER=wasender
WASENDER_API_KEY=<session api key>
WASENDER_WEBHOOK_SECRET=<webhook secret>
```

Webhook URL (tunnel or staging): `POST /v1/webhooks/whatsapp/wasender`

## Steps

1. [ ] Session shows **connected** in Wasender dashboard.
2. [ ] API starts without WhatsApp skip logs when key is set (`WhatsApp skipped (no sender configured)` must not appear on flush).
3. [ ] Enrol a test user (or use existing) whose MSISDN matches the phone linked / receiving.
4. [ ] Trigger lesson dispatch (admin dispatch or scheduler) → outbox row `channel=whatsapp` → status `sent`.
5. [ ] Phone receives free-form lesson text (preview body).
6. [ ] Reply `1` on WhatsApp → webhook 200 → `lesson_logs.readConfirmedAt` set for that lesson log.
7. [ ] Keyword reply text received on phone (confirm-read acknowledgement).
8. [ ] Re-send same webhook payload → 200, no duplicate keyword side effects (idempotent `webhook_events`).

## Failures to check

- Disconnected session → outbox DLQ with Wasender error
- Missing `WASENDER_WEBHOOK_SECRET` → `POST .../wasender` returns 503
- Wrong signature → 403 `invalid_request`
