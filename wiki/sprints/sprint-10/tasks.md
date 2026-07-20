# Sprint 10 Tasks — Pilot Superpowers + Production Resume

**Sprint:** 10 (Weeks 21–22)
**Goal:** Ship the pilot-facing differentiators (evidence-backed assignments, field-agent console, GRAN Tutor closed beta) and resume the deferred Sprint 7 production track (cutover, deploy, UAT, 50-user soft launch) so the pilot launches with a live triage cockpit.

**Source:** Next-evolution innovation analysis (2026-07-19) — Should tier + resumed S7-07–S7-13. Roadmap slice: Days 60–90.

**Exit criteria (Sprint 10):** Photo/voice assignment proof accepted and reviewable; field agents work their cohorts from the console; Tutor beta live for ≤10 consenting users with full logging; Gate 4 UAT ≥95%; 50-user soft launch executed; Sprint 10 exit checklist signed.

## Spec reference guide

| Epic / area       | Primary specs                                                                                 |
| ----------------- | --------------------------------------------------------------------------------------------- |
| Assignment proof  | OQ-16 / R-11 / GA-004 (honor-system risk); Meta media messages; S3 storage (S9-08)            |
| Field-agent tools | field-agent-playbook.md; ADR-002 agent vouch; `identity_recovery_logs` (unused); GA I-02/I-03 |
| GRAN Tutor        | content-delivery.md (DB corpus); InboundKeywordHandler unknown path; kdpa-consent.md          |
| Production resume | S7-07–S7-13 (deferred 2026-07-12); environment-runbook; pilot-runbook                         |

---

## Implementation order (recommended)

```
S10-01 INDEX + exit stub
  → S10-02 WA media ingest (image/audio) + storage
  → S10-03 Assignment proof flow + review queue
  → S10-04 Field-agent role + cohort console
  → S10-05 Assisted / group registration for agents
  → S10-06 GRAN Tutor closed beta (RAG, guardrails)
  → resume S7-07 production cutover checklist
  → resume S7-08 production deploy + smoke
  → resume S7-09 observability for pilot
  → resume S7-11 10-farmer UAT (Gate 4)
  → resume S7-12 soft launch 50 users
  → S10-07 Sprint 10 exit / pilot sign-off (subsumes S7-13)
```

**Parallel:** Product track (S10-02–S10-06) and production track (resumed S7-07/08/09) run in parallel; UAT (S7-11) waits on both.

---

### S10-01 — Register Sprint 10 tasks in INDEX

- **Epic:** E-30
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 1
- **Depends on:** S9-12
- **Spec refs:** next-evolution analysis (2026-07-19); roadmap.md
- **Done when:** `wiki/sprints/sprint-10/tasks.md` + exit stub exist; INDEX rows S10-01–S10-07; deferred S7-07–S7-13 annotated "resumes Sprint 10"
- **Signed:** 2026-07-19

### S10-02 — WA media ingest (image/audio) + storage

- **Epic:** E-30
- **Status:** done
- **Owner:** Integration
- **Size:** M
- **Priority:** P1
- **Due:** Day 3
- **Depends on:** S3-11, S9-08
- **Spec refs:** Meta Cloud API media endpoints; `webhooks-whatsapp.ts` (text-only today); data-governance retention
- **Done when:** Inbound WA image/audio messages are fetched from Meta, virus/size-checked, stored via the storage port with per-user pathing, and linked to the sender; idempotent via `webhook_events`; unit + integration tests
- **Signed:** 2026-07-20 — Meta + Wasender media parse/download; `media_assets` + ObjectStorage; noop virus scanner

### S10-03 — Assignment proof flow + review queue

- **Epic:** E-30
- **Status:** done
- **Owner:** Backend + Frontend
- **Size:** L
- **Priority:** P1
- **Due:** Day 6
- **Depends on:** S10-02, S8-09
- **Spec refs:** OQ-16 (honor DONE accepted for pilot — this upgrades it); GA-004; `AssignmentService.markDone`; admin `/assignments`
- **Done when:** Media received during an open assignment week attaches to that assignment as proof (DONE keyword remains the feature-phone fallback); admin review queue shows proof with approve/flag actions; `assignments` gains proof status; cert eligibility unchanged for pilot (proof recorded, not yet required); tests cover both paths
- **Signed:** 2026-07-20 — media attach → pending_review; DONE fallback; admin approve/flag; cert still counts `submitted`

### S10-04 — Field-agent role + cohort console

- **Epic:** E-31
- **Status:** done
- **Owner:** Backend + Frontend
- **Size:** L
- **Priority:** P1
- **Due:** Day 8
- **Depends on:** S8-02, S9-04
- **Spec refs:** field-agent-playbook.md; `user_type=field_agent` (schema-ready, unused); risk triage queue (S9-04)
- **Done when:** Agent role (subset of admin RBAC) sees only assigned learners: risk queue, progress, last activity, contact log; agent assignment model added (agent ↔ learners); playbook updated to console-first SOPs
- **Signed:** 2026-07-20 — `agent_learners` + `requireConsoleRole`; scoped risk/users; Admin Cohorts UI; playbook console-first

### S10-05 — Assisted / group registration for agents

- **Epic:** E-31
- **Status:** done
- **Owner:** Backend + Frontend
- **Size:** M
- **Priority:** P1
- **Due:** Day 10
- **Depends on:** S10-04, S8-05
- **Spec refs:** ADR-002 (agent vouch); `registration_channel=field_agent` (enum exists); `identity_recovery_logs`; GA I-02 cooperative enrolment
- **Done when:** Agent console registers a learner (OTP to the learner's phone confirms ownership) and enrols them; batch flow handles a co-op list; consent captured per learner (S8-05); `identity_recovery_logs` written for agent-vouch recoveries; TC for assisted registration added
- **Signed:** 2026-07-20 — `/v1/console/assisted-register` (+ batch) + vouch + admin MSISDN patch; TC-27

### S10-06 — GRAN Tutor closed beta (RAG on lesson corpus)

- **Epic:** E-32
- **Status:** done
- **Owner:** Backend + Content
- **Size:** L
- **Priority:** P2
- **Due:** Day 11
- **Depends on:** S8-06, S9-10
- **Spec refs:** content-delivery.md (DB corpus); InboundKeywordHandler unknown-message path; kdpa-consent.md; learning-science tone rules
- **Done when:** Free-form WA questions from ≤10 opted-in beta users get answers grounded strictly in the published course corpus + the learner's progress; out-of-scope → HELP fallback; every Q/A logged for agronomist audit; kill switch env flag; beta consent recorded via ConsentLog
- **Signed:** 2026-07-20 — unknown→Tutor port; `TUTOR_BETA_*` kill switch; `tutor_beta` consent; `GET /admin/tutor/qa`

### Resumed Sprint 7 production track

These deferred tasks resume unchanged under their original IDs (see `wiki/sprints/sprint-7/tasks.md`); statuses tracked in INDEX:

| ID    | Title                                | Sprint 10 note                                                       |
| ----- | ------------------------------------ | -------------------------------------------------------------------- |
| S7-07 | Production channel cutover checklist | **done** — `production-channel-cutover.md` (execute at S7-08)        |
| S7-08 | Production deploy + smoke            | **done** — `production-deploy-smoke.md` + CI workflow + smoke script |
| S7-09 | Observability for pilot              | Supplement admin dashboards (S8-10, S9-04, S9-06)                    |
| S7-11 | Execute 10-farmer UAT (Gate 4)       | Scorecard TC-01–26 + new TCs from S9-11 suite                        |
| S7-12 | Soft launch 50 users + Day-1 metrics | Agents use cohort console (S10-04) from Day 1                        |

### S10-07 — Sprint 10 exit / pilot sign-off (subsumes S7-13)

- **Epic:** E-30
- **Status:** pending
- **Owner:** Integration / QA / Product / Field ops
- **Size:** S
- **Priority:** P1
- **Due:** Day 14
- **Depends on:** S10-03, S10-04, S7-11, S7-12
- **Spec refs:** `wiki/verification/sprint-exit-checklists/sprint-10-exit.md`; sprint-7-exit.md (Gate 4 rows)
- **Done when:** Checklist signed (covers Gate 4 + soft launch + new features); S7-13 closed by reference; pilot metrics review scheduled (Phase 2 gate); STATE handoff

---

## Out of scope (backlog)

- Consented readiness score / "GRAN score" (B-11) — needs pilot evidence + legal review
- Second vertical course (B-12), B2B verify API (B-13), voice/IVR (B-14)
- Tutor GA beyond 10-user beta — gated on beta audit results
- Multi-language (B-09) — unblocked by content studio, scheduled post-pilot

## Risks

| Risk                                    | Mitigation                                                           |
| --------------------------------------- | -------------------------------------------------------------------- |
| Media abuse / oversized uploads         | Size/type limits at ingest; retention rules from data-governance     |
| Tutor hallucination on agri advice      | Strict corpus grounding + fallback; agronomist audits every beta Q/A |
| Production track squeezes product track | Tracks parallel by design; UAT is the only join point                |
| Agent console scope creep               | Cohort read + register/enrol only; ops features stay in admin        |
