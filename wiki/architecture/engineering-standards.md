# Engineering Standards — Godai / GRAN

> Binding conventions for the implementation repo and all contributors (human + agent).  
> Pre-code gate: read with [engineering-audit-2026-07-04.md](../../verification/engineering-audit-2026-07-04.md).

---

## 1. Architecture & module boundaries

### Style

Modular monolith per [ADR-003](../adr/ADR-003-modular-monolith.md). Packages:

| Package           | Owns                                    | May import                                            |
| ----------------- | --------------------------------------- | ----------------------------------------------------- |
| `platform-kernel` | users, identity, consent, audit, outbox | —                                                     |
| `channels`        | adapters, webhooks, session store       | `platform-kernel`                                     |
| `gran`            | courses, learning, certs                | `platform-kernel`, `channels` (interface only)        |
| `scheduler`       | cron, workers                           | `platform-kernel`, `channels`, `gran` (service layer) |
| `admin-api`       | CMS REST                                | `gran`, `platform-kernel`                             |

**Forbidden:** `gran` → `cedric` (Phase 2), direct provider SDK imports outside `channels`, cross-package DB table access (use service layer).

### Domain events

- Name: `{module}.{entity}.{past_tense}` e.g. `gran.certificate.issued`
- Payload: JSON Schema in `wiki/architecture/domain-events/` (or `architecture/domain-events/` within wiki)
- Version field required: `eventVersion: 1`

---

## 2. Repository layout

```
gran/project/                 # monorepo root
├── BRAIN.md, AGENTS.md, STATE.md
├── apps/
│   ├── api/                  # Express HTTP entrypoint
│   └── admin-web/            # Next.js CMS (Sprint 0 — S0-28)
├── packages/
│   ├── platform-kernel/
│   ├── channels/
│   ├── gran/
│   └── scheduler/
├── prisma/
├── wiki/                     # specs, ADRs, sprints, OpenAPI (this tree)
│   ├── adr/
│   ├── api/
│   ├── architecture/
│   └── …
├── docker-compose.yml
├── .github/workflows/
└── tsconfig.base.json
```

---

## 3. Language & type safety

- **TypeScript** `strict: true` in all packages
- **No `any`** — use `unknown` + narrowing or Zod
- **Zod** for all API inputs/outputs and env vars
- **Prisma** for DB access; raw SQL only in migrations with comment justification
- **ESM** modules; Node 20 LTS

---

## 4. Code style

| Tool         | Config                                                                          |
| ------------ | ------------------------------------------------------------------------------- |
| ESLint       | `@typescript-eslint` + `@convex-dev/eslint-plugin` patterns adapted for Express |
| Prettier     | default; 100 char print width                                                   |
| Import order | node builtins → external → `@godai/*` → relative                                |

### Naming

| Kind       | Convention        | Example                      |
| ---------- | ----------------- | ---------------------------- |
| Files      | kebab-case        | `lesson-delivery.service.ts` |
| Classes    | PascalCase        | `LessonDeliveryService`      |
| Functions  | camelCase         | `sendDailyLesson`            |
| DB tables  | snake_case plural | `quiz_attempts`              |
| API routes | kebab-case plural | `/api/v1/quiz-attempts`      |
| Env vars   | SCREAMING_SNAKE   | `DATABASE_URL`               |

---

## 5. API conventions

Base URL: `https://api.godai.africa/v1`

### Versioning

- URL prefix `/v1`; breaking changes → `/v2`
- Deprecation: 90-day sunset header `Sunset: <date>`

### Request headers

| Header             | Required       | Purpose                    |
| ------------------ | -------------- | -------------------------- |
| `Authorization`    | Admin routes   | `Bearer <jwt>`             |
| `X-Correlation-Id` | Recommended    | UUID; generated if missing |
| `Idempotency-Key`  | POST mutations | UUID; 24h dedup window     |

### Error envelope

```json
{
  "error": {
    "code": "QUIZ_MAX_ATTEMPTS",
    "message": "Human-readable message",
    "correlationId": "uuid",
    "details": {}
  }
}
```

### Pagination

Cursor-based: `?cursor=<token>&limit=20` (max 100). Response:

```json
{ "data": [], "nextCursor": "...", "hasMore": true }
```

### Rate limiting

- Admin API: 100 req/min per user
- Public cert verify: 10 req/min per IP
- Webhooks: provider signature required; no rate limit on ingress (dedup instead)

### OpenAPI

- Source of truth: `wiki/api/godai-v1.yaml`
- CI: Spectral lint + breaking-change check on PR
- Handlers must match spec; contract tests required

---

## 6. Testing pyramid

| Layer           | Target                     | Tools                                     |
| --------------- | -------------------------- | ----------------------------------------- |
| Unit            | 70%+ on domain logic       | Vitest                                    |
| Integration     | All API routes + DB        | Vitest + Testcontainers (Postgres, Redis) |
| Contract        | OpenAPI compliance         | Dredd or schemathesis                     |
| Channel adapter | Mocked providers           | Vitest mocks of AT/Meta payloads          |
| E2E USSD        | Critical flows TC-01–TC-15 | AT sandbox + Maestro or scripted curl     |
| E2E WhatsApp    | Template send/receive      | Meta test number                          |

### Coverage gates (CI)

- Statements: **≥70%** on `packages/gran` and `packages/platform-kernel`
- New code: no decrease in covered lines on PR

### Test data

- Factories in `packages/*/test/factories/`
- No production MSISDNs in tests; use `+254700000xxx` range

---

## 7. Git branching & commits

| Branch                    | Purpose          |
| ------------------------- | ---------------- |
| `main`                    | Production-ready |
| `develop`                 | Integration      |
| `feature/<ticket>-<slug>` | Feature work     |
| `fix/<ticket>-<slug>`     | Bug fixes        |

- **Conventional commits:** `feat:`, `fix:`, `docs:`, `chore:`, `test:`
- PR requires: 1 review, CI green, linked task ID (S0-xx)
- No direct push to `main`

---

## 8. Definition of Done (per task)

A task is **done** when all apply:

- [ ] Acceptance criteria in task card met
- [ ] Unit + integration tests added/updated
- [ ] OpenAPI updated if API changed
- [ ] Prisma migration if schema changed
- [ ] Structured logs + metric for new user-facing path
- [ ] ADR or doc update if architectural decision made
- [ ] No ESLint/TypeScript errors
- [ ] Reviewed and merged to `develop`

---

## 9. Observability

### Logging

- JSON structured logs to stdout
- Required fields: `timestamp`, `level`, `correlationId`, `service`, `message`
- PII: never log full National ID, OTP, or message body in prod

### Metrics (Prometheus/CloudWatch)

| Metric                               | Type      |
| ------------------------------------ | --------- |
| `channel_send_total{channel,status}` | counter   |
| `ussd_session_duration_seconds`      | histogram |
| `webhook_dedup_total`                | counter   |
| `lesson_delivery_lag_seconds`        | gauge     |
| `quiz_completion_total`              | counter   |

### Tracing

- OpenTelemetry SDK; propagate `X-Correlation-Id` as trace ID in pilot

### Alerting

- DLQ depth > 10 → PagerDuty
- USSD p95 > 2s for 5 min → warn
- Webhook signature failures spike → security alert

---

## 10. Security baseline

- Secrets in AWS Secrets Manager; never in repo
- Webhook HMAC verification mandatory
- Admin JWT: 1h expiry, refresh via secure cookie
- KDPA: PII fields classified in data-governance doc (pending)
- Dependabot enabled; critical CVE blocks merge

See threat model: `wiki/security/threat-model.md` (to be created).

---

## 11. Database

- All schema changes via Prisma migrations — no manual prod DDL
- Migrations reviewed in PR; destructive changes require ADR
- Soft-delete preferred for user data; hard-delete via retention job only
- FK from module tables → `platform-kernel` tables only

---

## 12. Agent instructions

When implementing a Sprint 0+ task:

1. Read task card acceptance criteria
2. Read linked spec + relevant ADR
3. Implement in correct package per boundary rules
4. Add tests before marking done
5. Update `STATE.md` in `gran/project/` if docs change

Implement code only under `apps/` and `packages/` — keep `wiki/` as specifications.

---

## References

- [ADR-003 Modular monolith](../adr/ADR-003-modular-monolith.md)
- [ADR-004 Runtime stack](../adr/ADR-004-runtime-stack.md)
- [ADR-005 Channel abstraction](../adr/ADR-005-channel-abstraction.md)
- [ADR-006 Message queue](../adr/ADR-006-message-queue.md)
- [ADR-007 Multi-vertical model](../adr/ADR-007-multi-vertical-data-model.md)
- [api-spec.md](./api-spec.md)
- [database-schema.md](./database-schema.md)
- [test-strategy.md](../../verification/test-strategy.md)
