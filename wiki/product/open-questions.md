# Open Questions

Agent-maintained list of unresolved decisions. Move to STATE decisions log when resolved.

## Resolved (2026-07-04 remediation)

| ID | Question | Resolution |
|----|----------|------------|
| OQ-01 | USSD menu label: "Farm Better" vs "Run Business"? | **Run Business** — see [godai-menu-architecture.md](../ecosystem/godai-menu-architecture.md) |
| OQ-05 | Meta vs Twilio for WhatsApp? | Meta Phase 1; both via `WhatsAppGateway` |
| OQ-13 | Certification formula? | 7/10 weeks @ 80% + ≥7 assignments + all quizzes + ≥40 confirmations — [ADR-001](../adr/ADR-001-certification-criteria.md) |
| OQ-14 | MSISDN change / SIM swap? | Field-agent vouch + admin update — [ADR-002](../adr/ADR-002-identity-recovery.md) |
| OQ-15 | Shared household phone? | One owner per MSISDN for pilot; sub-profiles Phase 2 |
| OQ-16 | Assignment verification? | Honor-system DONE for pilot; R-11 |
| OQ-17 | Public cert verify API? | **Yes Phase 1** — `GET /certificates/verify/:code` in api-spec.md |
| OQ-18 | Channel strategy? | WhatsApp-primary (opt-in); SMS fallback; USSD reg/quiz/pull |
| OQ-19 | Voice/IVR lessons? | **Deferred Phase 2** |
| OQ-20 | Revenue model? | Grant-funded 50-user pilot; commercial mix post-pilot — [revenue-model.md](../commercial/revenue-model.md) |
| OQ-06 | Express vs Spring Boot? | **Node.js + Express + TypeScript** — [ADR-004](../adr/ADR-004-runtime-stack.md) (accepted 2026-07-07) |
| OQ-10 | Convex vs Node/Postgres? | **PostgreSQL + Prisma** — [ADR-004](../adr/ADR-004-runtime-stack.md) (accepted 2026-07-07) |
| OQ-11 | BullMQ vs SQS? | **BullMQ pilot → SQS at 50k+** — [ADR-006](../adr/ADR-006-message-queue.md) (accepted 2026-07-07) |

## Open

| ID | Question | Context | Owner |
|----|----------|---------|-------|
| OQ-02 | Agro-Shop POS channel: USSD-only vs web/lightweight app? | Inventory complexity | Product |
| OQ-03 | Salon/kinyozi: appointment booking vs walk-in only? | Service Ops UX | Product |
| OQ-04 | Kenya location CSV source of truth? | **Resolved:** counties + subcounties → [kmacharia/kenyanCounties](https://github.com/kmacharia/kenyanCounties); wards → [samAricha/Counties-County-Sub-county-wards-in-Kenya](https://github.com/samAricha/Counties-County-Sub-county-wards-in-Kenya). Vendored in `prisma/seeds/data/kenya/` | Backend |
| OQ-07 | Expand 50 lesson texts to 160–300 words — who authors? | Content gap; Sprint 3 blocker | Content |
| OQ-08 | 4 additional MCQ per week — content deadline? | Due before Sprint 3 publish gate | Content |
| OQ-09 | When to add Business Owner / Salon to registration user types? | Phase 2 routing | PM |
| OQ-12 | Per-region provider routing — single Kenya config for MVP? | Multi-region future | Architect |
| OQ-21 | Clerk vs custom JWT for admin CMS? | engineering-audit EA-018 | Eng |
| OQ-22 | Terraform vs AWS CDK for IaC? | **Terraform recommended** — see infrastructure.md | DevOps |
| OQ-23 | Certificate verification: public URL vs offline QR signature? | engineering-audit EA-033 | Product + Legal |
| OQ-24 | USSD hard SLO: 2s or 3s? (Safaricom guidance) | engineering-audit EA-020 | Integration |
| OQ-25 | Feature flags: LaunchDarkly vs env-based for pilot? | engineering-audit EA-029 | Eng |
