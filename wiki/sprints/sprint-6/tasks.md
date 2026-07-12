# Sprint 6 Tasks — Certification + Admin

**Sprint:** 6 (Weeks 13–14)  
**Goal:** Learners who meet **ADR-001 / certification-rules** eligibility receive a **PDF certificate** (WhatsApp / USSD My Certificates), with **public verify** by code. Minimal **admin** views for assignments and blocked-week remediation. Full Gate 4 UAT remains Sprint 7.

**Exit criteria (Sprint 6):** AS-09 — eligible learner gets PDF + `certificates` row + `gran_certificate_delivery_v1`. AS-09b — not eligible → remedial message, no cert. TC-17 — certificate eligibility path. Public `GET /certificates/verify/:code` returns name/course/date. USSD My Certificates lists issued certs.

## Spec reference guide

| Epic / area     | Primary specs                                                                                        |
| --------------- | ---------------------------------------------------------------------------------------------------- |
| Eligibility     | ADR-001; `wiki/content/avocado-farming/certification-rules.md`; progression-engine; AS-09 / AS-09b   |
| PDF + delivery  | PRD FR-07; `gran_certificate_delivery_v1`; WA-13                                                     |
| Public verify   | `wiki/architecture/api-spec.md`; GA-029 / OQ-17                                                      |
| USSD            | `wiki/ux/ussd-flows.md` (My Certificates); main menu option 5                                        |
| Schema          | `certificates` table (`prisma/schema.prisma`)                                                        |
| Admin (minimal) | `wiki/architecture/api-spec.md` admin section; assignment DONE flags; blocked-week notify from S5-03 |
| Reuse           | Quiz attempts, assignment DONE, lesson confirms from Sprint 4–5; outbox + Meta/SMS                   |

---

## Provider dependencies

| Capability         | Sprint 6 (now)                        | Blocked on / notes                                     |
| ------------------ | ------------------------------------- | ------------------------------------------------------ |
| Eligibility engine | **Implement**                         | Data from S4–S5                                        |
| PDF generation     | **Implement** (pdfkit or equivalent)  | S3 optional; local/dev filesystem OK                   |
| Cert WA template   | **Outbox + Meta (or SMS/dev log)**    | Submit `gran_certificate_delivery_v1` with Meta pack   |
| Public verify      | **Implement** (rate-limit later)      | No auth                                                |
| Full admin CMS UI  | **API-first**; Next.js admin deferred | S0-28 still pending — REST + thin HTML/JSON ok for MVP |
| Gate 4 UAT (≥95%)  | **Out of scope**                      | Sprint 7                                               |

---

## Implementation order (recommended)

```
S6-01 INDEX + exit stub
  → S6-02 CertificateRepository
  → S6-03 CertificationEligibilityService (ADR-001 rules)
  → S6-04 PDF generator + storage port (local/S3)
  → S6-05 Issue certificate + gran_certificate_delivery_v1 notify
  → S6-06 GET /certificates/verify/:code (public)
  → S6-07 Authenticated list + POST generate / eligibility check
  → S6-08 USSD My Certificates + main menu option 5
  → S6-09 Keyword CERT
  → S6-10 Admin: list assignment submissions (read)
  → S6-11 Admin: blocked-week / remediation notify hook
  → S6-12 Admin: lesson publish + quiz question patch (minimal CRUD)
  → S6-13 Tests AS-09 / AS-09b / TC-17 + npm run test:cert
  → S6-14 Sprint 6 exit checklist
```

**Parallel (Meta):** Submit `gran_certificate_delivery_v1` with remaining template pack.

**Parallel (content):** Lesson bodies 160–300 words (GA-003) — not a Sprint 6 blocker for cert engine tests (use fixtures).

---

### S6-01 — Register Sprint 6 tasks in INDEX

- **Epic:** E-19
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 1
- **Spec refs:** `wiki/sprints/sprint-6/tasks.md`
- **Done when:** All S6-xx rows in `wiki/tasks/INDEX.md`; STATE.md next actions updated; `sprint-6-exit.md` stub exists
- **Signed:** 2026-07-12 — tasks registered

### S6-02 — CertificateRepository (`packages/gran`)

- **Epic:** E-19
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 2
- **Depends on:** S6-01, S0-39
- **Spec refs:** `prisma/schema.prisma` Certificate; database-schema.md
- **Done when:** `findByCode`, `findByUserCourse`, `create` (unique user+course); unit tests
- **Signed:** 2026-07-12 — `CertificateRepository`

### S6-03 — CertificationEligibilityService (ADR-001)

- **Epic:** E-19
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 3
- **Depends on:** S6-02, S5-02, S5-12, S4-02
- **Spec refs:** ADR-001; certification-rules.md; progression-engine
- **Done when:** Evaluates delivered≥50, quizzes attempted=10, weeks passed≥7, assignments≥7, confirms≥40; returns structured pass/fail reasons; unit tests
- **Signed:** 2026-07-12 — ADR-001 thresholds + `evaluate()`

### S6-04 — PDF generator + storage port

- **Epic:** E-19
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 4
- **Depends on:** S6-03
- **Spec refs:** FR-07; KDPA disclaimer on PDF
- **Done when:** Generates PDF (name, course, date, code, platform-training disclaimer); `CertificateStorage` port with local filesystem default + S3-ready adapter; unit/smoke test
- **Signed:** 2026-07-12 — `generateCertificatePdf` + `LocalCertificateStorage` / S3 stub

### S6-05 — Issue certificate + delivery notify

- **Epic:** E-19
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 5
- **Depends on:** S6-04, S4-04
- **Spec refs:** AS-09 / AS-09b; `gran_certificate_delivery_v1`
- **Done when:** `issueCertificate(userId, courseId)` is idempotent; on eligible → PDF + row + notify; on not eligible → remedial SMS/WA, no row; unit tests
- **Signed:** 2026-07-12 — `CertificateIssueService` + `issueCertificateAndNotify`

### S6-06 — Public verify `GET /certificates/verify/:code`

- **Epic:** E-19
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 6
- **Depends on:** S6-02
- **Spec refs:** api-spec.md; OQ-17
- **Done when:** Public endpoint returns name, course title, issuedAt (no extra PII); 404 unknown code; documented in OpenAPI stub
- **Signed:** 2026-07-12 — `GET /v1/certificates/verify/:code` + OpenAPI + tests

### S6-07 — Authenticated cert list + generate

- **Epic:** E-19
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 6
- **Depends on:** S6-05
- **Spec refs:** api-spec.md `/certificates/*`
- **Done when:** `GET /v1/certificates` (JWT) lists user certs; `POST /v1/certificates/generate` runs eligibility + issue; admin/manual trigger supported
- **Signed:** 2026-07-12 — list + generate routes; 422 not_eligible; OpenAPI

### S6-08 — USSD My Certificates + menu option 5

- **Epic:** E-19
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 7
- **Depends on:** S6-02, S3-08
- **Spec refs:** ussd-flows.md; KDPA disclaimer line
- **Done when:** Menu option 5 shows issued cert code + dial hint / verify message; empty state when none; ≤182 chars
- **Signed:** 2026-07-12 — `CertificatesUssdHandler` + menu option 5

### S6-09 — Keyword CERT

- **Epic:** E-19
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 7
- **Depends on:** S6-05, S3-12
- **Spec refs:** keyword parser; FR-07
- **Done when:** `CERT` returns status (eligible/issued/not yet) + dial `*384#` hint; no longer deferred stub
- **Signed:** 2026-07-12 — `CertKeywordPort` + formatCertKeywordReply

### S6-10 — Admin: assignment submissions list

- **Epic:** E-20
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P2
- **Due:** Day 8
- **Depends on:** S5-12
- **Spec refs:** api-spec.md admin
- **Done when:** `GET /v1/admin/assignments` lists submitted DONE by week (JWT admin or dispatch-key pattern); filter by course/week
- **Signed:** 2026-07-12 — `GET /admin/assignments` + filters

### S6-11 — Admin: blocked-week remediation notify

- **Epic:** E-20
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P2
- **Due:** Day 9
- **Depends on:** S5-03
- **Spec refs:** TC-09; progression-engine
- **Done when:** Endpoint or job lists learners blocked on week (2 fails); can send staff/learner notify stub; unit tests
- **Signed:** 2026-07-12 — list/notify + USSD `onWeekBlocked` stub outbox

### S6-12 — Admin: minimal lesson/quiz content patch

- **Epic:** E-20
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P2
- **Due:** Day 10
- **Depends on:** S3-10, S0-43
- **Spec refs:** api-spec.md `/admin/lessons`, `/admin/quizzes`
- **Done when:** PATCH lesson body/title + publish; PATCH quiz question options; reuses publish validation
- **Signed:** 2026-07-12 — PATCH/publish lessons + PATCH quiz questions

### S6-13 — Tests AS-09 / AS-09b / TC-17 + `test:cert`

- **Epic:** E-19
- **Status:** done
- **Owner:** Integration / QA
- **Size:** M
- **Priority:** P1
- **Due:** Day 11
- **Depends on:** S6-05, S6-06, S6-08
- **Spec refs:** acceptance-criteria AS-09; ussd-test-scenarios TC-17
- **Done when:** `npm run test:cert` covers eligibility math, issue/remedial, verify endpoint; documented in runbook
- **Signed:** 2026-07-12 — `npm run test:cert` 41 passed; runbook section

### S6-14 — Sprint 6 exit checklist

- **Epic:** E-19
- **Status:** done
- **Owner:** Integration / QA
- **Size:** S
- **Priority:** P1
- **Due:** Day 12
- **Depends on:** S6-13
- **Spec refs:** `wiki/verification/sprint-exit-checklists/sprint-6-exit.md`
- **Done when:** Checklist signed; STATE.md handoff; note Gate 4 UAT deferred to Sprint 7
- **Signed:** 2026-07-12 — exit checklist; Gate 4 UAT → Sprint 7

---

## Out of scope (Sprint 7+)

- Gate 4 UAT ≥95% scenario pass (Sprint 7)
- Full Next.js admin SPA (S0-28)
- Photo/voice assignment proof (Phase 2)
- Cedric credit scoring from cert

## Risks

| Risk                          | Mitigation                                                  |
| ----------------------------- | ----------------------------------------------------------- |
| S3 not provisioned (S0-11)    | Local storage adapter; S3 behind env flag                   |
| Meta cert template unapproved | SMS fallback with verify URL / dial hint                    |
| Stub quiz content             | Eligibility tests use fixtures; content workstream parallel |

## Sprint 6 → Sprint 7 handoff

Sprint 7 runs **E2E / UAT / Gate 4**, production deploy, and 50-user soft launch. Requires working cert issue + verify + USSD path from Sprint 6.
