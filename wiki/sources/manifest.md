# Source Document Manifest

Maps each source file at `gran/` root to distilled Markdown destinations.

## Sources

| Source file                                  | Priority | Destination paths                                                                                                                                   |
| -------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GRAN_Learning_Module_Dev_Documentation.pdf` | P0       | `wiki/product/*`, `wiki/architecture/*`, `wiki/sprints/roadmap.md`, `verification/*`                                                                |
| `GRAN_Sprint0_and_WhatsApp_Templates.pdf`    | P0       | `wiki/sprints/sprint-0/*`, `tasks/INDEX.md`, `templates/whatsapp/*`, `wiki/ux/whatsapp-templates.md`                                                |
| `GRAN - Avocado Farming Course.pdf`          | P0       | `content/avocado-farming/**` (50+10+10 files)                                                                                                       |
| `Learning Science on USSD Application.pdf`   | P1       | `wiki/ux/learning-science.md`, `wiki/ux/ussd-flows.md`, `wiki/ecosystem/godai-menu-architecture.md`, `wiki/ecosystem/data-model-shared-identity.md` |
| `SME_Platform_Technical_Quotation.docx`      | P2       | `wiki/commercial/quotation-reference.md`                                                                                                            |

| Stakeholder inputs (not in PDFs) | `wiki/product/stakeholder-input.md`, architecture principles docs |

## Architecture principles docs (Jul 2026)

| Doc                                              | Topic                          |
| ------------------------------------------------ | ------------------------------ |
| `wiki/architecture/provider-abstraction.md`      | Multi-provider USSD/WA/SMS     |
| `wiki/architecture/content-delivery.md`          | Dynamic backend-driven lessons |
| `wiki/architecture/scalability-and-expansion.md` | Queues, modular scale          |

## Extraction artifacts (working files)

| File                              | Purpose                                                           |
| --------------------------------- | ----------------------------------------------------------------- |
| `*.extracted.txt`                 | Raw text extraction at `gran/` root — not part of agent workspace |
| `scripts/extract-sources.mjs`     | Extraction utility                                                |
| `scripts/build-project-files.mjs` | Bulk file generator                                               |

## Gaps / follow-up

| Gap                                      | Action                                                                                                                                                                                                                                                                                   | Owner   |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Lesson bodies shorter than 160–300 words | Expand in CMS per content-authoring-pipeline                                                                                                                                                                                                                                             | Content |
| Only 1 quiz question/week in course PDF  | Add 4 MCQ per week in CMS                                                                                                                                                                                                                                                                | Content |
| Kenya location CSV not in repo           | **Resolved:** counties + subcounties from [kmacharia/kenyanCounties](https://github.com/kmacharia/kenyanCounties); wards from [samAricha/Counties-County-Sub-county-wards-in-Kenya](https://github.com/samAricha/Counties-County-Sub-county-wards-in-Kenya) → `prisma/seeds/data/kenya/` | Backend |
| Sprint 1–7 task detail                   | Add after Sprint 0                                                                                                                                                                                                                                                                       | PM      |
| Implementation monorepo                  | Separate repo — not in `project/`                                                                                                                                                                                                                                                        | Backend |

## File counts (quality check)

| Category           | Expected | Location                                            |
| ------------------ | -------- | --------------------------------------------------- |
| Lessons            | 50       | `content/avocado-farming/lessons/`                  |
| Quizzes            | 10       | `content/avocado-farming/quizzes/`                  |
| Assignments        | 10       | `content/avocado-farming/assignments/`              |
| Sprint 0 tasks     | 52       | `wiki/sprints/sprint-0/tasks.md` + `tasks/INDEX.md` |
| WhatsApp templates | 12       | `templates/whatsapp/`                               |
| SME Ops stubs      | 8+       | `wiki/ecosystem/phase2-modules/sme-ops/`            |

## Override rule

If `project/` Markdown conflicts with source PDFs, **`project/` wins** for agent work. Log conflicts in STATE.md decisions log.
