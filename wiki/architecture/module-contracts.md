# Module Contracts — Bounded Contexts

**Date:** 2026-07-07  
**ADR:** [ADR-003](../adr/ADR-003-modular-monolith.md)

Each module owns data, exposes APIs/events, and never reaches into another module's tables.

---

## GRAN (Phase 1 — active)

|                   |                                                                                                                                                                                         |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Package**       | `packages/gran`                                                                                                                                                                         |
| **Owns**          | courses, lessons, quizzes, quiz_questions, enrolments, lesson_logs, quiz_attempts, assignments, certificates, delivery_attempts, message_templates (learning), channel_providers (read) |
| **REST (public)** | `/courses`, `/enrolments`, `/quiz-attempts`, `/certificates/*` — see [api-spec.md](./api-spec.md)                                                                                       |
| **REST (admin)**  | `/admin/courses`, `/admin/lessons`, `/admin/quizzes`                                                                                                                                    |
| **Publishes**     | `gran.enrolment.created`, `gran.lesson.completed`, `gran.quiz.passed`, `gran.certificate.issued`                                                                                        |
| **Consumes**      | `kernel.user.registered`                                                                                                                                                                |

---

## Channels (Phase 1 — active)

|               |                                                                                     |
| ------------- | ----------------------------------------------------------------------------------- |
| **Package**   | `packages/channels`                                                                 |
| **Owns**      | Adapter code only; persists via kernel (`webhook_events`, `notification_outbox`)    |
| **REST**      | `/webhooks/*` ingress only                                                          |
| **Publishes** | `channels.message.inbound`, `channels.message.delivered`, `channels.message.failed` |
| **Consumes**  | `NotificationService.enqueue` from kernel                                           |

---

## Scheduler (Phase 1 — active)

|               |                                                      |
| ------------- | ---------------------------------------------------- |
| **Package**   | `packages/scheduler`                                 |
| **Owns**      | Cron definitions, BullMQ job handlers                |
| **Publishes** | `scheduler.lesson.dispatched`                        |
| **Consumes**  | enrolments (via gran service), `NotificationService` |

---

## SME Ops (Phase 2 — stub)

|                     |                                                        |
| ------------------- | ------------------------------------------------------ |
| **Package**         | `packages/sme-ops`                                     |
| **Owns**            | inventory, sales, suppliers, pos_transactions          |
| **REST**            | `/sme-ops/*` (TBD)                                     |
| **Publishes**       | `smeops.sale.recorded`, `smeops.inventory.low`         |
| **Consumes**        | `gran.certificate.issued`, `kernel.user.registered`    |
| **Anti-corruption** | Never reads `certificates` table — subscribes to event |

---

## Cedric Finance (Phase 2 — stub)

|                     |                                                                  |
| ------------------- | ---------------------------------------------------------------- |
| **Package**         | `packages/cedric`                                                |
| **Owns**            | loans, repayments, credit_scores, disbursements                  |
| **REST**            | `/cedric/*` (TBD)                                                |
| **Publishes**       | `cedric.loan.approved`, `cedric.repayment.received`              |
| **Consumes**        | `gran.certificate.issued`, `smeops.sale.recorded`                |
| **Anti-corruption** | Credit eligibility via event payload snapshot — no GRAN DB joins |

---

## HIREDD (Phase 2 — stub)

|              |                                          |
| ------------ | ---------------------------------------- |
| **Package**  | `packages/hiredd`                        |
| **Owns**     | jobs, applications, matches              |
| **Consumes** | `gran.certificate.issued` (skill signal) |

---

## Mama Fresh (Phase 2 — stub)

|              |                                                   |
| ------------ | ------------------------------------------------- |
| **Package**  | `packages/mama-fresh`                             |
| **Owns**     | listings, orders, market_prices                   |
| **Consumes** | `smeops.inventory.low`, `gran.certificate.issued` |

---

## Contract testing

- Phase 1: OpenAPI tests for GRAN + webhook ingress
- Phase 2: Pact or schema tests for each `*.issued` / `*.recorded` event
