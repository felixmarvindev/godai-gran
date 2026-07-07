# Wiki — Reference Specs

Product, architecture, ADRs, sprints, OpenAPI, content, and verification.

**Agent entry points are at the repo root:** [BRAIN.md](../BRAIN.md) · [STATE.md](../STATE.md) · [AGENTS.md](../AGENTS.md)

## Structure

| Folder                           | Contents                                     |
| -------------------------------- | -------------------------------------------- |
| [adr/](./adr/)                   | Architecture Decision Records                |
| [api/](./api/)                   | OpenAPI 3.1 (`godai-v1.yaml`)                |
| [architecture/](./architecture/) | System design, schema, channels              |
| [product/](./product/)           | PRD, personas, open questions                |
| [operations/](./operations/)     | CI/CD, infra, environment runbook, playbooks |
| [security/](./security/)         | Threat model                                 |
| [commercial/](./commercial/)     | Revenue, competitive                         |
| [compliance/](./compliance/)     | KDPA                                         |
| [ecosystem/](./ecosystem/)       | Phase 2 modules                              |
| [ux/](./ux/)                     | USSD, WhatsApp, progression                  |
| [sprints/](./sprints/)           | Sprint backlogs                              |
| [tasks/](./tasks/)               | Task index                                   |
| [content/](./content/)           | Seed course content                          |
| [templates/](./templates/)       | Doc templates                                |
| [verification/](./verification/) | Tests & audits                               |
| [sources/](./sources/)           | PDF manifest                                 |

## Conventions

- **Code** → `../apps/` and `../packages/`
- **Runtime content** → PostgreSQL; `content/` is seed only
- Update [STATE.md](../STATE.md) at end of every agent session
