# USSD Flows

Short code: `*384#`

## Entry routing

| Condition | Route |
|-----------|-------|
| New MSISDN | Registration flow |
| Registered, no enrolment | Enrolment flow |
| Active enrolment | Main learning menu |

## Registration (screens 1–10)

1. Welcome & consent (Terms & Data Policy)
2. Full name (free text)
3. National ID (7–8 digits)
4. County (paginated list)
5. Sub-county (filtered)
6. Ward (filtered)
7. User type (5 options)
8. WhatsApp opt-in (Yes → WhatsApp / No → SMS)
9. OTP verification (4 digits)
10. Success — dial again to enrol

**OTP note:** OTP is sent to the same MSISDN as the USSD session. On shared household phones, use [field-agent-assisted registration](../operations/field-agent-playbook.md) (`registration_channel = field_agent`).

**Session resume:** If the 180s USSD session times out mid-flow, state is stored in Redis. User re-dials `*384#` and continues from the last incomplete screen (TC-12).

## Enrolment

1. Learning categories (Horticulture, Dairy, Business Skills, Crop Production, My Profile)
2. Courses in category (Commercial Avocado Farming — 10 wks | Free)
3. Course detail + Enrol Now
4. Enrolment confirmed END screen

## Main learning menu (active learner)

```
GRAN — Avocado Farming
Week 3 | Lesson 13 of 50
1. Read Today's Lesson
2. Take This Week's Quiz
3. My Progress
4. Assignments
5. My Certificates
0. Exit
```

## Lesson pull

- Header + paginated body (max 5 screens, ~100 chars each)
- Continue / Restart / Menu

## Quiz flow

- Intro: 5 questions, pass 4/5, attempts remaining
- Per-question feedback
- END: Pass (week unlocked) or Fail (retake prompt)

## My progress

Shows: course, week, lessons done, quizzes passed, assignments, avg score.

## Godai top-level menu (ecosystem — Phase 2)

See [godai-menu-architecture.md](../ecosystem/godai-menu-architecture.md).
