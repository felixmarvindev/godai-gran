# Scalability and Expansion

## Design goals

Build a **formidable, scalable, expandable** platform — not a single-course prototype tied to one vendor or one static content bundle.

| Goal                     | How                                                                           |
| ------------------------ | ----------------------------------------------------------------------------- |
| Horizontal scale         | Stateless API; session state in Redis; workers scale independently            |
| Provider independence    | Gateway interfaces — see [provider-abstraction.md](./provider-abstraction.md) |
| Dynamic content          | DB-driven CMS — see [content-delivery.md](./content-delivery.md)              |
| Module expansion         | GRAN → SME Ops → Cedric → HIREDD without monolith rewrite                     |
| Multi-SME / multi-region | Config-driven verticals and regional providers                                |

## Service boundaries (modular monolith → microservices)

Phase 1: **modular monolith** with clear package boundaries. Extract to services when load demands.

```
packages/
  core/           — auth, users, shared types
  gran/           — courses, lessons, quizzes, certificates
  channels/       — ussd-engine, notification-orchestrator, provider adapters
  scheduler/      — lesson jobs, reminder jobs
  admin/          — CMS API handlers
  sme-ops/        — Phase 2 (stub package now)
```

Each package exposes internal interfaces only. Cross-package calls through defined ports — enables future service extraction.

## Async processing (scale path)

**Do not send 50,000 WhatsApp messages synchronously in a cron tick.**

```
Scheduler (trigger)
    → enqueue LessonDeliveryJob { userId, lessonId }
        → Worker pool (N consumers)
            → load lesson from DB
            → orchestrator.send(channel, provider)
            → log delivery
```

| Queue option                | Phase                    |
| --------------------------- | ------------------------ |
| Redis Bull/BullMQ           | Phase 1 MVP              |
| AWS SQS + Lambda workers    | Scale path               |
| EventBridge scheduled rules | Lesson schedule triggers |

## Stateless API scaling

| Component               | Scaling                                                        |
| ----------------------- | -------------------------------------------------------------- |
| API servers (ECS tasks) | Auto-scale on CPU / request count                              |
| Redis                   | Session cache; consider Redis Cluster at high USSD concurrency |
| PostgreSQL              | Read replicas for reporting; connection pooling (PgBouncer)    |
| Workers                 | Scale independently from API                                   |

Target from PRD: 5,000 concurrent USSD sessions; 50,000 enrolled learners Phase 1.

## Expansion dimensions

### 1. New courses (content)

Admin CMS only — no deploy. Scheduler picks up published courses.

### 2. New channels

Implement new `XxxGateway` adapter; register in `channel_providers`. Business logic unchanged.

### 3. New SME modules

Add package + Godai menu entry + progressive profiling fields. Shared `users` table and MSISDN identity.

### 4. New regions / MNOs

Add `channel_providers` row per region; webhook ingress per vendor.

### 5. New languages (future)

`lessons.body_text` keyed by `locale`; template variants per language in `message_templates`.

## Configuration over code

| Configurable without deploy   | Stored in                             |
| ----------------------------- | ------------------------------------- |
| Active USSD/SMS/WA provider   | `channel_providers`                   |
| Lesson schedule time (8 AM)   | `system_config` or env                |
| Quiz pass threshold           | `courses.pass_mark_pct`               |
| WhatsApp template mapping     | `message_templates`                   |
| Feature flags (module on/off) | `feature_flags` table or LaunchDarkly |

## Observability (scale requirement)

| Metric                | Alert                         |
| --------------------- | ----------------------------- |
| API p95 latency       | >3s USSD path                 |
| Queue depth           | Lesson jobs backing up        |
| Provider error rate   | Per-provider failover trigger |
| Delivery success rate | WA/SMS per provider           |
| DB connection pool    | Exhaustion                    |

## Phase 1 implementation checklist for agents

When building Sprint 1+, verify:

- [ ] Provider adapters behind interfaces (not inline SDK calls in handlers)
- [ ] Lesson scheduler reads DB, not files
- [ ] Outbound messages go through orchestrator with delivery logs
- [ ] Admin CRUD can publish new lesson without API restart
- [ ] Webhook paths are per-provider with normalizers
- [ ] Queue introduced before pilot scale (Sprint 4+)

## Related

- [system-overview.md](./system-overview.md)
- [module-integration-map.md](../ecosystem/module-integration-map.md)
