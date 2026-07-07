# BRAIN — Godai / GRAN Project Brain

> Read this file first. Then read [STATE.md](./STATE.md).

## What is Godai?

**Godai** is an SME enablement platform for Kenyan micro and small businesses, delivered on **USSD**, **WhatsApp**, and **SMS** — reachable without smartphone apps or reliable internet.

**GRAN** is the learning module: structured, evidence-based training with certification. Phase 1 pilots **Commercial Avocado Farming** (10 weeks, 50 lessons).

## Platform scope

| Scope                    | Detail                                                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| **Phase 1 (active)**     | GRAN learning MVP — registration, enrolment, lessons, quizzes, assignments, certification, admin CMS               |
| **Launch vertical**      | Agriculture (avocado pilot)                                                                                        |
| **Platform target**      | Multi-SME: agri, kinyozi, salons, retail — see [sme-verticals-strategy.md](wiki/product/sme-verticals-strategy.md) |
| **Phase 2 (stubs only)** | SME Ops, HIREDD, Cedric finance, Mama Fresh                                                                        |

## North star (Phase 1)

A subsistence farmer with a feature phone can **register**, **enrol**, receive **daily lessons**, complete **quizzes**, submit **assignments**, and earn a **verified digital certificate** — without a smartphone app or dedicated mobile data plan (lessons via WhatsApp where available, SMS/USSD otherwise).

## Current status

See [STATE.md](./STATE.md) for phase, sprint, blockers, and next actions.

## Hard constraints

| Rule               | Value                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------- |
| Lesson length      | 160–300 words; max 5 USSD screens                                                     |
| USSD screen        | Max 182 characters (Safaricom)                                                        |
| Menu items         | Max 7 per USSD screen                                                                 |
| Quiz pass (weekly) | 80% (4/5) to advance                                                                  |
| Certification      | ≥7/10 weeks @ 80%; ≥7/10 assignments; all quizzes attempted; ≥40 lesson confirmations |
| Identity           | MSISDN primary; National ID encrypted                                                 |
| Compliance         | Kenya Data Protection Act 2019                                                        |
| Security           | JWT API; MSISDN sessions; encrypted National ID                                       |
| Channel priority   | WhatsApp lessons; USSD registration/quiz/pull; SMS fallback                           |

## Architecture principles (non-negotiable)

| Principle                                                                               | Doc                                                                            |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **Provider-agnostic channels** — not tied to Africa's Talking or Meta alone             | [provider-abstraction.md](wiki/architecture/provider-abstraction.md)           |
| **Backend-driven content** — lessons/quizzes from DB + CMS, not static files at runtime | [content-delivery.md](wiki/architecture/content-delivery.md)                   |
| **Scalable & expandable** — queues, stateless API, modular packages                     | [scalability-and-expansion.md](wiki/architecture/scalability-and-expansion.md) |
| **Engineering standards** — module boundaries, testing, API conventions                 | [engineering-standards.md](wiki/architecture/engineering-standards.md)         |

## Pre-code gate (Sprint 0)

**Status (2026-07-07):** ADR-003–007 accepted. Specs complete. **Sprint 0 may begin.**

Prerequisites satisfied:

1. [engineering-audit-2026-07-04.md](wiki/verification/engineering-audit-2026-07-04.md) Top 10 addressed
2. ADR-003–007 accepted
3. [engineering-standards.md](wiki/architecture/engineering-standards.md) adopted

## What NOT to build yet

- Farm Ops / SME Ops implementation (Phase 2 stubs only)
- HIREDD, Cedric, Mama Fresh implementation
- Mobile app, M-Pesa, multi-language

## Agent read order

1. `BRAIN.md` (this file)
2. `STATE.md`
3. Active sprint under `wiki/sprints/`
4. Relevant spec in `wiki/`
5. `wiki/tasks/INDEX.md` for task status

## Document map

### Agent core

| File                                  | Purpose              |
| ------------------------------------- | -------------------- |
| [AGENTS.md](./AGENTS.md)              | Operating manual     |
| [STATE.md](./STATE.md)                | Handoff ledger       |
| [tasks/INDEX.md](wiki/tasks/INDEX.md) | Master task registry |

### Product

| File                                                                               | Purpose                   |
| ---------------------------------------------------------------------------------- | ------------------------- |
| [wiki/product/vision-and-north-star.md](./wiki/product/vision-and-north-star.md)   | Vision and goals          |
| [wiki/product/sme-verticals-strategy.md](./wiki/product/sme-verticals-strategy.md) | Multi-SME scope           |
| [wiki/product/prd-phase1-mvp.md](./wiki/product/prd-phase1-mvp.md)                 | Functional requirements   |
| [wiki/product/personas.md](./wiki/product/personas.md)                             | User personas             |
| [wiki/product/in-scope-out-of-scope.md](./wiki/product/in-scope-out-of-scope.md)   | Phase boundaries          |
| [wiki/product/stakeholder-input.md](./wiki/product/stakeholder-input.md)           | Informal requirements log |
| [wiki/product/open-questions.md](./wiki/product/open-questions.md)                 | Unresolved decisions      |
| [wiki/product/risks-and-assumptions.md](./wiki/product/risks-and-assumptions.md)   | Risk register             |
| [wiki/product/glossary.md](./wiki/product/glossary.md)                             | Terms                     |

### Architecture

| File                                                                                               | Purpose                 |
| -------------------------------------------------------------------------------------------------- | ----------------------- |
| [wiki/architecture/system-overview.md](./wiki/architecture/system-overview.md)                     | Layers and services     |
| [wiki/architecture/tech-stack.md](./wiki/architecture/tech-stack.md)                               | Technologies            |
| [wiki/architecture/channel-adapters.md](./wiki/architecture/channel-adapters.md)                   | USSD/WhatsApp/SMS       |
| [wiki/architecture/api-spec.md](./wiki/architecture/api-spec.md)                                   | REST endpoints          |
| [wiki/architecture/database-schema.md](./wiki/architecture/database-schema.md)                     | Tables                  |
| [wiki/architecture/integrations.md](./wiki/architecture/integrations.md)                           | Third parties           |
| [wiki/architecture/provider-abstraction.md](./wiki/architecture/provider-abstraction.md)           | Pluggable USSD/WA/SMS   |
| [wiki/architecture/content-delivery.md](./wiki/architecture/content-delivery.md)                   | Dynamic lessons from DB |
| [wiki/architecture/scalability-and-expansion.md](./wiki/architecture/scalability-and-expansion.md) | Scale & module growth   |

### UX & ecosystem

| File                                                                                           | Purpose                   |
| ---------------------------------------------------------------------------------------------- | ------------------------- |
| [wiki/ux/learning-science.md](./wiki/ux/learning-science.md)                                   | Learning rules            |
| [wiki/ux/progression-engine.md](./wiki/ux/progression-engine.md)                               | Progression & cert engine |
| [wiki/ux/ussd-flows.md](./wiki/ux/ussd-flows.md)                                               | USSD screens              |
| [wiki/ux/whatsapp-templates.md](./wiki/ux/whatsapp-templates.md)                               | 12 Meta templates         |
| [wiki/ecosystem/godai-menu-architecture.md](./wiki/ecosystem/godai-menu-architecture.md)       | Top-level USSD menu       |
| [wiki/ecosystem/module-integration-map.md](./wiki/ecosystem/module-integration-map.md)         | Cross-module flows        |
| [wiki/ecosystem/data-model-shared-identity.md](./wiki/ecosystem/data-model-shared-identity.md) | MSISDN, profiling         |

### Content & phases

| Path                                                                                  | Purpose                               |
| ------------------------------------------------------------------------------------- | ------------------------------------- |
| [content/avocado-farming/](./wiki/content/avocado-farming/)                           | Pilot course (50 lessons)             |
| [content/content-authoring-pipeline.md](./wiki/content/content-authoring-pipeline.md) | CMS publish workflow                  |
| [wiki/sprints/sprint-0/](./wiki/sprints/sprint-0/)                                    | Setup backlog                         |
| [wiki/sprints/roadmap.md](./wiki/sprints/roadmap.md)                                  | Sprint 0–7 timeline                   |
| [templates/](./wiki/templates/)                                                       | File-creation templates               |
| [verification/](./wiki/verification/)                                                 | Test strategy and criteria            |
| [wiki/adr/](./wiki/adr/)                                                              | ADRs (ADR-001 cert, ADR-002 identity) |

### Compliance, commercial & operations

| File                                                                                   | Purpose                   |
| -------------------------------------------------------------------------------------- | ------------------------- |
| [wiki/compliance/kdpa-consent.md](./wiki/compliance/kdpa-consent.md)                   | KDPA consent and PII      |
| [wiki/commercial/revenue-model.md](./wiki/commercial/revenue-model.md)                 | Payer model               |
| [wiki/commercial/competitive-landscape.md](./wiki/commercial/competitive-landscape.md) | Competitor positioning    |
| [wiki/commercial/quotation-reference.md](./wiki/commercial/quotation-reference.md)     | Vendor cost reference     |
| [wiki/operations/pilot-runbook.md](./wiki/operations/pilot-runbook.md)                 | 50-user pilot             |
| [wiki/operations/field-agent-playbook.md](./wiki/operations/field-agent-playbook.md)   | Field agent ops           |
| [wiki/operations/channel-ops-playbook.md](./wiki/operations/channel-ops-playbook.md)   | AT/Meta ops               |
| [wiki/ux/progression-engine.md](./wiki/ux/progression-engine.md)                       | Week gate, cert job rules |
