# Progression Engine — GRAN Phase 1

Implementation rules for week gates, lesson delivery, quiz retakes, and certification eligibility. Replaces legacy "dev doc §12" reference.

See also: [learning-science.md](./learning-science.md), [certification-rules.md](../../content/avocado-farming/certification-rules.md), [ADR-001](../adr/ADR-001-certification-criteria.md).

## Scheduler

| Rule             | Value                                 |
| ---------------- | ------------------------------------- |
| Delivery days    | Monday–Friday only                    |
| Delivery time    | 8:00 AM EAT (configurable per course) |
| Lessons per week | 5 (one per weekday)                   |
| Weekend          | No lesson delivery in MVP             |

Flow: cron/queue worker → query active `enrolments` → load published `lessons` for `current_lesson` → orchestrator sends via WhatsApp or SMS.

## Lesson confirmation

- User replies **`1`** on WhatsApp (or confirms via USSD lesson pull flow)
- System sets `lesson_logs.read_confirmed_at`
- If no confirmation within 3 days → send reminder template
- Count toward certification: ≥40 confirmations required

## Weekly quiz gate (mastery)

| Rule          | Value                                                                             |
| ------------- | --------------------------------------------------------------------------------- |
| Unlock        | After 5 lessons in week N delivered                                               |
| Questions     | 5 MCQ per week                                                                    |
| Pass mark     | 80% (4/5 correct)                                                                 |
| Retakes       | Max 1 retake per week (2 attempts total)                                          |
| On pass       | Unlock week N+1; send `gran_quiz_result_pass_v1`                                  |
| On fail twice | Week N+1 **blocked**; notify learner with recap lessons (S9-05); TC-09 admin list |
| Remediation   | Re-confirm recap lessons → one supervised retest; pass unblocks; admin can unlock |

## Assignments

- Delivered Friday with day-5 lesson via WhatsApp
- Submission: user replies **`DONE`**
- Phase 1: honor system — no grader, photo, or voice proof (see ADR-001)
- Certification requires ≥7 of 10 submitted

## Certification eligibility job

Run when enrolment reaches week 10 complete or on admin trigger:

```
eligible =
  lessons_delivered == 50
  AND quiz_attempts.count == 10
  AND quiz_weeks_passed_at_80pct >= 7
  AND assignments_submitted >= 7
  AND lesson_confirmations >= 40

IF eligible:
  generate PDF → S3 → certificates row
  send gran_certificate_delivery_v1
ELSE:
  send remedial message (no certificate)
```

**Note:** `quiz_weeks_passed_at_80pct` = count of weeks where best attempt scored ≥4/5. This is what "70%" means in product copy.

## Enrolment state

| Field            | Purpose                                 |
| ---------------- | --------------------------------------- |
| `current_week`   | Highest week unlocked (1–10)            |
| `current_lesson` | Next lesson number to deliver (1–50)    |
| `status`         | active \| paused \| completed \| failed |

## Pause / re-engagement

- User sends **STOP** or **PAUSE** on WhatsApp → `users.status = paused`; scheduler skips
- 14 days inactive → `gran_reengagement_v1` template
- Pilot dropout SOP: see [field-agent-playbook.md](../operations/field-agent-playbook.md)

## USSD session resume

If USSD session times out (180s) mid-flow:

- State persisted in Redis keyed by `sessionId` + MSISDN
- User re-dials `*384#` → resume at last incomplete screen
- See [ussd-flows.md](./ussd-flows.md)
