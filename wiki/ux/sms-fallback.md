# SMS Fallback & Milestone Confirmations

## Phase 1 policy

**Transactional milestones** (OTP, registration, enrolment, STOP/RESUME) send **SMS via VasPro** even if WhatsApp opted-in.

**Lesson push (Sprint 4):** prefer WhatsApp when `whatsapp_opted_in`; otherwise SMS. WhatsApp send failure → SMS fallback. Live SMS still gated by `SMS_ALLOWLIST` in development/test.

**Provider:** VasPro — `packages/channels/src/sms/vaspro-adapter.ts`  
**Outbox:** `notification_outbox` then inline flush  
**Sender ID:** `GRAN` (env `VASPRO_SENDER_ID`)

### SMS allowlist (anti-spam)

| Env                      | `NODE_ENV=development` / `test`              | `NODE_ENV=production`        |
| ------------------------ | -------------------------------------------- | ---------------------------- |
| `SMS_ALLOWLIST` empty    | **No live sends** (outbox logged/suppressed) | Send to any MSISDN           |
| `SMS_ALLOWLIST=+2547…,…` | Live send **only** if recipient is listed    | Live send **only** if listed |

Put your sandbox/test handsets on `SMS_ALLOWLIST` so OTP and enrolment SMS still arrive during local/AT sandbox work. Integration tests do not need the list when `smsAdapter: null`.

## Milestone SMS matrix

| ID  | When                                              | Logical template                 | Personalization        |
| --- | ------------------------------------------------- | -------------------------------- | ---------------------- |
| S1  | OTP issued (USSD reg or `POST /v1/auth/send-otp`) | `gran_otp_v1`                    | Code only              |
| S2  | Registration complete                             | `gran_registration_welcome_v1`   | First name, user type  |
| S3  | Enrolment success (USSD or REST)                  | `gran_enrolment_confirmation_v1` | Name, course, duration |
| S4  | STOP / PAUSE keyword                              | `gran_lessons_paused_v1`         | First name             |
| S5  | RESUME / START keyword                            | `gran_lessons_resumed_v1`        | First name             |

**No SMS** for: HELP, DONE stub, confirm-read (`1`), mid-USSD screen navigation.

## Lesson push routing (S4-04)

```
IF user.whatsapp_opted_in:
  TRY WhatsApp template gran_lesson_delivery_v1 (outbox → Meta send in S4-08)
  ON failure → SMS (idempotency …:sms-fallback)
ELSE:
  SMS gran_lesson_delivery_v1 body
```

Orchestrator: `apps/api/src/notifications/lesson-push.ts` (`pushLessonToUser`).

## Content rules

- Keep SMS bodies short (prefer ≤320 chars)
- Include USSD hint where useful: `Dial *384#`
- OTP: never log code in production

## Cost note

Estimate 10,000 SMS/month in quotation reference — monitor in channel ops playbook.
