# WhatsApp Test Scenarios

| ID    | Scenario                                    | Expected                    | Priority |
| ----- | ------------------------------------------- | --------------------------- | -------- |
| WA-01 | gran_registration_welcome_v1 after register | Variables substituted       | P1       |
| WA-02 | gran_enrolment_confirmation_v1              | Course details correct      | P1       |
| WA-03 | gran_lesson_delivery_v1 Mon 8AM             | Body ≤1024 chars after vars | P1       |
| WA-04 | Quick reply "Got it" / reply 1              | read_confirmed_at           | P1       |
| WA-05 | gran_lesson_reminder_v1 day 3               | Only if no confirm          | P1       |
| WA-06 | gran_assignment_delivery_v1 Friday          | Task text correct           | P1       |
| WA-07 | Reply DONE                                  | Assignment submitted        | P1       |
| WA-08 | gran_quiz_unlock_v1                         | After lesson 5              | P1       |
| WA-09 | Interactive quiz 5 questions                | Score calculated            | P1       |
| WA-10 | gran_quiz_result_pass_v1                    | Correct score shown         | P1       |
| WA-11 | gran_quiz_result_fail_v1                    | Retakes remaining           | P1       |
| WA-12 | gran_weekly_progress_v1 Friday 6PM          | Accurate stats              | P2       |
| WA-13 | gran_certificate_delivery_v1 + PDF          | Document attached           | P1       |
| WA-14 | gran_reengagement_v1 14-day idle            | Sent once                   | P2       |
| WA-15 | HELP keyword                                | Support message             | P2       |
| WA-16 | STOP keyword                                | Lessons paused              | P2       |
| WA-17 | Webhook verification GET                    | hub.challenge returns       | P1       |
| WA-18 | Template rejection handling                 | Resubmit <24h               | P2       |

## Meta approval

All 12 templates must be APPROVED before Sprint 4 lesson push testing in production.
