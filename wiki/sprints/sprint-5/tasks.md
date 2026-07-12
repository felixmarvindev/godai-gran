# Sprint 5 Tasks — Quiz + Progress

**Sprint:** 5 (Weeks 11–12)  
**Goal:** After **5 lessons in week N**, learners can take the **weekly quiz** (USSD primary; WA keyword/interactive where available), score correctly at **80% (4/5)**, unlock week N+1 (mastery gate), and see accurate **My Progress** on USSD.

**Exit criteria (Sprint 5 / Gate 3):** TC-06 — quiz unlock after 5 lessons delivered for the week. TC-07 — pass 4/5 advances week + pass template. TC-08 — fail then retake pass (max 2 attempts). TC-11 — My Progress matches DB. Gate 3 = scoring + mastery gate correct.

## Spec reference guide

| Epic / area         | Primary specs                                                                                        |
| ------------------- | ---------------------------------------------------------------------------------------------------- |
| Mastery / unlock    | `wiki/ux/progression-engine.md`; PRD FR-05; AS-06 / AS-07                                            |
| USSD quiz           | `wiki/ux/ussd-flows.md` (Quiz flow); TC-06–08                                                        |
| WA quiz             | `wiki/ux/whatsapp-templates.md` (`gran_quiz_*`); WA-08–11; keyword `QUIZ`                            |
| My Progress         | PRD FR-06; AS-10; TC-11; `wiki/ux/ussd-flows.md`                                                     |
| Schema              | `wiki/architecture/database-schema.md` (`quizzes`, `quiz_questions`, `quiz_attempts`, `assignments`) |
| Acceptance / Gate 3 | `wiki/verification/acceptance-criteria-phase1.md` (AS-06–07, AS-10); roadmap Gate 3                  |
| Reuse               | Sprint 4 delivery + confirm counts; main menu shell; outbox + Meta/SMS adapters; keyword handler     |

---

## Provider dependencies

| Capability                | Sprint 5 (now)                        | Blocked on / notes                                     |
| ------------------------- | ------------------------------------- | ------------------------------------------------------ |
| Quiz CRUD / attempts      | **Implement**                         | Seeds exist (S0-43); content stubs OK with allow-short |
| Unlock after 5 lessons    | **Implement**                         | Uses `lesson_logs` from Sprint 4                       |
| USSD quiz                 | **Implement**                         | Primary path for feature phones                        |
| WA interactive quiz       | **Implement or keyword QUIZ → USSD**  | Meta interactive may need approved templates (S0-22)   |
| Result / unlock templates | **Outbox + Meta (or SMS/dev log)**    | Same pattern as lesson templates                       |
| Assignment DONE           | **Minimal** (keyword → `assignments`) | Full admin workflows remain Sprint 6                   |
| Cert PDF / eligibility    | **Out of scope**                      | Sprint 6 (Gate 4)                                      |

---

## Implementation order (recommended)

```
S5-01 INDEX + exit stub
  → S5-02 Quiz + QuizAttempt repositories (packages/gran)
  → S5-03 QuizService (unlock, score, retake, advance week)
  → S5-04 Quiz unlock notify after 5th lesson of week
  → S5-05 Result templates pass/fail (+ unlock template)
  → S5-06 USSD quiz flow (5 MCQ, feedback, END)
  → S5-07 Main menu → Take Quiz
  → S5-08 WA / keyword QUIZ entry (or deep-link to USSD)
  → S5-09 3-day quiz reminder job
  → S5-10 My Progress service + USSD screen
  → S5-11 Main menu → My Progress
  → S5-12 Assignment DONE keyword → assignments.submitted
  → S5-13 Tests TC-06/07/08/11 + Gate 3
  → S5-14 Sprint 5 exit / Gate 3 sign-off
```

**Parallel (content):** Real MCQ copy for weeks 1–2 before pilot (GA-031 / OQ-08). Engineering can use seeded stubs.

**Parallel (Meta):** Submit `gran_quiz_*` templates with lesson pack (`wiki/templates/whatsapp/README.md`).

---

### S5-01 — Register Sprint 5 tasks in INDEX

- **Epic:** E-17
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 1
- **Spec refs:** `wiki/sprints/sprint-5/tasks.md`
- **Done when:** All S5-xx rows in `wiki/tasks/INDEX.md`; STATE.md next actions updated; `sprint-5-exit.md` stub exists

### S5-02 — Quiz + QuizAttempt repositories (`packages/gran`)

- **Epic:** E-17
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 2
- **Depends on:** S4-02, S0-43
- **Spec refs:** `wiki/architecture/database-schema.md` (`quizzes`, `quiz_questions`, `quiz_attempts`)
- **Done when:** Prisma-backed: `findQuizByCourseWeek`; `listQuestions`; `countAttempts`; `createAttempt`; unit tests
- **Signed:** 2026-07-12 — `QuizRepository` + `QuizAttemptRepository`

### S5-03 — QuizService (unlock, score, mastery gate)

- **Epic:** E-17
- **Status:** done
- **Owner:** Backend Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 4
- **Depends on:** S5-02
- **Spec refs:** `wiki/ux/progression-engine.md`; AS-06; AS-07
- **Done when:** Unlock when ≥5 lessons delivered for week N; score answers → pass ≥4/5; max 2 attempts; on pass advance `current_week` / unlock next lessons; on double fail leave week blocked + admin notify hook (TC-09 stub OK); unit tests
- **Signed:** 2026-07-12 — `QuizService` + `countDeliveredForWeek`

### S5-04 — Quiz unlock notification after 5th lesson

- **Epic:** E-17
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 5
- **Depends on:** S5-03, S4-04
- **Spec refs:** TC-06; WA-08; `gran_quiz_unlock_v1`
- **Done when:** After week’s 5th successful delivery (or confirm), enqueue unlock notify (WA template / SMS / outbox); idempotent per user+week; unit or integration test
- **Signed:** 2026-07-12 — `notifyQuizUnlock` + day-5 hook in `pushLessonToUser`

### S5-05 — Quiz result templates (pass / fail)

- **Epic:** E-17
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 5
- **Depends on:** S5-03, S4-08
- **Spec refs:** `gran_quiz_result_pass_v1`, `gran_quiz_result_fail_v1`; WA-10/11
- **Done when:** On attempt complete, send pass or fail template via outbox/Meta (dev log without credentials); includes score + retakes remaining on fail
- **Signed:** 2026-07-12 — `notifyQuizResult` (wire to USSD/WA submit in S5-06/S5-08)

### S5-06 — USSD quiz flow (5 MCQ)

- **Epic:** E-17
- **Status:** done
- **Owner:** Backend Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 7
- **Depends on:** S5-03, S3-08
- **Spec refs:** `wiki/ux/ussd-flows.md`; TC-07/08; ≤182 chars
- **Done when:** Intro → Q1–Q5 (numbered options) → per-question or end feedback → Pass/Fail END; respects attempts remaining; session state in Redis; unit tests
- **Signed:** 2026-07-12 — `QuizUssdHandler` + `createUssdQuizPort` (calls `notifyQuizResult`)

### S5-07 — Main menu → Take Quiz

- **Epic:** E-17
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 7
- **Depends on:** S5-06
- **Spec refs:** Main menu shell (S3-08)
- **Done when:** Menu option routes to quiz when unlocked; locked state shows clear “Available after 5 lessons” (or equivalent ≤182 chars)
- **Signed:** 2026-07-12 — main menu option 2 → quiz intro / locked message

### S5-08 — WA / keyword QUIZ entry

- **Epic:** E-17
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 8
- **Depends on:** S5-03, S3-12
- **Spec refs:** Keyword `QUIZ`; WA-09
- **Done when:** Inbound `QUIZ` starts quiz path (interactive WA if feasible, else reply with USSD dial hint + unlock status); does not break confirm `1` / STOP / HELP
- **Signed:** 2026-07-12 — `QUIZ` → unlock status + dial `*384#` (USSD-first)

### S5-09 — 3-day quiz reminder job

- **Epic:** E-17
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P2
- **Due:** Day 9
- **Depends on:** S5-04, S4-05
- **Spec refs:** `gran_quiz_reminder_v1`
- **Done when:** Scan unlocked-but-not-passed quizzes older than 3 days; skip paused / already passed / max attempts; fan-out reminder; unit tests
- **Signed:** 2026-07-12 — `remindQuizToUser` + cron `scan_quiz_reminders`; skips paused/passed/max attempts

### S5-10 — My Progress service + USSD screen

- **Epic:** E-18
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 9
- **Depends on:** S5-02, S4-02
- **Spec refs:** PRD FR-06; AS-10; TC-11
- **Done when:** Aggregates week, lessons delivered/confirmed, quizzes passed/attempts, assignments submitted; USSD screen(s) ≤182 chars; matches DB in tests
- **Signed:** 2026-07-12 — `ProgressService` + `ProgressUssdHandler`; PROGRESS keyword summary

### S5-11 — Main menu → My Progress

- **Epic:** E-18
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 9
- **Depends on:** S5-10
- **Spec refs:** `wiki/ux/ussd-flows.md`
- **Done when:** Menu option opens My Progress; back to menu works
- **Signed:** 2026-07-12 — main menu option 3

### S5-12 — Assignment DONE → `assignments.submitted`

- **Epic:** E-17
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 10
- **Depends on:** S3-12
- **Spec refs:** AS-08; progression-engine Assignments
- **Done when:** Keyword `DONE` marks current week assignment submitted (create row if needed); idempotent; SMS/WA ack; unit tests. (Admin remediation = Sprint 6.)
- **Signed:** 2026-07-12 — `AssignmentService` + `DONE` keyword → `assignments.submitted`

### S5-13 — Tests TC-06 / TC-07 / TC-08 / TC-11 + Gate 3

- **Epic:** E-17
- **Status:** done
- **Owner:** Integration / QA
- **Size:** M
- **Priority:** P1
- **Due:** Day 11
- **Depends on:** S5-07, S5-11, S5-05
- **Spec refs:** `wiki/verification/ussd-test-scenarios.md`; Gate 3
- **Done when:** Automated suite: unlock → pass advances week; fail+retake pass; My Progress accuracy; script `npm run test:quiz` (or `test:gate3`); documented in runbook
- **Signed:** 2026-07-12 — `npm run test:quiz` (32 tests); `gate3.integration.test.ts` + runbook

### S5-14 — Sprint 5 exit checklist + Gate 3 sign-off

- **Epic:** E-17
- **Status:** done
- **Owner:** Integration / QA
- **Size:** S
- **Priority:** P1
- **Due:** Day 12
- **Depends on:** S5-13
- **Spec refs:** `wiki/verification/sprint-exit-checklists/sprint-5-exit.md`
- **Done when:** Checklist signed; Gate 3 noted in STATE; STATE.md handoff updated
- **Signed:** 2026-07-12 — Gate 3 exit; `sprint-5-exit.md`; S5-09 deferred P2

---

## Out of scope (Sprint 6+)

- Certificate PDF + eligibility job (Sprint 6, Gate 4)
- Admin CMS quiz CRUD UI / dashboards
- TC-09 full admin remediation workflow (notify stub only in S5-03)
- TC-12 mid-registration resume (P2 backlog)
- Full 10-week real MCQ content (content workstream)

## Risks

| Risk                          | Mitigation                                            |
| ----------------------------- | ----------------------------------------------------- |
| Meta interactive quiz delayed | USSD-first; WA keyword redirects to `*384#`           |
| Stub quiz questions           | Seed placeholders; Gate 3 asserts scoring math        |
| Double-fail edge cases        | Unit matrix for attempts 1–2; admin notify = log/hook |

## Sprint 5 → Sprint 6 handoff

Sprint 6 picks up **certification eligibility + PDF**, assignment admin views, and admin CRUD. Requires quiz attempt history + assignment DONE flags from Sprint 5.
