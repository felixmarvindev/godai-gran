# Engineering Audit — 2026-07-04

**Scope:** `gran/project/` pre-build readiness for Godai / GRAN  
**Auditor role:** Principal architect / staff engineer  
**Design target:** 50-user pilot → 1M+ users without rewrite  
**Method:** BRAIN → STATE → `wiki/architecture/` → ecosystem → phases → verification

---

## Executive summary

Documentation is **strong for a 50-user GRAN pilot** (flows, schema, Sprint 0 backlog, gap remediation ADRs). It is **not yet implementation-ready** for a scalable multi-SME platform: stack and queue remain undecided, module boundaries lack formal contracts, channel layer lacks idempotency/DLQ/SLO specs, and Sprint 0 tasks are not agent-executable without human clarification.

**Verdict:** **Do not start application code** until Top 10 blockers below are resolved and ADR-003–007 are accepted.

---

## Findings table

| ID     | Lens          | Severity | Evidence                                                                                                                                                                                           | Proposed fix                                                                                 | Effort |
| ------ | ------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------ |
| EA-001 | Modularity    | Blocker  | `wiki/architecture/scalability-and-expansion.md` describes modular monolith but no ADR; `STATE.md` line 67–68 informal only                                                                        | Accept ADR-003 (modular monolith + package layout + extraction path)                         | S      |
| EA-002 | Modularity    | Blocker  | Phase 2 modules (`wiki/ecosystem/phase2-modules/*.md`) have no owned-data tables, API contracts, or event catalog                                                                                  | Add `wiki/architecture/module-contracts.md` per module: tables owned, REST/events, consumers | M      |
| EA-003 | Modularity    | High     | `wiki/ecosystem/module-integration-map.md` shows Cedric ← GRAN cert events but no event schema or versioning                                                                                       | Define `domain-events.md` with JSON schemas + `event_version` field                          | M      |
| EA-004 | Modularity    | Medium   | GRAN does not reference Cedric internals directly (good); anti-corruption only implied                                                                                                             | Document rule in `engineering-standards.md`: modules talk via events/API only                | S      |
| EA-005 | Modularity    | High     | Shared kernel (identity, consent, notifications, channel gateway) split across `database-schema.md`, `provider-abstraction.md`, `data-model-shared-identity.md` — no single "platform kernel" spec | Add `wiki/architecture/platform-kernel.md` listing services, ownership, and import rules     | M      |
| EA-006 | Channels      | Blocker  | `wiki/architecture/channel-adapters.md` + `provider-abstraction.md` define per-channel interfaces but **no unified** `ChannelGateway` (send/receive/delivery/session)                              | Accept ADR-005; add interface spec with adapter registry                                     | M      |
| EA-007 | Channels      | High     | USSD resume in `wiki/ux/ussd-flows.md` (Redis, 180s) but no formal state-machine doc: timeout values, menu versioning, concurrent session handling                                                 | Add `wiki/architecture/ussd-session-state-machine.md`                                        | M      |
| EA-008 | Channels      | Blocker  | `webhook_events` table in `database-schema.md` but no idempotency key format, dedup window, out-of-order policy, retry/backoff, or DLQ spec                                                        | Extend `channel-adapters.md` or new `message-delivery.md`                                    | M      |
| EA-009 | Channels      | High     | Async queue mentioned in `scalability-and-expansion.md` and `content-delivery.md` but queue tech unresolved (OQ-11)                                                                                | Accept ADR-006 (BullMQ pilot → SQS at scale)                                                 | S      |
| EA-010 | Data          | High     | `database-schema.md` has 18 tables; `tech-stack.md` still says "12 core tables"                                                                                                                    | Align all refs to 18 tables; add schema version in STATE                                     | S      |
| EA-011 | Data          | High     | Multi-vertical: `users.user_type` + `business_profiles` stub in shared identity doc but **no `business_profiles` table** in schema                                                                 | Add Phase 2 tables or explicit "deferred" ADR-007 scope; document FK strategy                | M      |
| EA-012 | Data          | Blocker  | No PII classification (KDPA), encryption-at-rest policy, retention/deletion jobs                                                                                                                   | Add `wiki/operations/data-governance.md`                                                     | M      |
| EA-013 | Data          | High     | No tamper-evident audit log for finance/cert actions; `consent_logs` exists but not append-only cert/finance ledger                                                                                | Add `audit_events` table spec + immutability rules for Cedric path                           | M      |
| EA-014 | Data          | Medium   | Migrations: `node-pg-migrate or Prisma` undecided (OQ-06 adjacent); no seed-data spec beyond `content/` stubs                                                                                      | Lock ORM/migrator in ADR-004; add `seeds/README.md`                                          | S      |
| EA-015 | API           | Blocker  | `wiki/architecture/api-spec.md` is markdown tables only — **no OpenAPI 3.1 YAML**, no contract tests in CI                                                                                         | Generate `wiki/api/godai-v1.yaml`; add spectral CI gate                                      | L      |
| EA-016 | API           | High     | No API versioning policy, error envelope, correlation-ID header, or rate-limit spec                                                                                                                | Add sections to `api-spec.md` + standards doc                                                | M      |
| EA-017 | API           | High     | Webhook signature verification for AT/Meta mentioned in integrations but no replay-protection (timestamp + nonce) spec                                                                             | Document in `channel-adapters.md`                                                            | S      |
| EA-018 | API           | Medium   | Auth: JWT for admin documented; no service-to-service auth model for future modules                                                                                                                | Add mTLS or signed internal tokens in ADR-003 consequences                                   | S      |
| EA-019 | Scale         | Blocker  | Load model documents 50 / 50k (`wiki/product/PRD.md`) but **not 1M+** burst assumptions (lesson fan-out, quiz deadlines, USSD concurrency)                                                         | Add `wiki/architecture/capacity-plan.md` with tiers: pilot / 50k / 1M                        | M      |
| EA-020 | Scale         | High     | USSD SLO: flows say <3s in places; audit brief requires <2s hard — inconsistent                                                                                                                    | Unify SLO doc: USSD p95 <2s, WA delivery p95 <30s                                            | S      |
| EA-021 | Scale         | High     | No cost-per-message model or WA-first / SMS-fallback routing policy                                                                                                                                | Add `wiki/commercial/messaging-cost-model.md`                                                | M      |
| EA-022 | Scale         | Medium   | Horizontal scaling: Redis sessions noted; no read-replica or ECS autoscaling thresholds                                                                                                            | Add to `capacity-plan.md`                                                                    | M      |
| EA-023 | Code quality  | Blocker  | **MISSING:** `wiki/architecture/engineering-standards.md`                                                                                                                                          | Create standards doc (this audit deliverable)                                                | M      |
| EA-024 | Code quality  | Blocker  | Stack undecided: OQ-06 Express vs Spring; OQ-10 Convex vs Node/Postgres                                                                                                                            | Accept ADR-004 (Node/Express/Postgres — boring default)                                      | S      |
| EA-025 | Code quality  | High     | No repo structure convention (`packages/core`, `packages/gran`, etc.) in repo — only described in STATE                                                                                            | Add `wiki/architecture/repo-layout.md`                                                       | S      |
| EA-026 | Code quality  | High     | No lint/format config, dependency boundary rules, or coverage thresholds                                                                                                                           | Standards doc + Sprint 0 tasks S0-33/S0-27 must reference it                                 | M      |
| EA-027 | Code quality  | Medium   | `verification/test-strategy.md` exists but no E2E USSD simulator tool choice (Maestro? AT sandbox scripts?)                                                                                        | Add tool decision to test-strategy                                                           | S      |
| EA-028 | DevOps        | High     | CI/CD mentioned in tech-stack; no pipeline YAML spec, env promotion, or migration gate                                                                                                             | Add `wiki/operations/cicd.md`                                                                | M      |
| EA-029 | DevOps        | High     | No IaC (Terraform/CDK), rollback strategy, or feature-flag tool                                                                                                                                    | Add `wiki/operations/infrastructure.md` + OQ entries                                         | L      |
| EA-030 | DevOps        | Medium   | Observability: Grafana + CloudWatch named; no metric catalog (delivery rate, session drop, quiz completion)                                                                                        | Add `wiki/operations/observability.md`                                                       | M      |
| EA-031 | DevOps        | Medium   | Sandbox strategy partial in `channel-ops-playbook.md`; no Meta template staging workflow                                                                                                           | Extend channel-ops playbook                                                                  | S      |
| EA-032 | Security      | Blocker  | **MISSING:** threat model document                                                                                                                                                                 | Add `wiki/security/threat-model.md`                                                          | M      |
| EA-033 | Security      | High     | Certificate forgery: cert generation mentioned; no signed/verifiable cert spec (QR, HMAC, public verify URL)                                                                                       | Add to `certification-rules.md` + schema                                                     | M      |
| EA-034 | Security      | High     | SIM swap / MSISDN takeover: ADR-002 covers recovery but not continuous session re-auth for sensitive actions                                                                                       | Extend ADR-002 or threat model                                                               | M      |
| EA-035 | Security      | Medium   | Quiz answer replay: no nonce or attempt-window spec                                                                                                                                                | Add to progression-engine + API                                                              | S      |
| EA-036 | Extensibility | High     | Adding "Boda Ops" requires new vertical doc + menu entries + user_type enum + course category — **4+ areas**, not config-only                                                                      | ADR-007: plugin verticals via `verticals` config table                                       | M      |
| EA-037 | Extensibility | Medium   | Swahili audio channel: no media-type abstraction in lesson schema (`content_type` enum missing)                                                                                                    | Extend `lessons` table with `content_type` + `media_url`                                     | S      |
| EA-038 | Extensibility | Low      | Course CMS: lessons table is generic; avocado content in `content/` is seed-only (correct per content-delivery.md)                                                                                 | No change; document in standards                                                             | S      |
| EA-039 | Sprint 0      | Blocker  | 10 sampled tasks lack per-task acceptance criteria (see below)                                                                                                                                     | Rewrite task cards with Given/When/Then + file outputs                                       | L      |
| EA-040 | Sprint 0      | High     | S0-39 references "12 tables" / integrations.md not `database-schema.md` (18 tables)                                                                                                                | Fix all Sprint 0 spec refs                                                                   | S      |
| EA-041 | Sprint 0      | High     | No scaffolding tasks for: monorepo init, ADR template adoption, OpenAPI stub, boundary lint                                                                                                        | Add S0-53–S0-58 to backlog                                                                   | M      |
| EA-042 | Content       | Blocker  | GA-003: lesson stubs ~30 words; blocks Sprint 3 (STATE.md)                                                                                                                                         | Content workstream before Sprint 3 — out of engineering scope but blocks MVP                 | L      |

---

## Top 10 must-fix before Sprint 0

1. **EA-024 / ADR-004** — Lock runtime stack (Node.js + Express + TypeScript + PostgreSQL + Redis).
2. **EA-001 / ADR-003** — Formalize modular monolith boundaries and repo package layout.
3. **EA-006 / ADR-005** — Unified channel abstraction + webhook idempotency/DLQ spec.
4. **EA-009 / ADR-006** — Queue technology decision (BullMQ → SQS migration path).
5. **EA-015** — OpenAPI 3.1 spec for v1 admin + webhook ingress (even if stub endpoints).
6. **EA-023** — `engineering-standards.md` adopted as binding for all contributors/agents.
7. **EA-032** — Threat model v1 (MSISDN, USSD gateway, cert integrity, admin).
8. **EA-039 / EA-040** — Remediate Sprint 0 task cards (acceptance criteria + correct spec refs).
9. **EA-012** — Data governance (KDPA PII map, retention, encryption).
10. **EA-019** — Capacity plan with 1M-user headroom assumptions (even if Phase 3 deploy).

---

## Sprint 0 executability sample (10 tasks)

| Task                           | Agent-executable? | Gaps                                                                 |
| ------------------------------ | ----------------- | -------------------------------------------------------------------- |
| S0-01 — Project kickoff        | No                | No attendee list, agenda, or outputs defined                         |
| S0-07 — AWS account setup      | Partial           | No org structure, IAM baseline, or billing alert spec                |
| S0-16 — AT USSD sandbox        | Partial           | Callback URL host unknown until S0-27; no acceptance test            |
| S0-27 — Init Node backend      | Partial           | Stack not locked (OQ-06); folder layout not in repo                  |
| S0-33 — GitHub Actions CI      | Partial           | No lint config, test runner, or branch rules documented              |
| S0-39 — DB migrations          | No                | Points to integrations.md not database-schema.md; table count wrong  |
| S0-44 — Requirements workshop  | No                | Human-only; no pre-read pack or decision log template                |
| S0-49 — WhatsApp templates     | Partial           | 12 stubs exist in templates/ but Meta naming/locale rules not linked |
| S0-15 — Redis docker-compose   | Partial           | No compose file spec or port conventions                             |
| S0-38 — Admin Next.js scaffold | Partial           | No design system, auth provider (Clerk?), or route map               |

**Tasks failing agent-executable test:** S0-01, S0-39, S0-44, plus any task with only `integrations.md` as spec ref without acceptance criteria (~30 of 52 per gap-analysis GA-061 pattern).

---

## Recommended architecture (summary)

- **Style:** Modular monolith in monorepo (`packages/platform-kernel`, `packages/gran`, `packages/channels`, `packages/scheduler`).
- **Stack:** Node 20 LTS, Express, TypeScript strict, PostgreSQL 16, Redis 7, BullMQ on Redis (pilot), S3, ECS Fargate.
- **Channels:** `ChannelGateway` interface; AT/Meta/Twilio as adapters; all outbound via queue workers.
- **Multi-vertical:** `verticals` + `business_profiles` tables; GRAN courses tagged by `vertical_id`; no agri-only columns on `users`.
- **Scale path:** Stateless API → Redis sessions → queue fan-out → read replicas at 50k → SQS + worker pool at 1M.

---

## Related deliverables (this audit)

| Artifact                    | Path                                            |
| --------------------------- | ----------------------------------------------- |
| ADR-003 Modular monolith    | `wiki/adr/ADR-003-modular-monolith.md`          |
| ADR-004 Stack               | `wiki/adr/ADR-004-runtime-stack.md`             |
| ADR-005 Channel abstraction | `wiki/adr/ADR-005-channel-abstraction.md`       |
| ADR-006 Queue               | `wiki/adr/ADR-006-message-queue.md`             |
| ADR-007 Multi-vertical      | `wiki/adr/ADR-007-multi-vertical-data-model.md` |
| Engineering standards       | `wiki/architecture/engineering-standards.md`    |
| Amendments                  | See section below                               |
| STATE handoff               | `STATE.md` updated                              |

---

## Amendments to existing files

| File                                             | Amendment                                                                    |
| ------------------------------------------------ | ---------------------------------------------------------------------------- |
| `wiki/architecture/tech-stack.md`                | Remove "or Spring Boot"; lock Node/Express; fix "12 tables" → 18; add BullMQ |
| `wiki/architecture/api-spec.md`                  | Add versioning, error envelope, correlation-ID; link to OpenAPI file         |
| `wiki/architecture/database-schema.md`           | Add `audit_events`, `business_profiles`, `verticals`; `lessons.content_type` |
| `wiki/architecture/channel-adapters.md`          | Add idempotency, DLQ, retry, unified gateway                                 |
| `wiki/architecture/scalability-and-expansion.md` | Add 1M tier; link capacity-plan                                              |
| `wiki/product/open-questions.md`                 | Close OQ-06, OQ-10, OQ-11 with ADR refs; add OQ-21–OQ-25                     |
| `wiki/sprints/sprint-0/tasks.md`                 | Fix spec refs; add acceptance criteria; add S0-53–S0-58                      |
| `verification/test-strategy.md`                  | Add contract tests, coverage gates, USSD E2E tool                            |
| `BRAIN.md`                                       | Link engineering audit + standards as pre-code gate                          |
| `content/avocado-farming/certification-rules.md` | Add verifiable cert format requirement                                       |

---

## New open questions (proposed)

| ID    | Question                                                      | Owner           |
| ----- | ------------------------------------------------------------- | --------------- |
| OQ-21 | Clerk vs custom JWT for admin CMS?                            | Eng             |
| OQ-22 | Terraform vs AWS CDK for IaC?                                 | DevOps          |
| OQ-23 | Certificate verification: public URL vs offline QR signature? | Product + Legal |
| OQ-24 | USSD hard SLO: 2s or 3s? (Safaricom guidance)                 | Integration     |
| OQ-25 | Feature flags: LaunchDarkly vs env-based for pilot?           | Eng             |

---

_Audit complete. No application code changes in this pass._
