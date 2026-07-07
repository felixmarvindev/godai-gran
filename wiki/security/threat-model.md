# Threat Model — Godai / GRAN (v1)

**Date:** 2026-07-07  
**Scope:** Phase 1 GRAN pilot (50 users); channels USSD, WhatsApp, SMS; admin CMS  
**Method:** STRIDE-lite aligned to MSISDN-first identity

---

## Assets

| Asset                        | Sensitivity    | Owner module    |
| ---------------------------- | -------------- | --------------- |
| MSISDN + session state       | High           | platform-kernel |
| National ID                  | Critical (PII) | platform-kernel |
| Lesson/quiz content          | Medium         | gran            |
| Certificate PDF + code       | High           | gran            |
| M-Pesa credentials (Phase 2) | Critical       | cedric          |
| Provider API keys            | Critical       | channels        |
| Admin JWT                    | High           | admin-api       |

---

## Trust boundaries

```
[User feature phone] ←→ [Telco / Meta] ←→ [Godai API + channels]
                                              ↓
                                    [Postgres / Redis / S3]
[Admin browser] ←→ [Godai Admin API]
[Field agent] ←→ [USSD / assisted reg]
```

**Untrusted:** all inbound webhooks, user USSD input, WhatsApp messages, public cert verify API.

---

## Threats & mitigations

### T-01 MSISDN spoofing / session hijack

|                 |                                                                                                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Risk**        | Attacker registers or acts as another user's MSISDN                                                                                                                |
| **Likelihood**  | Medium (USSD bound to telco session; WA less so)                                                                                                                   |
| **Impact**      | High — progress theft, cert fraud                                                                                                                                  |
| **Mitigations** | OTP on registration (same MSISDN); USSD session tied to telco `sessionId`; do not trust client-supplied MSISDN on REST without OTP; webhook signature verification |
| **Residual**    | Shared household phone — one owner per MSISDN (OQ-15)                                                                                                              |

### T-02 SIM swap account takeover

|                |                                                                                                                                  |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Risk**       | New SIM holder accesses victim's learning account                                                                                |
| **Mitigation** | MSISDN change requires field-agent vouch + admin (ADR-002); `msisdn_history` audit; optional re-OTP on sensitive actions Phase 2 |
| **Owner**      | platform-kernel                                                                                                                  |

### T-03 USSD gateway impersonation

|                |                                                                                                                      |
| -------------- | -------------------------------------------------------------------------------------------------------------------- |
| **Risk**       | Fake webhook posts to Godai API                                                                                      |
| **Mitigation** | HMAC signature verify (AT); IP allowlist where available; `webhook_events` idempotency; reject timestamp >5 min skew |
| **Spec**       | [ADR-005](../adr/ADR-005-channel-abstraction.md)                                                                     |

### T-04 Quiz answer replay

|                |                                                                                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Risk**       | Re-submit captured answers for higher score                                                                                                                   |
| **Mitigation** | One active attempt per user+quiz+attempt_number; server-side scoring only; idempotent `POST /quiz-attempts` with attempt token; max 2 attempts enforced in DB |
| **Owner**      | gran                                                                                                                                                          |

### T-05 Certificate forgery

|                |                                                                                                                                                                                      |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Risk**       | Fake PDF or guessable cert codes                                                                                                                                                     |
| **Mitigation** | `certificate_code` = cryptographically random (≥128-bit entropy); public verify API returns limited fields; PDF includes QR → verify URL; Phase 1: HMAC-signed payload in QR (OQ-23) |
| **Owner**      | gran                                                                                                                                                                                 |

### T-06 Assignment honor-system fraud

|                |                                                                                                |
| -------------- | ---------------------------------------------------------------------------------------------- |
| **Risk**       | Users reply DONE without completing work                                                       |
| **Mitigation** | Accepted for pilot (OQ-16); log channel + timestamp; rate-limit; revisit proof uploads Phase 2 |
| **Owner**      | gran                                                                                           |

### T-07 Admin panel compromise

|                |                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------ |
| **Risk**       | Stolen admin JWT → mass data export or content tampering                                                           |
| **Mitigation** | Short JWT TTL (1h); HTTPS only; RBAC (admin vs content-editor); `audit_events` on all admin mutations; MFA Phase 2 |
| **Owner**      | admin-api                                                                                                          |

### T-08 PII leakage in logs

|                |                                                                                                             |
| -------------- | ----------------------------------------------------------------------------------------------------------- |
| **Risk**       | National ID, OTP, message body in CloudWatch                                                                |
| **Mitigation** | Structured logging policy — no PII in prod logs; see [data-governance.md](../operations/data-governance.md) |
| **Owner**      | all packages                                                                                                |

### T-09 SMS bombing / cost abuse

|                |                                                                                              |
| -------------- | -------------------------------------------------------------------------------------------- |
| **Risk**       | Attacker triggers mass OTP or notifications                                                  |
| **Mitigation** | Rate limit OTP: 3/hour per MSISDN; rate limit public APIs; BullMQ rate limiter on bulk queue |
| **Owner**      | channels                                                                                     |

### T-10 Agro-shop POS integrity (Phase 2)

|                |                                                                                |
| -------------- | ------------------------------------------------------------------------------ |
| **Risk**       | Inflated sales for credit eligibility                                          |
| **Mitigation** | Deferred Phase 2; event-sourced transactions; Cedric reads SME Ops events only |
| **Owner**      | sme-ops                                                                        |

---

## Security requirements (Phase 1)

- [ ] All webhooks verify provider signatures
- [ ] TLS 1.2+ everywhere; HSTS on admin
- [ ] National ID encrypted at rest (AES-256-GCM, KMS-managed key)
- [ ] Secrets in AWS Secrets Manager only
- [ ] `audit_events` append-only for cert issue and admin MSISDN change
- [ ] Dependabot + npm audit in CI; block critical CVEs
- [ ] KDPA DPIA signed before pilot (S0-46)

---

## Review cadence

- **Pilot launch:** full review
- **Phase 2 (Cedric/finance):** mandatory re-review before M-Pesa
