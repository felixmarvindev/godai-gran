# Godai / GRAN Workspace Gap Analysis — Red Team Audit

**Date:** 2026-07-04  
**Auditor:** Red-team systems analysis (agent session)  
**Scope:** `gran/project/` documentation workspace (Phase 1 GRAN + Phase 2 stubs)  
**Method:** Read BRAIN → STATE → AGENTS → cross-lens evidence scan; cold-start trace of Sprint 0 task S0-15

---

## Remediation status (2026-07-04)

Stakeholder decisions recorded; docs updated per gap remediation plan.

| Blocker | Status |
|---------|--------|
| GA-001 Cert criteria | **Resolved** — ADR-001, unified PRD/AS-09/BRAIN |
| GA-002 Channel / north star | **Resolved** — OQ-18, north star wording, channel matrix |
| GA-003 Content stubs | **Open** — content workstream; Sprint 3 gate |
| GA-004 Assignment fraud | **Accepted** — honor DONE; R-11 |
| GA-005 MSISDN lifecycle | **Resolved** — ADR-002, schema, data-model |
| GA-008 Field agent ops | **Resolved** — field-agent-playbook.md |
| GA-009 Revenue model | **Resolved** — revenue-model.md, competitive-landscape.md |

---

## Top 10 Blockers / High Severity

| Rank | ID | Lens | Finding | Owner decision? |
|------|-----|------|---------|-----------------|
| 1 | GA-001 | Consistency | **Certification criteria contradict across docs** — PRD/acceptance say "≥70% quiz average"; `certification-rules.md` defines 70% as *7/10 weeks passed at 80%*; extra rule "≥40 lesson confirmations" appears only in content doc, not PRD/AS-09 | Yes — PM |
| 2 | GA-002 | Farmer reality | **North star vs channel strategy conflict** — "without internet" (BRAIN, vision) but primary lesson delivery is WhatsApp; Wanjiku persona is feature-phone/USSD-first | Yes — Product |
| 3 | GA-003 | Learning science | **50 lessons still stub-length (~30 words)** — CMS requires 160–300 words; 4/5 MCQ per week missing; content not pilot-ready (R-05 High) | Yes — Content lead |
| 4 | GA-004 | Learning science | **Assignments are unverified self-report (`DONE`)** — no grading rubric, photo proof, or fraud controls; cert achievable without doing work | Yes — PM + Content |
| 5 | GA-005 | Technical | **MSISDN-as-sole-identity has no lifecycle spec** — SIM swap, shared household phones, number reuse, account recovery: MISSING everywhere | Yes — Architect |
| 6 | GA-006 | Technical | **Webhook idempotency / out-of-order inbound messages** — not specced in api-spec, channel-adapters, or provider-abstraction | Yes — Backend |
| 7 | GA-007 | Regulatory | **Cross-module consent (learning → Cedric/lender) undefined** — KDPA doc covers registration screen only; no separate credit-data consent | Yes — Legal |
| 8 | GA-008 | Operations | **Field Agent persona referenced but not operationalized** — pilot runbook L2 support, bulk registration, admin tools: no spec, API, or training doc | Yes — PM |
| 9 | GA-009 | Business | **No revenue / unit economics / payer model doc** — quotation-reference is vendor cost only; who pays and why is MISSING | Yes — Leadership |
| 10 | GA-010 | Phase 2 | **Cedric credit signal is hand-wavy** — "certification + ops data → credit" with no scoring model, fraud controls, or CBK regulatory path | Yes — Product + Legal |

---

## Full Findings Table

| ID | Lens | Severity | Evidence | Recommendation | Owner decision? |
|----|------|----------|----------|----------------|-----------------|
| **1. Internal consistency** |
| GA-001 | 1 | **Blocker** | `wiki/product/prd-phase1-mvp.md` FR-07 "≥70% quiz average"; `verification/acceptance-criteria-phase1.md` AS-09 same; `content/avocado-farming/certification-rules.md` L11–14 defines 70% as 7/10 weeks @ 80% + requires ≥40 lesson confirmations (absent from PRD/AS-09) | Unify cert eligibility spec in one canonical doc; add engine pseudocode; sync BRAIN hard constraints | Yes |
| GA-011 | 1 | High | Naming: "Farm Better" (source PDFs) vs "Run Business" (`godai-menu-architecture.md` L10) vs "SME Ops" (canonical) — `open-questions.md` OQ-01 still open | Resolve OQ-01; update glossary + menu stubs consistently | Yes |
| GA-012 | 1 | High | `wiki/sprints/sprint-0/exit-criteria.md` L19 "12 tables"; `database-schema.md` adds `channel_providers`, `message_templates`, `delivery_attempts` — count mismatch | Update exit criteria + S0 migration task to actual table list | No |
| GA-013 | 1 | Medium | `AGENTS.md` golden rules numbered 1–6 then duplicate **5.** for PDF override rule | Fix numbering | No |
| GA-014 | 1 | Medium | `templates/agent/decision-record.md` L26 references `wiki/adr/` folder — **MISSING: no `wiki/adr/` directory or ADR files**; only STATE.md table | Create `wiki/adr/` or remove template reference; migrate STATE rows to ADR-001+ | No |
| GA-015 | 1 | Medium | `wiki/ux/learning-science.md` L59 "See dev doc §12" — engine rules not reproduced in workspace; cold agents cannot find week-gate algorithm | Inline engine rules or link `sources/manifest.md` → extract §12 to `wiki/ux/progression-engine.md` | No |
| GA-016 | 1 | Medium | `user_type` ENUM includes `field_agent` (`database-schema.md` L15) but USSD flows (`ussd-flows.md`) have no field-agent path | Add field-agent flows or defer ENUM value to Phase 2 | Yes |
| GA-017 | 1 | Low | `commercial/quotation-reference.md` Phase 1 includes mobile app + M-Pesa; `in-scope-out-of-scope.md` excludes both — intentional but easy to misread | Add explicit "quotation vs GRAN MVP scope" callout box in quotation-reference | No |
| GA-018 | 1 | Low | BRAIN document map omits `wiki/compliance/`, `wiki/commercial/`, `wiki/operations/`, `content/` | Extend BRAIN document map | No |
| **2. Farmer / user reality** |
| GA-002 | 2 | **Blocker** | `BRAIN.md` L22 north star "without internet"; `prd-phase1-mvp.md` channel priority WhatsApp-first; `personas.md` Wanjiku "Feature phone … via USSD" vs Brian WhatsApp | Define channel strategy per persona; SMS/USSD-first path for feature-phone cohort; revise north star wording | Yes |
| GA-019 | 2 | High | Shared household phone / women's access — **MISSING: expected in personas or data-model-shared-identity, not found** | Document exclusion or design household/sub-identity model | Yes |
| GA-020 | 2 | High | SIM swap / MSISDN change / account recovery — **MISSING** | Spec MSISDN change flow (OTP to old+new, grace period, admin override) | Yes |
| GA-021 | 2 | High | Registration "60–90 seconds" (`learning-science.md` L36) vs 10 screens + paginated 47 counties (`ussd-flows.md` L18, TC-18) — likely exceeds 180s session for slow users | Time-on-task study; split registration across sessions; default county from cell ID | Yes |
| GA-022 | 2 | Medium | English-only assumption (`risks-and-assumptions.md` L21); no Swahili/Sheng/code-switching plan for pilot counties | Phase 2 language roadmap or pilot Swahili SMS glossaries | Yes |
| GA-023 | 2 | Medium | Voice/IVR channel — **MISSING** — low-literacy persona (Wanjiku) has no audio alternative | Evaluate voice lesson pilot (OQ new) | Yes |
| GA-024 | 2 | Medium | Disability access — **MISSING** beyond numbered menus | Document accessibility exclusions or USSD short-code relay | Yes |
| GA-025 | 2 | Medium | OTP sent to same MSISDN on USSD (`ussd-flows.md` L23) — fails on shared-phone scenarios | Alternative verification (agent vouch, last-4 ID) for pilot | Yes |
| GA-026 | 2 | Low | Network dead zones — SMS fallback exists (`sms-fallback.md`) but no offline queue/sync for inbound replies | Spec delayed inbound processing | No |
| **3. Learning-science integrity** |
| GA-003 | 3 | **Blocker** | `content/avocado-farming/lessons/week-01-lesson-01.md` ~30 words vs 160–300 requirement; `content-authoring-pipeline.md` L68 gap acknowledged; OQ-07 open | Content sprint with agronomist review before S3; block publish on word-count validation | Yes |
| GA-027 | 3 | High | "Spaced repetition" (`vision-and-north-star.md` L10) = weekly batch schedule only — not SM-2/Leitner/review intervals | Rename to "spaced schedule" or spec review/remediation algorithm | No |
| GA-004 | 3 | High | Assignments: reply `DONE` only (`certification-rules.md`, `assignments/week-01-assignment.md`) — no verification | Photo/voice submission, spot-check by field agent, or reduce cert weight | Yes |
| GA-028 | 3 | High | 50 users × 10 assignments = 500 submissions — **MISSING: grader capacity, SLA, tooling** | Assignment review ops model or auto-accept with audit sample | Yes |
| GA-029 | 3 | High | Certificate `certificate_code` "verifiable" (`database-schema.md` L106) — **MISSING: public verification endpoint, buyer portal, API** | Add `GET /certificates/verify/:code` + employer UX spec | Yes |
| GA-030 | 3 | Medium | Cert market value — "market linkage opportunities" in cert messages (`certification-rules.md` L24) — no buyer/lender integration | Document cert utility hypothesis + Phase 2 Mama Fresh linkage | Yes |
| GA-031 | 3 | Medium | Quiz content: 1 exemplar + 4 TBD per week (`quizzes/week-01-quiz.md` L4–20); OQ-08 open | Content deadline tied to Sprint 3 gate | Yes |
| GA-032 | 3 | Low | Quiz fail twice → "admin notify" (TC-09) — no admin workflow spec | Add admin notification + remediation path | No |
| **4. Technical architecture** |
| GA-005 | 4 | **Blocker** | `data-model-shared-identity.md` MSISDN UNIQUE primary; no SIM swap, multi-device, or household docs | Identity lifecycle ADR | Yes |
| GA-006 | 4 | High | Idempotency — **MISSING** in `api-spec.md`, `channel-adapters.md`, `provider-abstraction.md` for webhooks and `POST /lesson-logs` | Add idempotency keys + dedup table spec | Yes |
| GA-033 | 4 | High | Per-user per-course messaging cost model — **MISSING** (only aggregate `channel-ops-playbook.md` ~10k SMS/mo, quotation ~KES 7,500 USSD sessions) | Build unit economics spreadsheet: 50 lessons + 10 quizzes + reminders × WA/SMS/USSD | Yes |
| GA-034 | 4 | High | Meta WhatsApp 24-hour session window + template-only outbound rules — **MISSING** in `integrations.md` / `whatsapp-templates.md` | Document session rules, re-engagement template strategy | No |
| GA-035 | 4 | Medium | Meta opt-in / user consent for WhatsApp Business — beyond USSD opt-in screen (`ussd-flows.md` L22) — **MISSING** | Spec double opt-in if required by Meta policy | Yes |
| GA-036 | 4 | Medium | USSD session resume after timeout — R-04 + TC-12 mention; **MISSING: resume state machine spec** | Document Redis session schema + resume UX in `ussd-flows.md` | No |
| GA-037 | 4 | Medium | `users.user_type` single ENUM — cannot represent farmer + agro-shop owner same person (`data-model-shared-identity.md` L33–40) | Multi-role junction table or `user_roles` array | Yes |
| GA-038 | 4 | Medium | National ID validation 7–8 digits (`prd-phase1-mvp.md` L6) — Kenya ID format nuance not specced | Add validation rules + test vectors | No |
| GA-039 | 4 | Low | Stack undecided: OQ-06 Express vs Spring Boot; OQ-10 Convex vs Node — blocks implementation repo | Resolve before Sprint 1 | Yes |
| GA-040 | 4 | Low | `tech-stack.md` lists both Express and Spring Boot without decision | Pick one; log ADR | Yes |
| **5. Phase 2 coupling** |
| GA-010 | 5 | **Blocker** | `cedric-finance.md` + `embedded-finance-hooks.md` — eligibility inputs listed; **no credit scoring model, CBK path, or data-quality rules** | Cedric design sprint deliverable: signal dictionary + fraud rules | Yes |
| GA-041 | 5 | High | OQ-02 Agro-Shop POS USSD vs app — `pos-supplier-persona.md` inventory complexity; may block `transactions` schema design | Time-box decision; stub schema with channel-agnostic core | Yes |
| GA-042 | 5 | Medium | `courses.vertical` VARCHAR agri/business (`database-schema.md` L36) — Phase 1 seeds agri only; OK but admin CMS must not hard-code avocado | Document vertical extensibility checklist in CMS spec | No |
| GA-043 | 5 | Medium | Godai top-level USSD menu (`godai-menu-architecture.md`) shows 6 modules — Phase 1 builds GRAN only; stub menu behavior on dial **MISSING** | Spec "coming soon" stubs for non-GRAN menu items | No |
| GA-044 | 5 | Medium | Progressive profiling fields for Cedric (`data-model-shared-identity.md` L29) include "credit score" — conflates input with output | Separate collected fields vs derived scores | No |
| GA-045 | 5 | Low | HIREDD requires GRAN certificates (`module-integration-map.md` L18) — cert verification API gap (GA-029) blocks Phase 2 | Link Phase 2 deps to Phase 1 cert API | No |
| **6. Regulatory & ethical** |
| GA-007 | 6 | **Blocker** | KDPA consent at USSD screen 1 (`kdpa-consent.md`) — no consent record schema (timestamp, policy version, channel) | Add `consent_logs` table + spec | Yes |
| GA-046 | 6 | High | Learning data → lender sharing — **MISSING explicit consent** for Cedric use of GRAN progress | Separate credit consent flow before finance module | Yes |
| GA-047 | 6 | High | CBK / microfinance regulations for Cedric — **MISSING** | Legal review doc for digital lending | Yes |
| GA-048 | 6 | Medium | DPIA flagged (`kdpa-consent.md` L45–47) — not assigned, no template | Schedule DPIA; add to Sprint 0 legal tasks | Yes |
| GA-049 | 6 | Medium | Data deletion process "TBD" (`kdpa-consent.md` L38) | Admin SOP + API `DELETE /users/:id/request` | Yes |
| GA-050 | 6 | Medium | Child/minor users — **MISSING** | Age gate or exclusion policy | Yes |
| GA-051 | 6 | Medium | Agricultural certification claims — GRAN cert is platform-issued, not HCDA/regulatory — **MISSING disclaimer** | Cert PDF + USSD disclaimer text | Yes |
| GA-052 | 6 | Medium | Ethical flywheel / debt trap — platform flywheel (learn→ops→credit) not stress-tested | Add ethics review section to risks-and-assumptions | Yes |
| GA-053 | 6 | Low | Meta commerce policy for Mama Fresh — **MISSING** in compliance folder | Phase 2 compliance stub | No |
| **7. Operations & pilot readiness** |
| GA-008 | 7 | **Blocker** | `pilot-runbook.md` L23 field agents assist onboarding; `personas.md` Agnes bulk-register — **MISSING: field agent runbook, bulk API, training, KPIs** | Create `wiki/operations/field-agent-playbook.md` | Yes |
| GA-054 | 7 | High | Pilot geography TBD (`pilot-runbook.md` L18); recruitment script **MISSING** | Recruitment plan + MoU with county extension | Yes |
| GA-055 | 7 | High | Certification rate target "TBD baseline" (`pilot-runbook.md` L43) — success metrics not measurable | Set baseline from literature or pre-pilot survey | Yes |
| GA-056 | 7 | High | Dropout handling — **MISSING** | Re-engagement triggers exist (FR-08) but no pilot SOP for human outreach | No |
| GA-057 | 7 | Medium | Content agronomy accuracy review — **MISSING** pipeline step in `content-authoring-pipeline.md` | Add expert review gate before publish | Yes |
| GA-058 | 7 | Medium | Avocado seasonal calendar vs cohort start — HCDA mentioned (`lessons/week-02-lesson-05.md` L12) but pilot timing not aligned | Map cohort start to county season; doc in course-overview | Yes |
| GA-059 | 7 | Medium | Support compensation/refunds — **MISSING** | Pilot support policy (airtime refund?) | Yes |
| GA-060 | 7 | Low | Escalation L3 "Slack #blockers" — pilot farmers cannot reach Slack | Publish farmer-facing support MSISDN | No |
| **8. Agent-workspace quality** |
| GA-061 | 8 | High | **Cold-start simulation (S0-15):** Task refs only `integrations.md`; actionable steps in `channel-ops-playbook.md` not linked from `wiki/sprints/sprint-0/tasks.md` S0-15; no Done definition (sandbox balance threshold, account owner) | Cross-link tasks ↔ playbooks; add acceptance criteria per integration task | No |
| GA-062 | 8 | Medium | Definition-of-done per doc type — **MISSING** (only task status enums in AGENTS.md) | Add to AGENTS.md: PRD = FR numbered; spec = diagrams + tables; etc. | No |
| GA-063 | 8 | Medium | Doc versioning / conflict resolution for multi-agent edits — **MISSING** | Add "last reviewed" header + STATE lock protocol | No |
| GA-014 | 8 | Medium | ADR folder missing (see GA-014) | See GA-014 | No |
| GA-064 | 8 | Low | `tasks/INDEX.md` vs sprint task files — dual registry maintenance risk | CI check for ID sync (future) | No |
| **9. Business model & sustainability** |
| GA-009 | 9 | **Blocker** | Revenue model — **MISSING: expected in `wiki/commercial/`, not found** (only `quotation-reference.md` vendor costs) | Create `wiki/commercial/revenue-model.md` | Yes |
| GA-065 | 9 | High | Competitive landscape (Arifu, DigiFarm, iShamba, M-Kulima) — **MISSING** | Create `wiki/commercial/competitive-landscape.md` | Yes |
| GA-066 | 9 | High | Cost per certified farmer vs willingness-to-pay — **MISSING** | Unit economics tied to GA-033 | Yes |
| GA-067 | 9 | Medium | Donor vs commercial path — **MISSING** | Stakeholder strategy doc | Yes |
| GA-068 | 9 | Medium | Cert as product — who values it (exporters, lenders, county gov)? — assumed in vision, not validated | Buyer discovery interviews | Yes |
| **10. Unknown unknowns & innovations** |
| GA-069 | 10 | High | **Telco exec lens:** 50k learners × daily WA templates = Meta tier + session costs; not modeled | Capacity plan with Meta + AT account managers | Yes |
| GA-070 | 10 | High | **MFI risk lens:** Self-reported DONE + quiz retries = weak credit signal; fraud path to cert | See GA-004, GA-010 | Yes |
| GA-071 | 10 | Medium | **Agronomist lens:** Lesson stubs, no county-specific pest calendar | Expert content review (GA-057) | Yes |
| GA-072 | 10 | Medium | **Farmer's spouse lens:** Shared phone registers one identity; spouse excluded from learning/credit | See GA-019 | Yes |
| GA-073 | 10 | Medium | **Fraudster lens:** Cert code guessable if short; no rate limit on verify API | Spec code entropy + verify rate limits | No |

### Proposed innovations (not yet in workspace)

| # | Innovation | Rationale |
|---|------------|-----------|
| I-01 | **Voice lessons** (USSD callback audio or short IVR) | Serves low-literacy Wanjiku better than text USSD |
| I-02 | **Cooperative / group enrollment** | One lead farmer MSISDN + member list; matches Kenyan farmer group reality |
| I-03 | **Agent-assisted onboarding** (lightweight web/PWA for Agnes) | Closes field-agent gap; faster than 10-screen USSD in field |
| I-04 | **USSD gamification** (ward streaks, seasonal leaderboard) | Increases retention without smartphone app |
| I-05 | **Cert-as-collateral API** | Public verify + exporter/lender portal makes cert economically real |

---

## Cold-Start Agent Trace — S0-15

**Task:** S0-15 — Create Africa's Talking account and fund sandbox  
**Epics/spec refs:** `wiki/architecture/integrations.md` only

| Step | Discoverable? | Gap |
|------|---------------|-----|
| What is AT? | ✅ integrations.md L7–11 | — |
| Sandbox funding | ⚠️ channel-ops-playbook.md L7 — not linked from task | Task should ref playbook |
| Owner | ✅ tasks.md PM + DevOps | — |
| Done criteria | ❌ Not in task or exit checklist separately | Add: account created, sandbox funded ≥ X KES, credentials in Secrets Manager |
| Credential storage | ⚠️ integrations.md L70 Secrets Manager | No naming convention for secret keys |
| Next tasks | ✅ S0-16–S0-18 in same file | — |

**Verdict:** Agent can start but will under-deliver without playbook link and explicit Done criteria.

---

## Proposed Updates to `open-questions.md`

| ID | Question | Context | Owner |
|----|----------|---------|-------|
| OQ-13 | Canonical certification formula: average score vs weeks passed vs lesson confirmations? | GA-001 | PM |
| OQ-14 | MSISDN change / SIM swap policy? | GA-005, GA-020 | Architect |
| OQ-15 | Shared household phone: exclude or sub-profiles? | GA-019 | PM |
| OQ-16 | Assignment verification: honor system vs proof? | GA-004 | Content + PM |
| OQ-17 | Public certificate verification API scope for Phase 1? | GA-029 | PM |
| OQ-18 | Pilot channel strategy: WhatsApp-first vs USSD-first for feature-phone cohort? | GA-002 | Product |
| OQ-19 | Voice/IVR lessons in Phase 1 or Phase 2? | GA-023 | Product |
| OQ-20 | Revenue model: farmer-paid, donor, B2B exporter, or hybrid? | GA-009 | Leadership |

---

## Proposed Updates to `stakeholder-input.md`

```markdown
## 2026-07-04 — Red-team gap analysis (agent audit)

**Findings requiring stakeholder decisions:**
- Certification criteria inconsistent across PRD, acceptance tests, and content rules (GA-001)
- North star "no internet" conflicts with WhatsApp-primary delivery (GA-002)
- Field agent role in pilot lacks operational spec (GA-008)
- No revenue model or competitive positioning documented (GA-009, GA-065)
- Cedric credit signals undefined; cross-module KDPA consent missing (GA-007, GA-010)

**Action:** Review `verification/gap-analysis-2026-07-04.md`; schedule decision session for OQ-13–OQ-20.
```

---

## Concrete Diff Suggestions (files to amend)

| File | Change |
|------|--------|
| `wiki/product/prd-phase1-mvp.md` | FR-07: replace ambiguous "≥70% quiz average" with exact rule from certification-rules; add lesson confirmation threshold if retained |
| `verification/acceptance-criteria-phase1.md` | AS-09: align with unified cert rules; add negative tests for DONE fraud |
| `content/avocado-farming/certification-rules.md` | Mark as canonical; add link from PRD |
| `BRAIN.md` | Fix north star wording ("without smartphone app" vs "without internet"); add compliance/commercial/ops to document map |
| `wiki/ux/learning-science.md` | Inline progression engine rules; clarify "spaced schedule" vs "spaced repetition" |
| `wiki/ux/ussd-flows.md` | Add session resume behavior; field-agent registration stub |
| `wiki/architecture/api-spec.md` | Add `GET /certificates/verify/:code`; idempotency headers; webhook dedup |
| `wiki/architecture/database-schema.md` | Add `consent_logs`, `user_roles` (or document Phase 2); MSISDN history table |
| `wiki/compliance/kdpa-consent.md` | Consent audit schema; credit-data sharing consent; deletion SOP |
| `wiki/ecosystem/data-model-shared-identity.md` | MSISDN lifecycle; multi-role; household phone edge cases |
| `wiki/operations/pilot-runbook.md` | Recruitment script, geography, baselines, dropout SOP, farmer support number |
| `wiki/product/risks-and-assumptions.md` | Add R-11–R-15 from this audit; ethics/flywheel row |
| `wiki/sprints/sprint-0/tasks.md` | S0-15+: link channel-ops-playbook; add Done criteria |
| `wiki/sprints/sprint-0/exit-criteria.md` | Update table count; add content word-count gate |
| `AGENTS.md` | Fix numbering; add doc-type Definition of Done |
| `wiki/commercial/revenue-model.md` | **CREATE** — payer, pricing hypothesis, unit economics |
| `wiki/commercial/competitive-landscape.md` | **CREATE** — Arifu, DigiFarm, iShamba, M-Kulima |
| `wiki/operations/field-agent-playbook.md` | **CREATE** — bulk reg, training, escalation |
| `wiki/ux/progression-engine.md` | **CREATE** — week gate, cert job, retake logic pseudocode |
| `wiki/adr/ADR-001-certification-criteria.md` | **CREATE** after OQ-13 resolved |

---

## Audit Metadata

- **Files reviewed:** 45+ across product, architecture, UX, content, verification, phases, operations, compliance, commercial
- **Findings count:** 73 line items (GA-001–GA-073) + 5 innovations
- **Blockers:** 10 | **High:** 28 | **Medium:** 26 | **Low:** 9
