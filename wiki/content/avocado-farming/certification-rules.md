# Certification Rules — GRAN Avocado Farmer

> **CANONICAL** — sync [prd-phase1-mvp.md](../../product/prd-phase1-mvp.md) FR-07, [acceptance-criteria-phase1.md](../../verification/acceptance-criteria-phase1.md) AS-09, [BRAIN.md](../../../BRAIN.md), [ADR-001](../../adr/ADR-001-certification-criteria.md).

**Certificate:** GRAN Certified Avocado Farmer – Commercial Production & Market Readiness

## Requirements (all must be met)

1. Complete the 10-week course (50 lessons delivered)
2. Attempt all 10 weekly quizzes
3. Pass at least **7 of 10** weekly quizzes at **80%** (4/5 correct per week)
4. Submit at least **7 of 10** practical assignments (reply `DONE` on WhatsApp)
5. Confirm at least **40** lessons (`read_confirmed_at` logged via reply `1` or USSD)

**Note:** Product copy "70%" means **7/10 weeks passed**, not an average quiz score.

## Assignments (Phase 1 pilot)

Assignments are **self-reported** — user replies `DONE` with no photo, voice, or field-agent verification. Fraud risk accepted for pilot; see [ADR-001](../../adr/ADR-001-certification-criteria.md).

## Certificate delivery

- PDF includes: name, course title, completion date, unique verification code
- Delivered via WhatsApp (`gran_certificate_delivery_v1`); retrievable via USSD My Certificates
- Public verification: `GET /certificates/verify/:code` (see [api-spec.md](../../architecture/api-spec.md))

## Messages

**Graduation (eligible):** Congratulations! You have successfully completed the GRAN Avocado Farmer Training and earned your GRAN Certificate.

**Remedial (not eligible):** Thank you for completing GRAN Avocado Training. Review lessons and retake quizzes to qualify for certification.

**Weekly incentive:** Congratulations! You have completed Week [X]. Complete all quizzes and assignments to qualify for certification, market linkage opportunities and future GRAN programs.
