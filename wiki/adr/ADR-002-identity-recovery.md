# ADR-002: Identity Recovery and Shared Phone Policy

**Date:** 2026-07-04  
**Status:** accepted

## Context

Gap analysis GA-005, GA-019, GA-020. Stakeholders resolved OQ-14 and OQ-15 on 2026-07-04.

## Decision

**Shared household phone (Phase 1):**

- One registered owner per MSISDN
- First person to complete registration owns the account
- Other household members are excluded for pilot — document as known limitation
- Sub-profiles under one MSISDN deferred to Phase 2

**SIM swap / MSISDN change (Phase 1):**

- Field agent verifies identity in person using National ID + name match
- Agent initiates recovery via admin or field-agent tool
- Admin executes `PATCH /users/:id` with new MSISDN; old MSISDN logged in `msisdn_history`
- `identity_recovery_logs` records agent_id, method (`field_agent_vouch`), timestamp

**OTP limitation:**

- USSD registration sends OTP to same SIM — does not work for shared-phone second user
- Agent-assisted registration (`registration_channel = field_agent`) is the pilot workaround

## Consequences

**Positive:**

- Recoverable accounts after SIM swap without rebuilding identity model
- Field agents have clear role in trust chain

**Negative:**

- Shared-phone households under-served in Phase 1
- Agent vouching requires training and fraud awareness

## Alternatives considered

- **Full MSISDN change flow (OTP to old + new)** — deferred; complex for feature-phone users
- **Sub-profiles per MSISDN** — deferred to Phase 2
- **Exclude SIM swap entirely** — rejected; too brittle for Kenyan market
