# Data Governance — KDPA & PII

**Date:** 2026-07-07  
**Regulation:** Kenya Data Protection Act 2019  
**DPO:** TBD (assign before pilot — S0-46)

---

## PII classification

| Field                 | Table          | Class             | Encrypted at rest | In logs           | Retention            |
| --------------------- | -------------- | ----------------- | ----------------- | ----------------- | -------------------- |
| msisdn                | users          | PII-2             | No (indexed)      | Masked `+2547***` | Life of account + 2y |
| national_id           | users          | PII-1 (sensitive) | **Yes (KMS)**     | **Never**         | Life of account + 2y |
| full_name             | users          | PII-2             | No                | Masked            | Life of account + 2y |
| location IDs          | users          | PII-3             | No                | OK                | Life of account      |
| lesson/quiz responses | quiz_attempts  | PII-3             | No                | Aggregates only   | 5 years              |
| consent records       | consent_logs   | Legal             | No                | OK                | 7 years              |
| webhook payloads      | webhook_events | PII-3             | Hash only stored  | Never raw         | 90 days              |
| certificate code      | certificates   | Public identifier | No                | OK                | Permanent            |

**PII-1:** special category — highest protection  
**PII-2:** direct identifier  
**PII-3:** indirect / behavioral

---

## Lawful basis

| Processing              | Basis                                         |
| ----------------------- | --------------------------------------------- |
| Registration & learning | Consent (USSD screen 1 + `consent_logs`)      |
| OTP                     | Legitimate interest / contract                |
| Certification           | Contract / consent                            |
| Analytics (aggregated)  | Legitimate interest                           |
| Phase 2 credit (Cedric) | Explicit consent (`credit_data` consent type) |

---

## Encryption

| Layer               | Method                                        |
| ------------------- | --------------------------------------------- |
| Transit             | TLS 1.2+ (ALB, RDS, Redis in-transit)         |
| National ID at rest | AES-256-GCM, key in AWS KMS `alias/godai-pii` |
| S3 certificates     | SSE-S3 or SSE-KMS                             |
| S3 inbound media    | SSE-S3 or SSE-KMS (S10-02 assignment proof)   |
| Backups             | RDS encrypted snapshots                       |

---

## Data subject rights

| Right         | Implementation                                                        |
| ------------- | --------------------------------------------------------------------- |
| Access        | Admin export on request; 30-day SLA                                   |
| Rectification | `PATCH /users/:id` + admin                                            |
| Erasure       | Soft-delete `users.status=suspended`; hard-delete job after retention |
| Portability   | JSON export of enrolment + progress                                   |
| Objection     | Pause enrolment; stop notifications                                   |

**Erasure job:** monthly cron; anonymize MSISDN → `deleted_<uuid>`; retain cert verify hash only.

---

## Retention schedule

| Data                | Retention                   | Deletion method       |
| ------------------- | --------------------------- | --------------------- |
| Active user profile | While active                | —                     |
| Inactive user       | 2 years after last activity | Anonymize             |
| webhook_events      | 90 days                     | Hard delete           |
| media_assets        | 2 years after last activity | Delete object + row   |
| notification_dlq    | 30 days                     | Hard delete           |
| audit_events        | 7 years                     | Archive to S3 Glacier |
| lesson_logs         | 5 years                     | Anonymize user_id     |

---

## DPIA checklist (S0-46)

- [ ] DPO appointed
- [ ] Processing register documented
- [ ] Consent flow reviewed by legal
- [ ] Cross-border transfer assessment (AWS region: `af-south-1` preferred)
- [ ] Breach notification procedure (72h ODPC)
- [ ] Sub-processor list (AT, Meta, AWS)
- [ ] Field agent data handling training

---

## Agent / third-party access

- Production DB: no direct access; break-glass via IAM + audit
- Agents implement against anonymized seed data only
- No production MSISDNs in repos or test fixtures
