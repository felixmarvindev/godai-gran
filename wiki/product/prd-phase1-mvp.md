# PRD — Phase 1 MVP (GRAN Learning)

## Functional requirements

### FR-01: User Registration

- Collect: Full Name, National ID (7–8 digits), County, Sub-county, Ward, User Type, OTP
- Complete in 9–10 USSD screens (<90 seconds)
- Duplicate phone/ID detection
- Returning users recognised by MSISDN

### FR-02: Course Enrolment

- Browse learning categories; select course
- One active enrolment per learner (MVP)
- WhatsApp enrolment confirmation

### FR-03: Lesson Delivery — WhatsApp Push

- 1 lesson/day Mon–Fri at 8:00 AM EAT (configurable)
- Format: header + body (160–300 words) + footer CTA ("Reply 1")
- 3-day reminder if no confirmation
- Weekly assignment Friday

### FR-04: Lesson Access via USSD

- My Learning → Current Lesson
- Max 5 screens, pagination
- Previous lesson (last completed only)

### FR-05: Weekly Quizzes

- 5 MCQ per week; unlocked after 5 lessons
- USSD primary; WhatsApp secondary (interactive list)
- Pass: 80% (4/5); max 1 retake per week

### FR-06: Progress Tracking

- USSD "My Progress": week, lessons, quizzes, assignments, %
- WhatsApp weekly summary (Friday 6 PM)

### FR-07: Certification

- Criteria (all required): 10 weeks complete; all 10 quizzes attempted; ≥7/10 weeks passed at 80% (4/5); ≥7/10 assignments (reply DONE); ≥40 lesson confirmations (reply 1)
- "70%" in copy = 7/10 weeks passed, not average score — see [certification-rules.md](../../content/avocado-farming/certification-rules.md)
- PDF via WhatsApp; USSD "My Certificates"; public verify via `GET /certificates/verify/:code`

### FR-08: Notifications

- Lesson reminders, quiz nudges, re-engagement (14-day inactive)

### FR-09: Admin CMS

- Course/lesson/quiz CRUD, user management, reports, notification scheduling
- **Publish workflow** — draft → published; no deploy required for content changes
- **Provider config** — manage channel providers and template mappings in admin

### FR-10: Provider & delivery infrastructure

- Pluggable USSD, WhatsApp, SMS adapters with failover
- Lesson delivery via async job queue loading content from DB
- Per-provider webhook ingress with normalized events

## Non-functional requirements

| Requirement              | Specification                                             |
| ------------------------ | --------------------------------------------------------- |
| USSD session timeout     | 180 seconds                                               |
| USSD response time       | <3 seconds per screen                                     |
| Screen character limit   | 182 chars (Safaricom)                                     |
| Menu items               | Max 7 per screen                                          |
| Uptime                   | 99.5%                                                     |
| Scalability              | 5,000 concurrent USSD; 50,000 enrolled                    |
| **Provider abstraction** | USSD/WA/SMS via gateway interfaces; configurable failover |
| **Dynamic content**      | All lessons/quizzes from DB; CMS publish without deploy   |
| **Async delivery**       | Lesson push via job queue (not synchronous cron)          |
| Security                 | JWT; encrypted National ID; secrets in Secrets Manager    |
| Compliance               | Kenya Data Protection Act 2019                            |

See [provider-abstraction.md](../architecture/provider-abstraction.md), [content-delivery.md](../architecture/content-delivery.md), [scalability-and-expansion.md](../architecture/scalability-and-expansion.md).

## Channel priority

1. **WhatsApp** — lessons, assignments, certificates, summaries (opt-in users)
2. **USSD** — registration, enrolment, navigation, quizzes, lesson pull
3. **SMS** — fallback when WhatsApp unavailable or user opted out

### Channel matrix (Phase 1)

| Flow                                      | Primary           | Fallback                             |
| ----------------------------------------- | ----------------- | ------------------------------------ |
| Registration, quiz, lesson pull, progress | USSD              | —                                    |
| Daily lesson push                         | WhatsApp (opt-in) | SMS                                  |
| Assignments, certificate PDF              | WhatsApp          | SMS (link/instruction to dial *384#) |
| OTP                                       | SMS               | —                                    |

See [sms-fallback.md](../ux/sms-fallback.md). Decision: OQ-18 resolved 2026-07-04 — WhatsApp-primary for opt-in; SMS fallback.
