# Development Roadmap

8 sprints (16 weeks) + Sprint 0. Soft launch: 50 pilot users.

## Overview

| Sprint       | Weeks | Focus                            | Key deliverables                                           |
| ------------ | ----- | -------------------------------- | ---------------------------------------------------------- |
| **Sprint 0** | 1–2   | Setup & discovery                | AWS, repo, AT, Meta, DB schema, CI/CD, templates submitted |
| **Sprint 1** | 3–4   | Core backend + auth              | User service, OTP, JWT, MSISDN identity                    |
| **Sprint 2** | 5–6   | USSD engine                      | State machine, registration flow end-to-end                |
| **Sprint 3** | 7–8   | Enrolment + content + WA inbound | 50 lessons in CMS, enrolment USSD, keyword parser          |
| **Sprint 4** | 9–10  | Lesson delivery                  | Scheduler Mon–Fri 8AM, WA push, SMS fallback               |
| **Sprint 5** | 11–12 | Quiz + progress                  | USSD + WA quiz, mastery gate, My Progress                  |
| **Sprint 6** | 13–14 | Certification + admin            | PDF cert, assignments, admin CRUD                          |
| **Sprint 7** | 15–16 | QA, UAT, pilot                   | E2E tests, 50 users, production deploy                     |

## Next-evolution track (Sprints 8–10)

Scoped 2026-07-19 from the innovation analysis; production/UAT/soft-launch tasks deferred from Sprint 7 resume in Sprint 10.

| Sprint        | Weeks | Focus                           | Key deliverables                                                                                                                 |
| ------------- | ----- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Sprint 8**  | 17–18 | Foundations & trust             | Admin RBAC, National ID encryption, consent ledger, WA two-way, event spine, admin cockpit core, AI content studio v1            |
| **Sprint 9**  | 19–20 | Intelligence & credential       | Risk engine + FR-08 re-engagement, remediation loop, unit-economics dashboard (EA-021), signed QR cert + verifier, GA-003 closed |
| **Sprint 10** | 21–22 | Pilot superpowers + prod resume | Photo/voice assignment proof, field-agent console, Tutor beta, resumed S7-07–S7-13 (Gate 4 UAT + 50-user soft launch)            |

## Decision gates

| Gate   | After    | Criteria                                                   |
| ------ | -------- | ---------------------------------------------------------- |
| Gate 1 | Sprint 1 | Registration + OTP for 10 users                            |
| Gate 2 | Sprint 4 | Lesson push <60s of schedule                               |
| Gate 3 | Sprint 5 | Quiz scoring + mastery gate correct                        |
| Gate 4 | UAT      | ≥95% scenarios pass; no P1/P2 bugs                         |
| Gate 5 | Sprint 9 | Risk/remediation/credential suite green (`test:evolution`) |

## Phase 2 gate

Phase 1 production stable + pilot metrics reviewed → SME Ops design sprint.

## Team (recommended)

Backend (FT), Integration (FT), Frontend admin (50%), QA (50%), DevOps (25%), PM (FT), Content (50%).
