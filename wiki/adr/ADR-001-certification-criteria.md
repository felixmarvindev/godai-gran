# ADR-001: Certification Eligibility Criteria

**Date:** 2026-07-04  
**Status:** accepted

## Context

Gap analysis GA-001 found conflicting certification rules across PRD, acceptance tests, BRAIN, and `certification-rules.md`. Stakeholders resolved OQ-13 on 2026-07-04.

## Decision

A learner earns the **GRAN Certified Avocado Farmer** certificate when **all** of the following are true:

1. **Course completion** — 10-week course finished (50 lessons delivered via scheduler)
2. **Quiz attempts** — All 10 weekly quizzes attempted (pass or fail)
3. **Quiz mastery** — At least **7 of 10 weeks passed** at the weekly pass mark (80%, i.e. 4/5 correct)
4. **Assignments** — At least **7 of 10** practical assignments submitted (reply `DONE` on WhatsApp)
5. **Lesson confirmations** — At least **40** lessons with `read_confirmed_at` logged (reply `1` or USSD confirm)

**Important:** "70%" in product copy means **7/10 weeks passed at 80%**, not an average score across all quiz attempts.

**Assignments (OQ-16):** Phase 1 uses honor-system `DONE` with no grader or proof. Fraud risk is accepted for the 50-user pilot; revisit in Phase 2.

Canonical doc: [content/avocado-farming/certification-rules.md](../content/avocado-farming/certification-rules.md)

## Consequences

**Positive:**

- Single rule set for cert engine, PRD, UAT, and CMS
- Clear implementable thresholds

**Negative:**

- Honor-system assignments weakens cert integrity and future Cedric credit signals
- 40 confirmation minimum adds tracking burden

## Alternatives considered

- **≥70% average quiz score** — rejected; conflates weekly pass/fail with aggregate percentage
- **No lesson confirmation minimum** — rejected; stakeholder chose ≥40 confirmations
- **Photo/voice assignment proof** — deferred to Phase 2 (OQ-16)
