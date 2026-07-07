# STATE — Handoff Ledger

> Agents: update this file at the end of every session.

## Current Status

- **Phase:** Pre-development (ADR-003–007 accepted; Sprint 0 ready to start)
- **Active sprint:** Sprint 0 (not started — scaffolding specs complete)
- **Last updated:** 2026-07-07
- **Last agent:** wiki folder consolidation

## Completed

- [x] `project/` folder scaffolded
- [x] Source docs converted to Markdown
- [x] 50 lessons, 10 quizzes, 10 assignments extracted
- [x] Sprint 0 tasks (S0-01–S0-52) populated
- [x] 12 WhatsApp template stubs created
- [x] Phase 2 module stubs (SME Ops, HIREDD, Cedric, Mama Fresh)
- [x] Agent templates and verification specs authored
- [x] Red-team gap analysis (`verification/gap-analysis-2026-07-04.md`)
- [x] Gap remediation — ADR-001/002, progression-engine, field-agent-playbook, revenue/competitive docs
- [x] Certification criteria unified across PRD, AS-09, BRAIN, certification-rules
- [x] Stakeholder decisions OQ-01, OQ-13–OQ-18, OQ-20 recorded
- [x] Engineering audit (`verification/engineering-audit-2026-07-04.md`) — 42 findings across 10 lenses
- [x] Draft ADRs ADR-003–007 (modular monolith, stack, channels, queue, multi-vertical)
- [x] `wiki/architecture/engineering-standards.md` authored
- [x] ADR-003–007 **accepted** (2026-07-07)
- [x] Post-audit specs: threat-model, capacity-plan, data-governance, platform-kernel, module-contracts, ussd-session-state-machine, cicd, infrastructure, observability
- [x] OpenAPI stub `wiki/api/godai-v1.yaml`
- [x] Sprint 0 tasks remediated (S0-53–S0-58 added; spec ref guide + key acceptance criteria)
- [x] database-schema.md extended (23 tables)
- [x] Wiki consolidation — all specs/ADRs/sprints/OpenAPI under `wiki/`

## In Progress

- Sprint 0 — continue S0-08+ infrastructure, S0-39 full Prisma schema

## Blockers

- **GA-003** Lesson content still stub-length; 4 MCQ/week missing — content workstream; Sprint 3 gate (OQ-07, OQ-08)

## Next Actions (ordered)

1. Verify local dev: `cd project && npm run dev` → `/health` ✅
2. Execute S0-39 full Prisma schema (23 tables)
3. Content lead: 50 lessons (160–300 words) + 40 MCQ — before Sprint 3
4. Legal: DPIA + S0-46 (data-governance.md)

## Decisions Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-07-04 | Use **SME Ops** as canonical ops module; Farm Ops = agri vertical | Platform serves kinyozi, salons, retail — not agri-only |
| 2026-07-04 | Monorepo in `gran/project/` (`apps/` + `packages/` + `wiki/`) | Single workspace — code under apps/packages, specs under wiki/ |
| 2026-06-28 | Agro-Shop positioned as POS; embedded finance at supplier | Stakeholder input (Izaq Kamau) |
| 2026-07-04 | Provider-agnostic channel adapters (USSD/WA/SMS) | No vendor lock-in; AT/Meta = Phase 1 defaults |
| 2026-07-04 | All lesson content from DB/CMS at runtime | `wiki/content/` is seed only; scalable content ops |
| 2026-07-04 | Modular monolith + async queue for delivery | Horizontal scale; 50k learners target |
| 2026-07-04 | Red-team gap analysis completed | 73 findings in `verification/gap-analysis-2026-07-04.md` |
| 2026-07-04 | **Cert criteria (OQ-13):** 7/10 weeks @ 80%, ≥7 assignments, all quizzes, ≥40 confirmations | ADR-001; unified PRD/AS-09 |
| 2026-07-04 | **Channel (OQ-18):** WhatsApp-primary opt-in; SMS fallback; USSD reg/quiz/pull | Resolves north star vs persona conflict |
| 2026-07-04 | **Assignments (OQ-16):** Honor DONE for pilot | R-11 fraud risk accepted |
| 2026-07-04 | **Revenue (OQ-20):** Grant-funded pilot; commercial TBD post-pilot | revenue-model.md |
| 2026-07-04 | **Identity (OQ-14/15):** One MSISDN owner; agent vouch recovery | ADR-002 |
| 2026-07-04 | **USSD label (OQ-01):** Run Business | Multi-SME menu |
| 2026-07-04 | **Cert verify API (OQ-17):** Phase 1 public endpoint | api-spec.md |
| 2026-07-04 | **Voice/IVR (OQ-19):** Phase 2 defer | Pilot scope |
| 2026-07-04 | Engineering audit complete — 42 findings, Top 10 pre-Sprint-0 gates | `verification/engineering-audit-2026-07-04.md` |
| 2026-07-07 | **ADR-003–007 accepted** | Modular monolith, Node/Prisma stack, ChannelGateway, BullMQ→SQS, multi-vertical |
| 2026-07-07 | Agent core at project root | BRAIN, AGENTS, STATE outside `wiki/`; specs stay in `wiki/` |
| 2026-07-04 | **Queue (ADR-006):** BullMQ pilot → SQS at 50k+ | OQ-11 closed |
| 2026-07-04 | **Boundaries (ADR-003):** modular monolith monorepo | Extraction path documented |
| 2026-07-04 | **Channels (ADR-005):** unified ChannelGateway + outbox/DLQ | Idempotency spec |
| 2026-07-04 | **Multi-vertical (ADR-007):** verticals + business_profiles tables | Config-driven extensibility |
