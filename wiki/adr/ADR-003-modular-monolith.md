# ADR-003: Modular Monolith Architecture

**Date:** 2026-07-04  
**Status:** accepted

## Context

Godai must ship a 50-user GRAN pilot quickly with a 2-person team, then grow to SME Ops, Cedric, HIREDD, and Mama Fresh without a rewrite. Microservices would multiply operational cost; an unstructured monolith would couple modules and block extraction. `scalability-and-expansion.md` describes a modular monolith informally but no binding ADR exists (EA-001).

## Decision

Adopt a **modular monolith** in a **monorepo** with enforced package boundaries and a documented extraction path.

### Package layout (`gran/project/`)

```
project/
  apps/api/              # HTTP entrypoint
  apps/admin-web/        # Next.js CMS (S0-28)
  packages/platform-kernel/
  packages/channels/
  packages/gran/
  packages/scheduler/
  docs/                  # specifications
```

### Boundary rules

1. **No cross-module imports** — `gran` must not import from `cedric` (Phase 2); modules communicate via:
   - **Synchronous:** versioned REST internal APIs (`/internal/v1/...`) or in-process service interfaces within monolith
   - **Asynchronous:** domain events on the message bus (e.g. `gran.certificate.issued`)
2. **Shared kernel owns:** `users`, `msisdn_*`, `consent_logs`, `notification_outbox`, `webhook_events`, `audit_events`
3. **GRAN owns:** `courses`, `lessons`, `enrolments`, `quiz_*`, `assignments`, `certificates`
4. **Phase 2 modules** add packages (`sme-ops`, `cedric`, etc.) — never tables inside `gran` package
5. **Anti-corruption:** Cedric consumes `CertificateIssued` events; never queries GRAN tables directly

### Extraction path (when to split)

| Trigger                                           | Action                                             |
| ------------------------------------------------- | -------------------------------------------------- |
| >50k DAU or team >5 engineers on one module       | Extract hottest module to separate deployable      |
| Independent scaling need (e.g. Cedric batch jobs) | Move module + its tables to separate service       |
| Different compliance zone (finance)               | Cedric → isolated service with event-only coupling |

Until then: single ECS service, single PostgreSQL, Redis, queue workers as separate processes.

## Consequences

**Positive:**

- Fast pilot delivery; one deploy, one DB, simple debugging
- Clear boundaries for agents and humans via package lint rules
- Extraction path documented before coupling accumulates

**Negative:**

- Requires discipline (dependency-cruiser or Nx boundary rules) — violations are easy without CI
- Shared DB means schema coordination across modules

## Alternatives considered

- **Microservices from day one** — rejected; 2-person team cannot operate 5+ services for 50 users
- **Flat monolith (no packages)** — rejected; GRAN/Cedric coupling inevitable
- **Convex-only backend** — rejected in ADR-004; multi-channel + custom USSD state needs full control
