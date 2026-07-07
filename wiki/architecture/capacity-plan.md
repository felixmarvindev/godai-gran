# Capacity Plan — Godai / GRAN

**Date:** 2026-07-07  
**Tiers:** Pilot (50) → Growth (50k) → Scale (1M+)

---

## Load assumptions

| Metric                              | Pilot (50)  | Growth (50k) | Scale (1M)     |
| ----------------------------------- | ----------- | ------------ | -------------- |
| Active learners                     | 50          | 50,000       | 1,000,000      |
| Daily lesson push (08:00 EAT burst) | 50 msgs     | 50,000 msgs  | 1,000,000 msgs |
| USSD concurrent sessions (peak)     | 5           | 500          | 10,000         |
| Quiz deadline spike (Sun 18:00)     | 25 attempts | 25,000       | 500,000        |
| Admin CMS users                     | 3           | 20           | 50             |
| API RPS (avg / peak)                | 2 / 10      | 200 / 2,000  | 5,000 / 50,000 |

**Channel mix (lesson delivery):** 70% WhatsApp, 25% SMS, 5% USSD pull (OQ-18).

---

## SLOs

| Surface                | Target                         | Measurement                                 |
| ---------------------- | ------------------------------ | ------------------------------------------- |
| USSD response          | **p95 < 2s** (hard)            | Gateway round-trip incl. Redis session read |
| REST API (non-webhook) | p95 < 500ms                    | ALB → ECS                                   |
| WhatsApp delivery      | p95 < 30s from queue dequeue   | Provider callback                           |
| SMS delivery           | p95 < 60s                      | AT delivery report                          |
| Lesson push completion | 95% within 60 min of scheduled | Scheduler metric                            |
| Platform uptime        | 99.5% monthly                  | Synthetic + ALB health                      |
| Webhook processing     | 99.9% success after retry      | DLQ depth < 10                              |

> **OQ-24:** Confirm 2s USSD with Safaricom AT SLA before production shortcode.

---

## Architecture by tier

### Pilot (50 users)

| Component         | Sizing                             |
| ----------------- | ---------------------------------- |
| ECS API           | 1 task, 0.5 vCPU, 1 GB             |
| ECS workers       | 1 task (notifications + scheduler) |
| RDS Postgres      | db.t4g.micro, single-AZ            |
| ElastiCache Redis | cache.t4g.micro                    |
| BullMQ            | Same Redis instance                |
| S3                | Standard                           |

**Est. monthly infra:** ~$80–150 USD (excl. messaging).

### Growth (50k users)

| Component      | Sizing                                 |
| -------------- | -------------------------------------- |
| ECS API        | 2–4 tasks, autoscale on CPU >60%       |
| ECS workers    | 4 tasks, separate bulk queue           |
| RDS            | db.r6g.large, Multi-AZ, 1 read replica |
| Redis          | cache.r6g.large, Multi-AZ              |
| BullMQ limiter | 10 SMS/sec                             |
| CloudFront     | Admin static assets                    |

**Migration trigger:** BullMQ queue lag p95 > 30s sustained → plan SQS migration.

### Scale (1M users)

| Component      | Sizing                                                            |
| -------------- | ----------------------------------------------------------------- |
| ECS API        | 10–20 tasks behind ALB                                            |
| Worker fleet   | 20+ tasks; **SQS** per [ADR-006](../adr/ADR-006-message-queue.md) |
| RDS            | Partitioning / read replicas (3+); consider cohort sharding       |
| Redis cluster  | Session + cache; jobs on SQS not Redis                            |
| Lesson fan-out | Stagger 1M sends over 60 min windows by cohort hash               |
| CDN            | Cert verify + static on CloudFront                                |

**No rewrite required** if modular monolith boundaries held (ADR-003).

---

## Messaging cost control

| Strategy                    | Savings                           |
| --------------------------- | --------------------------------- |
| WA-first for opted-in users | ~80% vs SMS-only                  |
| Stagger bulk sends          | Avoid provider throttle retries   |
| USSD pull for lesson body   | Zero push cost for engaged users  |
| Template batching           | Single WA template per lesson day |

See `wiki/commercial/messaging-cost-model.md` (to be authored).

---

## Burst handling

1. **Lesson scheduler** enqueues jobs to `notifications:bulk` — never synchronous HTTP from cron
2. **Workers** rate-limited per provider config
3. **USSD** stays on dedicated API tasks; workers on separate ECS service so bulk SMS does not starve USSD
4. **Quiz spike:** pre-warm connection pools; index `quiz_attempts(user_id, quiz_id)`

---

## Capacity test plan (before each tier)

| Tier  | Test                                                                             |
| ----- | -------------------------------------------------------------------------------- |
| Pilot | 50 concurrent WA sends in sandbox                                                |
| 50k   | Load test 5k msgs/min to queue; USSD 100 concurrent sessions (AT sandbox limits) |
| 1M    | Tabletop + queue soak test; RDS explain on hot queries                           |

Tools: k6 for API; custom script for queue enqueue; AT sandbox for USSD.
