# Test Strategy

Documentation-only — implementation tests live in application repo.

## Layers

| Layer          | Scope                                                             | Tools (suggested)        |
| -------------- | ----------------------------------------------------------------- | ------------------------ |
| Unit           | Quiz scoring, week gate, cert eligibility, USSD state transitions | Jest                     |
| Integration    | AT webhook, Meta webhook, DB repos                                | Supertest + test DB      |
| E2E USSD       | Registration → enrol → lesson → quiz → cert                       | AT simulator + scripts   |
| E2E WhatsApp   | Template delivery, DONE, quiz interactive                         | Meta test number         |
| UAT            | 10 farmers field test                                             | Manual + checklist       |
| Pilot          | 50 users soft launch                                              | Metrics in pilot-runbook |
| Non-functional | 180s USSD timeout, <3s response, 99.5% uptime                     | Load + monitoring        |

## Critical paths

1. New user registration + OTP
2. Course enrolment
3. Lesson push + confirm
4. Quiz pass/fail + retake
5. Assignment DONE
6. Certificate generation

## USSD simulation

- Test all screens ≤182 chars
- Timeout mid-registration recovery
- Returning user by MSISDN

## WhatsApp simulation

- Template variable substitution
- Keyword parser: 1, DONE, QUIZ, STOP, HELP

## Regression

Run before each sprint review and production deploy.

## Coverage targets (Sprint 7)

- Unit: core business logic >80%
- E2E: all UAT scenarios in acceptance-criteria-phase1.md
