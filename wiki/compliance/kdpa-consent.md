# KDPA Compliance — Kenya Data Protection Act 2019

## Consent (USSD Screen 1)

```
Welcome to GRAN Learning
Powered by Godai
By continuing, you agree to our Terms & Data Policy.
1. Agree & Continue
2. Exit
```

Godai registration equivalent:

```
Godai collects your data to provide learning, jobs, farming and finance services.
1. Accept
2. Exit
```

On **Agree**, persist row in `consent_logs`:

| Field            | Value                                                               |
| ---------------- | ------------------------------------------------------------------- |
| `consent_type`   | `registration`                                                      |
| `policy_version` | Current published version (`CONSENT_POLICY_VERSION` = `2026-07-01`) |
| `channel`        | `ussd` \| `web` \| `field_agent`                                    |
| `granted_at`     | Timestamp                                                           |

**Implemented (S8-05):** `IdentityService.register` writes `registration` consent in the same DB transaction as user create; when `whatsappOptedIn` is true, also writes `whatsapp` consent. Admin ledger: `GET /v1/admin/users/:id/consents`.

**GRAN Tutor beta (S10-06):** Separate explicit opt-in via `POST /v1/admin/users/:id/consents/tutor-beta` writes `consent_type = tutor_beta` (≤10 concurrent users; kill switch `TUTOR_BETA_ENABLED`). Not bundled with registration.

## PII collected

| Field       | Purpose              | Retention                      |
| ----------- | -------------------- | ------------------------------ |
| Full name   | Identification       | Active account + policy period |
| National ID | KYC, reporting       | Encrypted; not in logs         |
| MSISDN      | Identity, delivery   | Active account                 |
| Location    | Targeting, reporting | Active account                 |

## Cross-module consent (Phase 2 — Cedric)

Before sharing GRAN learning data with lenders or Cedric finance module:

- Separate consent screen required (`consent_type = credit_data`)
- Not bundled with registration consent
- User must opt in explicitly before credit pre-qualification

## Technical controls

- National ID encrypted at rest
- No plain-text PII in application logs
- JWT for admin access
- Secrets in AWS Secrets Manager

## User rights

- Request data deletion — admin SOP: verify identity → export if required → soft-delete user + anonymize logs per retention policy
- Opt-out: STOP/PAUSE on WhatsApp
- API (Phase 1 admin): `POST /admin/users/:id/deletion-request`

## Certificate disclaimer

GRAN certificate is **platform-issued training completion**, not a government or HCDA regulatory license. Include on PDF and USSD My Certificates view.

## Sprint 0 deliverable

S0-46: Legal review checklist signed off.

## DPIA

Schedule Data Protection Impact Assessment before 50-user pilot — assigned in Sprint 0 legal tasks. Template: ODPC Kenya guidance.
