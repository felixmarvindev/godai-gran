# WhatsApp templates — Meta submission pack

**Index:** [wiki/ux/whatsapp-templates.md](../../ux/whatsapp-templates.md)

**Files:** one markdown per template in this folder (`gran_*_v1.md`).

## How to share with Meta / WhatsApp Business

1. Open [WhatsApp Manager → Message templates](https://business.facebook.com/wa/manage/message-templates/) for your WABA.
2. Create template → **Category: UTILITY** → **Language: English**.
3. Copy **Name**, **Body**, and **Sample values** from each file below (do not invent new names).
4. Submit all 12; track approval in Sprint 0 tasks S0-22 / S0-52.

| #   | Template name                    | File                                                                     |
| --- | -------------------------------- | ------------------------------------------------------------------------ |
| 01  | `gran_registration_welcome_v1`   | [gran_registration_welcome_v1.md](./gran_registration_welcome_v1.md)     |
| 02  | `gran_enrolment_confirmation_v1` | [gran_enrolment_confirmation_v1.md](./gran_enrolment_confirmation_v1.md) |
| 03  | `gran_lesson_delivery_v1`        | [gran_lesson_delivery_v1.md](./gran_lesson_delivery_v1.md)               |
| 04  | `gran_lesson_reminder_v1`        | [gran_lesson_reminder_v1.md](./gran_lesson_reminder_v1.md)               |
| 05  | `gran_assignment_delivery_v1`    | [gran_assignment_delivery_v1.md](./gran_assignment_delivery_v1.md)       |
| 06  | `gran_quiz_unlock_v1`            | [gran_quiz_unlock_v1.md](./gran_quiz_unlock_v1.md)                       |
| 07  | `gran_quiz_reminder_v1`          | [gran_quiz_reminder_v1.md](./gran_quiz_reminder_v1.md)                   |
| 08  | `gran_quiz_result_pass_v1`       | [gran_quiz_result_pass_v1.md](./gran_quiz_result_pass_v1.md)             |
| 09  | `gran_quiz_result_fail_v1`       | [gran_quiz_result_fail_v1.md](./gran_quiz_result_fail_v1.md)             |
| 10  | `gran_weekly_progress_v1`        | [gran_weekly_progress_v1.md](./gran_weekly_progress_v1.md)               |
| 11  | `gran_certificate_delivery_v1`   | [gran_certificate_delivery_v1.md](./gran_certificate_delivery_v1.md)     |
| 12  | `gran_reengagement_v1`           | [gran_reengagement_v1.md](./gran_reengagement_v1.md)                     |

**Sprint 4 runtime:** `gran_lesson_delivery_v1` is sent by the API when `META_WHATSAPP_TOKEN` + `META_PHONE_NUMBER_ID` are set (S4-08). Until Meta approves the template, local/dev marks the outbox sent via log (same pattern as SMS without VasPro).
