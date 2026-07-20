# Sprint 9 Tasks — Intelligence & Credential

**Sprint:** 9 (Weeks 19–20)
**Goal:** Put intelligence on the Sprint 8 pipes — engagement risk scoring with automated re-engagement (FR-08), adaptive remediation for blocked weeks, the unit-economics dashboard (EA-021), and upgrade the certificate into a verifiable credential (signed QR, verifier page, S3 storage). Finish all 50 lessons + 50 MCQs through the content studio.

**Source:** Next-evolution innovation analysis (2026-07-19) — Must #5/#6 completions + Should tier (QR cert, remediation). Roadmap slice: Days 30–60.

**Exit criteria (Sprint 9):** Risk score computed nightly for every active enrolment; 14-day re-engagement fires automatically; blocked learners receive recap → retest path; cost dashboard answers messages/learner and cost-per-certified-farmer; cert PDFs carry a signed QR resolving on a verifier page; GA-003 closed (no `--allow-short` anywhere); Sprint 9 exit checklist signed.

## Spec reference guide

| Epic / area        | Primary specs                                                                            |
| ------------------ | ---------------------------------------------------------------------------------------- |
| Risk / re-engage   | FR-08 (prd-phase1-mvp.md); `gran_reengagement_v1`; pilot-runbook dropout SOP             |
| Remediation        | TC-09; progression-engine fail-twice; `quiz_attempts` per-question data                  |
| Unit economics     | EA-021; revenue-model.md (TBD spreadsheet); `notification_outbox`; domain events (S8-08) |
| Credential         | OQ-23; `certificates.ts` verify endpoint; PDF generator; `S3CertificateStorage` stub     |
| Content completion | GA-003; S7-04/S7-05; content studio (S8-12/13)                                           |

---

## Implementation order (recommended)

```
S9-01 INDEX + exit stub
  → S9-02 Engagement risk score service + nightly job
  → S9-03 14-day re-engagement job (FR-08)
  → S9-04 Risk triage queue in admin
  → S9-05 Remediation recap → retest flow
  → S9-06 Unit-economics dashboard (EA-021)
  → S9-07 Signed QR certificate + verifier page (OQ-23)
  → S9-08 S3 certificate storage (replace stub)
  → S9-09 Certificate verification analytics
  → S9-10 Content completion — 50 lessons + 50 MCQs via studio
  → S9-11 Gate 5 automated suite (risk / remediation / credential)
  → S9-12 Sprint 9 exit checklist
```

**Parallel:** Content completion (S9-10) runs the whole sprint with the content team; credential track (S9-07–S9-09) is independent of the risk track (S9-02–S9-05).

---

### S9-01 — Register Sprint 9 tasks in INDEX

- **Epic:** E-28
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 1
- **Depends on:** S8-14
- **Spec refs:** next-evolution analysis (2026-07-19); roadmap.md
- **Done when:** `wiki/sprints/sprint-9/tasks.md` + exit stub exist; INDEX rows S9-01–S9-12
- **Signed:** 2026-07-19

### S9-02 — Engagement risk score service + nightly job

- **Epic:** E-28
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 3
- **Depends on:** S8-08, S4-05
- **Spec refs:** FR-08; lesson_logs confirmation lag; quiz_attempts fails; enrolments pause events; pilot-runbook targets (week-4 retention >50%)
- **Done when:** Rules-based `EngagementRiskService` scores every active enrolment (confirmation lag, quiz fails, days inactive, pause history) into low/medium/high; nightly scheduler job persists scores; thresholds documented and configurable; unit tests per rule
- **Signed:** 2026-07-19

### S9-03 — 14-day re-engagement job (FR-08)

- **Epic:** E-28
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 4
- **Depends on:** S9-02
- **Spec refs:** FR-08; `gran_reengagement_v1` template (exists, never sent); scan/fan-out pattern from S4-10/S5-09
- **Done when:** Learners inactive ≥14 days receive `gran_reengagement_v1` via WA/SMS router once per inactivity episode (idempotency key); paused/STOP users skipped; job covered by unit tests and wired into the cron
- **Signed:** 2026-07-19

### S9-04 — Risk triage queue in admin

- **Epic:** E-28
- **Status:** done
- **Owner:** Frontend + Backend
- **Size:** M
- **Priority:** P1
- **Due:** Day 6
- **Depends on:** S9-02, S8-09
- **Spec refs:** pilot-runbook Day-3/14/21 dropout SOP; field-agent-playbook L2 flow
- **Done when:** Admin view ranks at-risk learners (score, last activity, county, agent notes column); CSV export for field coordination; SOP doc updated to reference the queue instead of manual pulls

### S9-05 — Remediation recap → retest flow

- **Epic:** E-28
- **Status:** done
- **Owner:** Backend Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 8
- **Depends on:** S8-06, S8-07
- **Spec refs:** TC-09; progression-engine fail-twice block; `quiz_attempts` (which questions missed); QuizService `OnWeekBlocked`
- **Done when:** On week block: learner receives a recap message pointing at the lessons behind their missed questions; re-reading (confirm) the recap lessons unlocks one supervised retest attempt; pass unblocks the week; USSD + WA paths tested; admin can trigger/override

### S9-06 — Unit-economics dashboard (EA-021)

- **Epic:** E-26
- **Status:** done
- **Owner:** Backend + Frontend
- **Size:** M
- **Priority:** P1
- **Due:** Day 9
- **Depends on:** S8-08, S8-10
- **Spec refs:** EA-021; revenue-model.md (unit economics TBD); quotation-reference.md channel rates
- **Done when:** Admin dashboard reports messages per learner (by channel), SMS-fallback share, USSD sessions, reminder volume, and computed cost per active learner + per certified farmer using configurable channel rates; figures exported to `wiki/commercial/` for the revenue model

### S9-07 — Signed QR certificate + verifier page (OQ-23)

- **Epic:** E-29
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 9
- **Depends on:** S6-04, S6-06
- **Spec refs:** OQ-23; `GET /v1/certificates/verify/:code`; competitive-landscape moat hypothesis
- **Done when:** Cert PDF embeds a QR encoding a signed verify URL (HMAC/Ed25519 over code + issue data so tampering is detectable offline); public verifier page renders holder/course/issue date + validity; OQ-23 marked resolved in open-questions.md
- **Signed:** 2026-07-20 — HMAC QR + `/verify/[code]` + `signatureValid`; OQ-23 resolved

### S9-08 — S3 certificate storage (replace stub)

- **Epic:** E-29
- **Status:** done
- **Owner:** Backend / DevOps
- **Size:** S
- **Priority:** P1
- **Due:** Day 10
- **Depends on:** S9-07, S0-11
- **Spec refs:** `packages/gran/src/certificate-storage.ts` (put throws); infrastructure.md; CERT_STORAGE env
- **Done when:** `S3CertificateStorage` implemented (S3/compatible; local fallback for dev); existing local certs migratable; issue + fetch integration test green against MinIO or staging bucket
- **Signed:** 2026-07-20 — S3/MinIO put+get; migrate script; docker compose `--profile certs`

### S9-09 — Certificate verification analytics

- **Epic:** E-29
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P2
- **Due:** Day 11
- **Depends on:** S9-07, S8-08
- **Spec refs:** domain-events.md; revenue-model cert economic value hypotheses
- **Done when:** Every verify hit (API/page/QR) is persisted as an event with source; admin dashboard shows verification counts per cert/course over time — the demand signal for B2B verify (B-13)
- **Signed:** 2026-07-20 — `gran.certificate.verified` + `/admin/certificate-verifications` + admin `/verifications`

### S9-10 — Content completion — 50 lessons + 50 MCQs via studio

- **Epic:** E-27
- **Status:** in_progress
- **Owner:** Content + Backend
- **Size:** XL
- **Priority:** P1
- **Due:** Day 12
- **Depends on:** S8-12, S8-13
- **Spec refs:** GA-003; S7-04/S7-05; learning-science 160–300 words; agronomist review gate
- **Done when:** All 50 lessons published at 160–300 words and all 10 quizzes have 5 reviewed MCQs, produced through the studio with agronomist sign-off per week; `--allow-short` unused anywhere; S7-04/S7-05 closed in INDEX
- **Progress (2026-07-20):** All 50 lessons published at 160–300 (W3–10 studio-expanded); W1–10 MCQ banks in wiki + seed. **Blocked on agronomist per-week sign-off** before closing S7-04/05 and retiring `--allow-short`.

### S9-11 — Gate 5 automated suite (risk / remediation / credential)

- **Epic:** E-28
- **Status:** done
- **Owner:** QA / Integration
- **Size:** M
- **Priority:** P1
- **Due:** Day 13
- **Depends on:** S9-03, S9-05, S9-07
- **Spec refs:** test-strategy.md; Gates 1–4 suite patterns
- **Done when:** `npm run test:evolution` (documented alias) covers: risk score transitions, 14-day re-engagement idempotency, block → recap → retest → unblock, QR signature verify (valid + tampered); green in CI
- **Signed:** 2026-07-20 — `npm run test:evolution` / `test:gate5` + `gate5.evolution.test.ts`

### S9-12 — Sprint 9 exit checklist

- **Epic:** E-28
- **Status:** done
- **Owner:** Integration / QA / Product
- **Size:** S
- **Priority:** P1
- **Due:** Day 14
- **Depends on:** S9-02–S9-11
- **Spec refs:** `wiki/verification/sprint-exit-checklists/sprint-9-exit.md`
- **Done when:** Checklist signed; GA-003 closure recorded in STATE; Sprint 10 (pilot superpowers + resumed production track) scoped
- **Signed:** 2026-07-20 — engineering exit; GA-003 agronomist carry to Sprint 10; Sprint 10 already scoped

---

## Out of scope (Sprint 10 / backlog)

- Photo/voice assignment proof, field-agent console, GRAN Tutor beta (Sprint 10)
- Production cutover / UAT / soft launch — resumed S7-07–S7-13 (Sprint 10)
- Readiness score, second vertical, Swahili, B2B verify API, voice/IVR (B-11–B-14)

## Risks

| Risk                                     | Mitigation                                                            |
| ---------------------------------------- | --------------------------------------------------------------------- |
| Agronomist review becomes the bottleneck | Weekly batches from Day 1; edit-rate data from S8 sets realistic pace |
| Risk rules misfire (spam re-engagement)  | Idempotency per episode; dry-run mode logging targets before enabling |
| QR signing key management                | Key in env/secrets manager; rotation note in environment-runbook      |
| Cost figures contested                   | Channel rates configurable; sources cited from quotation-reference.md |
