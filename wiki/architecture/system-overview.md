# System Architecture Overview

Cloud-native, **API-first**, **provider-agnostic**, **content-driven** architecture. Channels are pluggable adapters; business logic never depends on a single vendor or static content files.

## Architectural principles

1. **Provider abstraction** — USSD, WhatsApp, SMS via gateway interfaces; swap vendors without rewriting core logic ([provider-abstraction.md](./provider-abstraction.md))
2. **Backend-driven content** — Lessons, quizzes, courses from PostgreSQL + CMS at runtime ([content-delivery.md](./content-delivery.md))
3. **Scalable by design** — Stateless API, async queues, horizontal scaling ([scalability-and-expansion.md](./scalability-and-expansion.md))
4. **Modular expansion** — GRAN today; SME Ops, Cedric, HIREDD as bounded packages tomorrow

## Layers

| Layer                | Components                                                 | Technology                 |
| -------------------- | ---------------------------------------------------------- | -------------------------- |
| Admin CMS            | Course/lesson/quiz authoring, publish workflow             | Next.js + TailwindCSS      |
| API gateway          | REST API, JWT, rate limiter                                | Node.js / Kong             |
| Business services    | Auth, Enrolment, Lesson, Quiz, Certificate                 | Node.js (modular packages) |
| Channel orchestrator | Routing, retries, failover, delivery logs                  | Node.js + queue            |
| Provider adapters    | `UssdGateway`, `WhatsAppGateway`, `SmsGateway`             | Per-vendor implementations |
| Scheduler / workers  | Lesson push, reminders, cert jobs                          | BullMQ / SQS               |
| Data                 | PostgreSQL (content + users), Redis (sessions + queue), S3 | PG + Redis + S3            |

## Channel flow (runtime)

```
CMS publish → DB (lessons) → Scheduler → Queue → Orchestrator → Provider adapter → User
                                    ↑
User inbound (USSD/WA) → Webhook ingress → Normalizer → State machine / router → DB
```

## USSD

- Per-provider webhooks: `/webhooks/ussd/{vendor}`
- Normalized → shared state machine (Redis + PostgreSQL)
- Lesson screens rendered from `lessons.ussd_screens` in DB

## WhatsApp / SMS

- Per-provider webhooks and outbound adapters
- Template variables filled from DB at send time
- SMS failover via orchestrator provider priority

## Identity

- **MSISDN** = primary key for channel sessions
- JWT for admin API
- National ID stored encrypted

## Monorepo (implementation)

```
/apps/api
  /packages/core
  /packages/gran
  /packages/channels      — provider adapters + orchestrator
  /packages/scheduler
/apps/admin               — CMS
/packages/shared
```

**Note:** Application code lives in `project/apps/` and `project/packages/` alongside specs in `project/docs/`.
