# Stakeholder Input Log

Informal requirements captured outside formal PDFs. Agents: append new entries with date and source.

---

## 2026-06-28 — Izaq Kamau (WhatsApp)

**Farm Ops positioning — dual persona:**

1. **Farmer** — field operations
2. **Agro-Shop (input suppliers)** — positioned as a **POS system**

Embedded finance is especially viable for the **supplier** category (input credit at point of sale).

**Action:** Documented in `wiki/ecosystem/phase2-modules/sme-ops/`.

---

## 2026-07-04 — Stakeholder (planning session)

**Platform is not agri-only:**

- Support other SMEs: **kinyozi**, **salons**, and similar
- **Operations module is overall for all SMEs**, not just farms

**Action:** SME Ops umbrella module; Service Ops and Retail Ops vertical stubs; [sme-verticals-strategy.md](./sme-verticals-strategy.md).

---

## 2026-07-04 — Stakeholder (architecture direction)

**Scalable, provider-agnostic, dynamic-content platform:**

- **USSD, SMS, WhatsApp** — not tied to single providers (AT/Meta are Phase 1 defaults; architecture must support swap/failover)
- **Lessons from backend** — no static runtime content; CMS/PostgreSQL is source of truth
- **Formidable scalable expandable app** — queues, modular packages, config-driven expansion

**Action:** [provider-abstraction.md](../architecture/provider-abstraction.md), [content-delivery.md](../architecture/content-delivery.md), [scalability-and-expansion.md](../architecture/scalability-and-expansion.md); updated AGENTS.md and BRAIN.md.

---

## 2026-07-04 — Red-team gap analysis (agent audit)

**Findings requiring stakeholder decisions:**

- Certification criteria inconsistent across PRD, acceptance tests, and content rules (GA-001)
- North star "no internet" conflicts with WhatsApp-primary delivery (GA-002)
- Field agent role in pilot lacks operational spec (GA-008)
- No revenue model or competitive positioning documented (GA-009, GA-065)
- Cedric credit signals undefined; cross-module KDPA consent missing (GA-007, GA-010)

**Action:** Review [verification/gap-analysis-2026-07-04.md](../../verification/gap-analysis-2026-07-04.md); schedule decision session for OQ-13–OQ-20.

---

## 2026-07-04 — Stakeholder decision session (gap remediation)

**Certification (OQ-13):** 7/10 weeks @ 80%, ≥7/10 assignments, all quizzes attempted, ≥40 lesson confirmations. ADR-001.

**Channel (OQ-18):** WhatsApp-primary for opt-in; SMS fallback; USSD for registration, quiz, lesson pull.

**Assignments (OQ-16):** Honor-system DONE for pilot; fraud risk accepted (R-11).

**Revenue (OQ-20):** Grant funds 50-user pilot; no farmer fees; commercial model post-pilot.

**Identity (OQ-14/15):** One owner per MSISDN; field-agent vouch for SIM swap. ADR-002.

**Menu label (OQ-01):** Run Business (not Farm Better).

**Cert verify API (OQ-17):** Phase 1 public verify endpoint.

**Voice/IVR (OQ-19):** Deferred to Phase 2.

**Action:** Docs updated per [gap remediation plan](../../verification/gap-analysis-2026-07-04.md); see STATE.md decisions log.

---

## Template for new entries

```markdown
## YYYY-MM-DD — Name (channel)

**Topic:** ...

**Action:** ...
```
