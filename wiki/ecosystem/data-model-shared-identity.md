# Shared Identity & Progressive Profiling

## Primary identity

| Field                    | When collected           | Storage               |
| ------------------------ | ------------------------ | --------------------- |
| MSISDN                   | USSD session (automatic) | `users.msisdn` UNIQUE |
| Full name                | Registration screen 2    | `users.full_name`     |
| National ID              | Registration screen 3    | Encrypted             |
| County, Sub-county, Ward | Screens 4–6              | FK → locations        |
| User type                | Screen 7                 | ENUM                  |
| OTP verified             | Screen 9                 | `is_verified`         |

## Mandatory at registration (all modules)

- Personal: name, ID, phone, verification
- Location: county, subcounty, ward
- System: registration date, channel, language (default en)

## Progressive profiling (after registration)

Collected when user enters each module — **not** at registration.

| Module  | Future fields                                                  |
| ------- | -------------------------------------------------------------- |
| GRAN    | Education level, learning interests, progress, scores          |
| SME Ops | Business name, size, enterprise type, production records       |
| HIREDD  | Skills, qualifications, experience, certifications             |
| Cedric  | Business type, revenue band, transaction history, credit score |

## SME vertical routing (Phase 2)

Extend `user_type` or add `business_vertical` + `persona`:

| Value         | Routes to                |
| ------------- | ------------------------ |
| farmer        | GRAN + Farm Ops operator |
| agro_shop     | SME Ops supplier/POS     |
| salon_kinyozi | Service Ops operator     |
| retail_shop   | Retail Ops operator      |

## Cross-module user journey example

1. Register as Farmer (Phase 1)
2. Complete GRAN Avocado → certificate
3. Enter Farm Ops → log harvest (Phase 2)
4. Agro-shop POS records input sale linked to farmer MSISDN
5. Cedric offers input credit at POS
6. HIREDD suggests farm apprentice jobs
7. Mama Fresh lists harvest for sale

## Privacy (KDPA)

- Consent at registration screen 1
- Minimum data collection
- Deletion request process — see `wiki/compliance/kdpa-consent.md`

## Shared phone policy (Phase 1)

- **One registered owner per MSISDN** — first person to complete registration owns the account
- Other household members cannot register on the same SIM in pilot
- Sub-profiles under one MSISDN → Phase 2

See [ADR-002](../adr/ADR-002-identity-recovery.md).

## MSISDN change / SIM swap (Phase 1)

1. User visits field agent with National ID
2. Agent verifies name + ID match existing `users` record
3. Agent submits recovery request (admin UI or API)
4. Admin updates MSISDN → `msisdn_history` row; `identity_recovery_logs` audit trail
5. OTP sent to new MSISDN to confirm

**Not in Phase 1:** automated OTP-to-old-number flow; household sub-profiles.

## Agent-assisted registration

When OTP-to-same-SIM fails (shared phone, literacy):

- Field agent completes registration on behalf of farmer
- Set `registration_channel = field_agent`
- Agent attests identity via National ID in person
- See [field-agent-playbook.md](../operations/field-agent-playbook.md)
