# Platform Kernel — Shared Services

**Date:** 2026-07-07  
**Package:** `packages/platform-kernel`  
**ADR:** [ADR-003](../adr/ADR-003-modular-monolith.md)

The platform kernel is the **only** module that owns cross-cutting identity, consent, notifications infrastructure, and audit. Domain modules (GRAN, future SME Ops) depend on kernel interfaces — never duplicate these tables.

---

## Owned data (tables)

| Table                  | Purpose                                        |
| ---------------------- | ---------------------------------------------- |
| users                  | MSISDN identity, profile, channel prefs        |
| locations              | Kenya admin geography                          |
| consent_logs           | KDPA consent records                           |
| msisdn_history         | SIM swap / correction audit                    |
| identity_recovery_logs | Field-agent vouch events                       |
| verticals              | Multi-vertical config (ADR-007)                |
| business_profiles      | Per-user business context (Phase 2 active use) |
| notification_outbox    | Transactional outbox for sends                 |
| notification_dlq       | Failed messages after max retries              |
| webhook_events         | Inbound idempotency                            |
| audit_events           | Append-only security/finance audit             |

Domain modules **read** `users` via kernel service; they do **not** write to `users` directly except through kernel APIs.

---

## Exposed services (in-process)

| Service               | Methods                                                | Consumers                      |
| --------------------- | ------------------------------------------------------ | ------------------------------ |
| `IdentityService`     | `getByMsisdn`, `register`, `changeMsisdn`, `verifyOtp` | gran, channels, admin          |
| `ConsentService`      | `record`, `hasConsent`                                 | gran, channels                 |
| `NotificationService` | `enqueue`, `getStatus`                                 | gran, scheduler                |
| `AuditService`        | `log`, `query`                                         | all modules                    |
| `VerticalService`     | `getBySlug`, `listActive`                              | gran, admin (Phase 2: sme-ops) |

---

## Events published

| Event                        | Payload                      | Consumers                 |
| ---------------------------- | ---------------------------- | ------------------------- |
| `kernel.user.registered`     | userId, msisdn, verticalId?  | gran (welcome), analytics |
| `kernel.user.msisdn_changed` | userId, oldMsisdn, newMsisdn | security alert            |
| `kernel.consent.granted`     | userId, consentType, version | gran                      |

See [domain-events.md](./domain-events.md).

---

## Events consumed

None in Phase 1 — kernel is upstream.

---

## Import rules

```
✅ gran → platform-kernel
✅ channels → platform-kernel
✅ scheduler → platform-kernel
❌ platform-kernel → gran
❌ gran → channels (use NotificationService only)
```

Enforce via `dependency-cruiser` in CI (S0-56).
