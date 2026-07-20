# Sprint 7 Tasks — QA, UAT, Pilot

**Sprint:** 7 (Weeks 15–16)  
**Goal:** Close **Gate 4** (≥95% USSD/WA scenarios pass; no open P1/P2), harden production deploy, and soft-launch **50 pilot farmers** per [pilot-runbook.md](../../operations/pilot-runbook.md).

**Exit criteria (Sprint 7):** Gate 4 UAT signed; production smoke green; pilot cohort onboarded (or scheduled with field agents); monitoring + support path live; Sprint 7 exit checklist signed.

## Spec reference guide

| Epic / area  | Primary specs                                                          |
| ------------ | ---------------------------------------------------------------------- |
| Gate 4 / UAT | `ussd-test-scenarios.md` TC-01–26; `test-strategy.md`; Gate 4 ≥95%     |
| Pilot        | `pilot-runbook.md`; `field-agent-playbook.md`; revenue grant-funded    |
| Content      | GA-003; lessons 160–300 words; quiz MCQ completeness                   |
| Channels     | Meta templates pack; AT production shortcode; `environment-runbook.md` |
| Deploy       | `cicd.md`; `Dockerfile`; VPS/staging → prod path                       |
| Cert (reuse) | Sprint 6 AS-09 / verify / USSD My Certificates — do not re-implement   |
| Reuse        | Gates 1–3 suites (`test:gate1`…`test:cert`); admin P2 from S6          |

---

## Provider / ops dependencies

| Capability              | Sprint 7 (now)                 | Blocked on / notes                         |
| ----------------------- | ------------------------------ | ------------------------------------------ |
| Meta WA templates       | **Submit + track approval**    | S0-22; SMS fallback remains until approved |
| AT production shortcode | **Configure + smoke**          | Sandbox proven in Sprint 2                 |
| Lesson content          | **Publish pilot-ready bodies** | GA-003 — pilot blocker for soft launch     |
| Production secrets      | **Wire Secrets Manager / env** | No secrets in git                          |
| 50-user soft launch     | **Execute after Gate 4**       | Murang'a + Kisii cohort                    |

---

## Implementation order (recommended)

```
S7-01 INDEX + exit stub
  → S7-02 Gate 4 UAT matrix + scorecard
  → S7-03 E2E critical-path suite (reg → enrol → lesson → quiz → cert)
  → S7-04 Content publish gate (lesson word counts / GA-003)
  → S7-05 Quiz MCQ content completeness check
  → S7-06 Meta WA template submission status
  → S7-07 AT + Meta production channel cutover checklist
  → S7-08 Production deploy + smoke
  → S7-09 Observability / pilot dashboards
  → S7-10 Field-agent dry-run + support MSISDN
  → S7-11 Execute 10-farmer UAT (Gate 4)
  → S7-12 Soft launch 50 users + Day-1 metrics
  → S7-13 Sprint 7 exit / Gate 4 sign-off
```

**Parallel:** Content (S7-04/05) and Meta submission (S7-06) while E2E matrix (S7-02/03) is authored.

---

### S7-01 — Register Sprint 7 tasks in INDEX

- **Epic:** E-21
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 1
- **Depends on:** S6-14
- **Spec refs:** roadmap.md; sprint-1-through-7/README.md
- **Done when:** `wiki/sprints/sprint-7/tasks.md` + exit stub exist; INDEX rows S7-01–S7-13
- **Signed:** 2026-07-12

### S7-02 — Gate 4 UAT matrix + scorecard

- **Epic:** E-21
- **Status:** done
- **Owner:** QA
- **Size:** M
- **Priority:** P1
- **Due:** Day 2
- **Depends on:** S7-01
- **Spec refs:** ussd-test-scenarios.md TC-01–26; Gate 4 ≥95%
- **Done when:** Scorecard lists every TC with owner, channel (USSD/WA/SMS), pass criteria, and blank result columns; stored under `wiki/verification/`
- **Signed:** 2026-07-12 — `wiki/verification/gate4-uat-scorecard.md`

### S7-03 — E2E critical-path automated suite

- **Epic:** E-21
- **Status:** done
- **Owner:** Integration
- **Size:** L
- **Priority:** P1
- **Due:** Day 4
- **Depends on:** S7-01; Gates 1–4 engine suites
- **Spec refs:** test-strategy.md critical paths
- **Done when:** `npm run test:e2e` (or documented alias) runs reg→enrol→lesson confirm→quiz→cert verify against seeded Postgres; documented in environment-runbook
- **Signed:** 2026-07-12 — `npm run test:e2e` 3 passed; `e2e.critical-path.integration.test.ts` + runbook

### S7-04 — Content publish gate (GA-003)

- **Epic:** E-22
- **Status:** pending
- **Owner:** Content / Backend
- **Size:** L
- **Priority:** P1
- **Due:** Day 6
- **Depends on:** S3-10; S7-01
- **Spec refs:** lesson-publish-validation; pilot-runbook pre-launch
- **Done when:** Pilot lessons meet 160–300 words (or explicit week-by-week waiver logged in STATE); publish without `--allow-short` for weeks cleared for UAT

### S7-05 — Quiz MCQ content completeness

- **Epic:** E-22
- **Status:** pending
- **Owner:** Content / Backend
- **Size:** M
- **Priority:** P1
- **Due:** Day 6
- **Depends on:** S0-43; S7-01
- **Spec refs:** GA-031; quiz seeds
- **Done when:** All 10 weeks have 5 questions × valid options with exactly one correct; UAT weeks signed by content lead

### S7-06 — Meta WA template submission tracking

- **Epic:** E-21
- **Status:** pending
- **Owner:** Integration / PM
- **Size:** M
- **Priority:** P1
- **Due:** Day 3
- **Depends on:** S0-22; template pack
- **Spec refs:** wiki/templates/whatsapp/README.md
- **Done when:** Submission status table (submitted / pending / approved / rejected) for all 12 templates in STATE or ops doc; runtime SMS fallback confirmed for unapproved

### S7-07 — Production channel cutover checklist

- **Epic:** E-21
- **Status:** done
- **Owner:** DevOps / Integration
- **Size:** M
- **Priority:** P1
- **Due:** Day 7
- **Depends on:** S2-13; S7-06 (in parallel OK)
- **Spec refs:** environment-runbook; vps-dev-tunnel; AT/Meta prod apps
- **Done when:** Checklist covers AT prod shortcode callback, Meta prod WABA/phone, SMS allowlist off in prod, webhook secrets; smoke commands documented
- **Signed:** 2026-07-20 — `wiki/operations/production-channel-cutover.md` (execute at S7-08)

### S7-08 — Production deploy + smoke

- **Epic:** E-21
- **Status:** done
- **Owner:** DevOps
- **Size:** L
- **Priority:** P1
- **Due:** Day 8
- **Depends on:** S7-07; S0-35
- **Spec refs:** cicd.md; Dockerfile; infrastructure.md
- **Done when:** Prod (or prod-like) deploy runbook executed once; `/health` 200; migrate applied; OTP/USSD/WA smoke from prod URLs recorded
- **Signed:** 2026-07-20 — `wiki/operations/production-deploy-smoke.md`; `npm run smoke:production`; `.github/workflows/deploy-production.yml`

### S7-09 — Observability for pilot

- **Epic:** E-21
- **Status:** deferred
- **Owner:** DevOps
- **Size:** M
- **Priority:** P1
- **Due:** Day 8
- **Depends on:** S7-08
- **Spec refs:** observability.md; pilot-runbook success metrics
- **Done when:** Dashboards or log queries cover registration, lesson delivery, quiz attempts, certs issued, outbox failures; alert contacts listed
- **Deferred:** 2026-07-12 — thin observability-only APIs superseded by Phase 2 full admin (S0-28); Grafana/alerts remain ops infra when prod resumes

### S7-10 — Field-agent dry-run + support MSISDN

- **Epic:** E-21
- **Status:** pending
- **Owner:** PM / Field ops
- **Size:** M
- **Priority:** P1
- **Due:** Day 9
- **Depends on:** S7-02
- **Spec refs:** field-agent-playbook.md; pilot-runbook
- **Done when:** Agents walk registration + enrol on sandbox/prod; support MSISDN published; escalation table confirmed

### S7-11 — Execute 10-farmer UAT (Gate 4)

- **Epic:** E-21
- **Status:** deferred
- **Owner:** QA + Field
- **Size:** XL
- **Priority:** P1
- **Due:** Day 11
- **Depends on:** S7-02, S7-03, S7-04 (UAT weeks), S7-07
- **Spec refs:** Gate 4; ussd-test-scenarios.md
- **Done when:** Scorecard ≥95% pass; zero open P1/P2; results attached to exit checklist
- **Deferred:** 2026-07-12 — field UAT deferred with production phase

### S7-12 — Soft launch 50 users + Day-1 metrics

- **Epic:** E-21
- **Status:** deferred
- **Owner:** PM + Field
- **Size:** L
- **Priority:** P1
- **Due:** Day 12
- **Depends on:** S7-11, S7-08, S7-10
- **Spec refs:** pilot-runbook.md
- **Done when:** ≥50 active enrolments (or 60 sign-ups with buffer plan); Day-1 lesson confirm rate logged; rollback path rehearsed
- **Deferred:** 2026-07-12 — soft launch deferred until prod + admin ready

### S7-13 — Sprint 7 exit / Gate 4 sign-off

- **Epic:** E-21
- **Status:** deferred
- **Owner:** Integration / QA / Product
- **Size:** S
- **Priority:** P1
- **Due:** Day 14
- **Depends on:** S7-11, S7-12
- **Spec refs:** `wiki/verification/sprint-exit-checklists/sprint-7-exit.md`
- **Done when:** Checklist signed; STATE handoff; Phase 2 gate note (pilot metrics review)
- **Deferred:** 2026-07-12 — exit/sign-off waits on resumed UAT + soft launch

---

## Out of scope (moved to Phase 2 track)

- ~~Full Next.js admin SPA (S0-28)~~ → **active Phase 2 track** after S7-03
- SME Ops / HIREDD / Cedric modules
- Photo/voice assignment proof
- Paid commercial packaging

## Risks

| Risk                        | Mitigation                                                      |
| --------------------------- | --------------------------------------------------------------- |
| Meta templates delayed      | SMS/USSD primary; keep outbox + dial hints                      |
| Content stubs block UAT     | Prioritize weeks 1–2 then rolling publish; log waivers in STATE |
| Prod AT shortcode delay     | UAT on sandbox with real SIMs (TC-20) where possible            |
| Field capacity for 50 users | Recruit 60; train agents early (S7-10 before S7-12)             |

## Sprint 7 → Phase 2 handoff

Phase 1 production stable + pilot metrics reviewed → SME Ops design sprint (roadmap Phase 2 gate).
