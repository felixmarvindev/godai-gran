# WhatsApp Templates

**Category:** UTILITY (not MARKETING)  
**Naming:** `gran_[function]_v1` (lowercase, underscores)  
**Variables:** `{{1}}`, `{{2}}`, … sequentially

## Template index

| #   | Name                           | Trigger              | File                                           |
| --- | ------------------------------ | -------------------- | ---------------------------------------------- |
| 01  | gran_registration_welcome_v1   | Post-registration    | [templates/whatsapp/…](../templates/whatsapp/) |
| 02  | gran_enrolment_confirmation_v1 | Course enrolment     | gran_enrolment_confirmation_v1.md              |
| 03  | gran_lesson_delivery_v1        | Daily Mon–Fri 8AM    | gran_lesson_delivery_v1.md                     |
| 04  | gran_lesson_reminder_v1        | 3-day no confirm     | gran_lesson_reminder_v1.md                     |
| 05  | gran_assignment_delivery_v1    | Friday assignment    | gran_assignment_delivery_v1.md                 |
| 06  | gran_quiz_unlock_v1            | After 5th lesson     | gran_quiz_unlock_v1.md                         |
| 07  | gran_quiz_reminder_v1          | 3-day no quiz        | gran_quiz_reminder_v1.md                       |
| 08  | gran_quiz_result_pass_v1       | Quiz ≥80%            | gran_quiz_result_pass_v1.md                    |
| 09  | gran_quiz_result_fail_v1       | Quiz <80%            | gran_quiz_result_fail_v1.md                    |
| 10  | gran_weekly_progress_v1        | Friday 6PM           | gran_weekly_progress_v1.md                     |
| 11  | gran_certificate_delivery_v1   | Certification earned | gran_certificate_delivery_v1.md                |
| 12  | gran_reengagement_v1           | 14-day inactive      | gran_reengagement_v1.md                        |

**Share / submit to Meta:** use the pack README → [`wiki/templates/whatsapp/README.md`](../templates/whatsapp/README.md) (copy body + sample values into WhatsApp Manager).

## Submission checklist (per template)

- [ ] Name lowercase with underscores
- [ ] Category UTILITY
- [ ] Language en
- [ ] Sample values for all variables
- [ ] No promotional language
- [ ] Footer: STOP / HELP where applicable

## Inbound keywords

| Keyword        | Action                     |
| -------------- | -------------------------- |
| 1 / READ / YES | Confirm lesson read        |
| QUIZ           | Start week quiz            |
| DONE           | Submit assignment          |
| PROGRESS       | Progress summary           |
| HELP           | Support + USSD code        |
| STOP / PAUSE   | Pause lessons              |
| RESUME / START | Resume lessons             |
| CERT           | Certificate link or status |

## Notification schedule

| Trigger         | Time                   |
| --------------- | ---------------------- |
| Daily lesson    | Mon–Fri 8:00 AM        |
| Lesson reminder | +3 days if no confirm  |
| Assignment      | Friday 8:00 AM         |
| Quiz unlock     | +30 min after lesson 5 |
| Quiz reminder   | +3 days                |
| Weekly progress | Friday 6:00 PM         |
| Certificate     | On eligibility         |
| Re-engagement   | 14 days inactive       |

## Meta Cloud API session rules

| Rule                       | Implication                                                                                        |
| -------------------------- | -------------------------------------------------------------------------------------------------- |
| **24-hour session window** | After user replies, free-form messages allowed for 24h; outside window only **approved templates** |
| **Template-only outbound** | Lesson push, reminders, cert delivery use UTILITY templates — not ad-hoc text                      |
| **Opt-in**                 | User opts in at USSD screen 8; log in `users.whatsapp_opted_in` + `consent_logs`                   |
| **Re-engagement**          | Users inactive 14+ days → `gran_reengagement_v1` template (not free-form nudge)                    |

Plan template submissions in Sprint 0 (Day 5) — approval lead time 3–14 days (R-01).
