# AGENTS — Operating Manual

Rules for any AI agent working in `gran/project/`.

## Golden rules

1. **Read before write:** BRAIN → STATE → active sprint → relevant spec
2. **Application code** lives in `apps/` and `packages/` — specs in `wiki/`; do not mix domain logic into markdown folders
3. **No vendor lock-in** — provider adapters only; AT/Meta are Phase 1 defaults
4. **No static runtime content** — `wiki/content/` is seed/reference; production uses PostgreSQL
5. **Use templates** in `wiki/templates/agent/` when creating new structured files
6. **Update STATE.md** at end of every session using `wiki/templates/agent/handoff-entry.md`
7. **`project/` MD overrides PDFs** if conflict — log conflicts in STATE decisions log

## Scope guard

- **Default:** Phase 1 GRAN MVP only
- **Phase 2:** Read/write only when task references `wiki/ecosystem/phase2-modules/` or `wiki/tasks/backlog.md` (tag `phase-2`)
- Do not start Sprint 1+ implementation tasks until Sprint 0 exit criteria are met

## Task conventions

| Field    | Values                                                                 |
| -------- | ---------------------------------------------------------------------- |
| Task IDs | `S0-01` … `S0-52` (Sprint 0); `S1-`, `S2-`, … for later sprints        |
| Status   | `pending` \| `in_progress` \| `blocked` \| `done` \| `deferred`        |
| Registry | Update both `wiki/sprints/sprint-N/tasks.md` and `wiki/tasks/INDEX.md` |

## Definition of done (by doc type)

| Doc type                | Done when                                                                        |
| ----------------------- | -------------------------------------------------------------------------------- |
| **PRD / FR**            | Numbered requirements; channel matrix if multi-channel; links to canonical rules |
| **Architecture spec**   | Tables/diagrams; indexes noted; Phase 1 vs 2 boundary clear                      |
| **UX flow**             | Screen list; limits (182 chars, 7 items); resume/error paths                     |
| **Acceptance criteria** | Given/When/Then; maps to PRD FR IDs                                              |
| **ADR**                 | Saved in `wiki/adr/`; summary row in STATE.md                                    |
| **Content lesson**      | 160–300 words; CMS-ready; agronomist review if agri                              |
| **Task (S0-xx)**        | Owner, due, spec refs, **Done when** criteria                                    |
| **Handoff**             | STATE.md updated per handoff-entry template                                      |

## File creation

| Need              | Template                                         |
| ----------------- | ------------------------------------------------ |
| New task          | `wiki/templates/agent/task-spec.md`              |
| API endpoint      | `wiki/templates/agent/api-endpoint-spec.md`      |
| USSD screen       | `wiki/templates/agent/ussd-screen-spec.md`       |
| WhatsApp template | `wiki/templates/agent/whatsapp-template-spec.md` |
| Lesson content    | `wiki/templates/agent/content-lesson-spec.md`    |
| DB migration      | `wiki/templates/agent/db-migration-spec.md`      |
| New module        | `wiki/templates/agent/module-spec.md`            |
| New SME vertical  | `wiki/templates/agent/vertical-spec.md`          |
| Persona           | `wiki/templates/agent/persona-spec.md`           |
| Decision          | `wiki/templates/agent/decision-record.md`        |
| Handoff           | `wiki/templates/agent/handoff-entry.md`          |

## Naming

- **SME Ops** = canonical operations module name in this repo
- **Run Business** = USSD menu label for SME Ops (resolved OQ-01); **Farm Better** = legacy PDF term
- **Farm Ops** = agriculture vertical of SME Ops
- WhatsApp templates: `gran_[function]_v1` (lowercase, underscores)

## Quality bar

- Lessons: 160–300 words before CMS publish
- USSD: one concept per screen where possible
- All public API endpoints documented in `wiki/architecture/api-spec.md` before implementation
