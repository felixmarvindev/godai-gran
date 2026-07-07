# ADR-004: Runtime Technology Stack

**Date:** 2026-07-04  
**Status:** accepted

## Context

OQ-06 (Express vs Spring Boot) and OQ-10 (Convex vs Node/Postgres) block Sprint 0 scaffolding. The team is small, agents must extend the codebase, and channels (USSD session machines, webhooks, queues) need mature Node ecosystem libraries. `tech-stack.md` lists both Java and Node without a decision.

## Decision

**Phase 1 implementation stack:**

| Layer            | Choice                 | Version                       |
| ---------------- | ---------------------- | ----------------------------- |
| Runtime          | Node.js LTS            | 20.x                          |
| Language         | TypeScript             | strict mode                   |
| HTTP API         | Express                | 4.x                           |
| Validation       | Zod                    | request/response              |
| ORM / migrations | Prisma                 | migrations + type-safe client |
| Database         | PostgreSQL             | 16                            |
| Cache / sessions | Redis                  | 7                             |
| Object storage   | AWS S3                 | certs, media                  |
| Admin UI         | Next.js 14+ App Router | TypeScript + Tailwind         |
| Mobile (Phase 2) | React Native           | deferred                      |
| Hosting          | AWS ECS Fargate        | Docker                        |
| CI/CD            | GitHub Actions         | lint, test, deploy            |

**Reject for Phase 1:**

- **Spring Boot** — higher ceremony, slower agent iteration, team skew unknown
- **Convex** — excellent for greenfield reactive apps but USSD gateway webhooks, BullMQ workers, and multi-module monolith fit poorly; would fight channel adapter model
- **Serverless-only (Lambda)** — USSD <2s cold-start risk; long-polling workers awkward

### Repo

- **Monorepo root:** `gran/project/` — `apps/`, `packages/`, `prisma/`, and `docs/` together

## Consequences

**Positive:**

- Single language (TS) across API, workers, admin, future RN
- Prisma + Zod = end-to-end types from DB to API
- Large hiring pool; extensive AT/Meta SDK examples in Node

**Negative:**

- CPU-heavy batch jobs (future) may need Go sidecar or separate worker runtime
- Prisma migrations less flexible than raw SQL for complex partitioning at 1M scale — revisit at 50k

## Alternatives considered

- **Spring Boot + Postgres** — viable at scale; rejected for pilot velocity
- **Convex + Next.js** — rejected; channel + queue architecture mismatch (EA-024)
- **Python FastAPI** — rejected; splits stack from Next.js admin team skills
