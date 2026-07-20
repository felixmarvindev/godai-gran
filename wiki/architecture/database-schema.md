# Database Schema

PostgreSQL primary store. Redis for USSD session state only.

## Core tables

### users

| Column                           | Type               | Notes                                                   |
| -------------------------------- | ------------------ | ------------------------------------------------------- |
| id                               | UUID PK            |                                                         |
| msisdn                           | VARCHAR(15) UNIQUE | Primary identity                                        |
| national_id                      | VARCHAR(8)         | Encrypted at rest                                       |
| full_name                        | VARCHAR(100)       |                                                         |
| county_id, subcounty_id, ward_id | INT FK             | → locations                                             |
| user_type                        | ENUM               | smallholder, commercial, agri_youth, field_agent, admin |
| whatsapp_opted_in                | BOOLEAN            |                                                         |
| is_verified                      | BOOLEAN            | OTP                                                     |
| registration_channel             | ENUM               | ussd, web, field_agent                                  |
| status                           | ENUM               | active, paused, suspended                               |
| admin_notes                      | TEXT               | Field-agent / admin outreach notes — **S9-04**          |
| created_at                       | TIMESTAMP          |                                                         |

### locations

Counties, sub-counties, wards (seed: 47 counties, ~340 sub-counties, ~1,450 wards).

### courses

| Column           | Type           | Notes                                          |
| ---------------- | -------------- | ---------------------------------------------- |
| slug             | VARCHAR UNIQUE | e.g. `avocado-farming`                         |
| title            | VARCHAR(200)   |                                                |
| category         | VARCHAR(100)   | e.g. Horticulture                              |
| duration_weeks   | INT            | 10                                             |
| total_lessons    | INT            | 50                                             |
| lessons_per_week | INT            | 5                                              |
| pass_mark_pct    | DECIMAL        | 70 certification                               |
| min_assignments  | INT            | 7                                              |
| status           | ENUM           | draft, published, archived                     |
| vertical_id      | UUID FK        | → verticals (replaces loose `vertical` string) |

### verticals (ADR-007)

| Column           | Type           | Notes                  |
| ---------------- | -------------- | ---------------------- |
| id               | UUID PK        |                        |
| slug             | VARCHAR UNIQUE | farm-ops, salon-ops, … |
| name             | VARCHAR        | Display name           |
| active           | BOOLEAN        |                        |
| menu_config_json | JSONB          | USSD menu fragments    |
| created_at       | TIMESTAMP      |                        |

### business_profiles (ADR-007)

| Column                           | Type      | Notes                                   |
| -------------------------------- | --------- | --------------------------------------- |
| id                               | UUID PK   |                                         |
| user_id                          | UUID FK   | → users                                 |
| vertical_id                      | UUID FK   | → verticals                             |
| business_name                    | VARCHAR   |                                         |
| county_id, subcounty_id, ward_id | INT FK    | optional override                       |
| metadata_json                    | JSONB     | Vertical-specific fields (Zod per slug) |
| created_at, updated_at           | TIMESTAMP |                                         |

### lessons

| Column              | Type         | Notes                                    |
| ------------------- | ------------ | ---------------------------------------- |
| course_id           | UUID FK      |                                          |
| week_number         | INT          | 1–10                                     |
| lesson_number       | INT          | 1–50                                     |
| day_of_week         | INT          | 1=Mon … 5=Fri                            |
| vertical_id         | UUID FK      | → verticals (ADR-007)                    |
| title               | VARCHAR(200) |                                          |
| body_text           | TEXT         | 160–300 words — **runtime source**       |
| content_type        | ENUM         | text, audio, video (Phase 2 media)       |
| media_url           | VARCHAR      | S3 URL when content_type ≠ text          |
| ussd_screens        | JSONB        | Auto-chunked on CMS save                 |
| template_logical_id | VARCHAR(100) | e.g. lesson_delivery → message_templates |
| status              | ENUM         | draft, published, archived               |
| published_at        | TIMESTAMP    |                                          |
| version             | INT          | Increment on edit                        |

### channel_providers (provider abstraction)

| Column            | Type       | Notes                            |
| ----------------- | ---------- | -------------------------------- |
| id                | VARCHAR PK | e.g. africas_talking_ussd        |
| channel_type      | ENUM       | ussd, whatsapp, sms              |
| vendor            | VARCHAR    | africas_talking, meta, twilio, … |
| priority          | INT        | 1=primary, 2=failover            |
| region            | VARCHAR    | KE or *                          |
| config_secret_ref | VARCHAR    | AWS Secrets Manager key          |
| webhook_path      | VARCHAR    | /webhooks/ussd/africas-talking   |
| is_active         | BOOLEAN    |                                  |

### message_templates

| Column        | Type    | Notes                               |
| ------------- | ------- | ----------------------------------- |
| logical_name  | VARCHAR | gran_lesson_delivery                |
| provider_id   | FK      | → channel_providers                 |
| external_name | VARCHAR | gran_lesson_delivery_v1 (Meta name) |
| channel       | ENUM    | whatsapp, sms                       |
| body_pattern  | TEXT    |                                     |
| variables_map | JSONB   | {{1}} → field paths                 |

### delivery_attempts

| Column             | Type      | Notes                   |
| ------------------ | --------- | ----------------------- |
| user_id, lesson_id | FK        |                         |
| channel            | ENUM      |                         |
| provider_id        | FK        |                         |
| status             | ENUM      | sent, failed, delivered |
| attempted_at       | TIMESTAMP |                         |

### quizzes & quiz_questions

- One quiz per week per course; 5 questions
- options: JSONB array `{label, text, is_correct}`

### enrolments

| Column             | Type    | Notes                             |
| ------------------ | ------- | --------------------------------- |
| user_id, course_id | UUID FK |                                   |
| current_week       | INT     |                                   |
| current_lesson     | INT     | Next to deliver                   |
| status             | ENUM    | active, paused, completed, failed |

### lesson_logs

Delivery and read confirmation per user/lesson/channel.

### quiz_attempts

score, passed, attempt_number (max 2), channel.

### assignments

Per user/course/week; submitted when user replies DONE.

### certificates

pdf_url (S3), certificate_code (unique verifiable), issued_at.

### consent_logs

| Column         | Type      | Notes                                                              |
| -------------- | --------- | ------------------------------------------------------------------ |
| id             | UUID PK   |                                                                    |
| user_id        | UUID FK   |                                                                    |
| consent_type   | ENUM      | registration, whatsapp, credit_data (Phase 2), tutor_beta (S10-06) |
| policy_version | VARCHAR   | e.g. 2026-07-01                                                    |
| channel        | ENUM      | ussd, web, field_agent                                             |
| granted_at     | TIMESTAMP |                                                                    |

### msisdn_history

| Column     | Type        | Notes                   |
| ---------- | ----------- | ----------------------- |
| id         | UUID PK     |                         |
| user_id    | UUID FK     |                         |
| old_msisdn | VARCHAR(15) |                         |
| new_msisdn | VARCHAR(15) |                         |
| changed_by | UUID FK     | admin user              |
| reason     | VARCHAR     | sim_swap, correction, … |
| changed_at | TIMESTAMP   |                         |

### identity_recovery_logs

| Column      | Type      | Notes                             |
| ----------- | --------- | --------------------------------- |
| id          | UUID PK   |                                   |
| user_id     | UUID FK   |                                   |
| agent_id    | UUID FK   | field agent user                  |
| method      | ENUM      | field_agent_vouch, admin_override |
| verified_at | TIMESTAMP |                                   |

### webhook_events (idempotency)

| Column          | Type           | Notes                       |
| --------------- | -------------- | --------------------------- |
| id              | UUID PK        |                             |
| provider_id     | FK             | → channel_providers         |
| idempotency_key | VARCHAR UNIQUE | provider message/session id |
| event_type      | VARCHAR        |                             |
| processed_at    | TIMESTAMP      |                             |
| payload_hash    | VARCHAR        | optional dedup              |

### notification_outbox (ADR-005)

| Column          | Type           | Notes                 |
| --------------- | -------------- | --------------------- |
| id              | UUID PK        |                       |
| idempotency_key | VARCHAR UNIQUE | per msisdn+key        |
| msisdn          | VARCHAR(15)    |                       |
| channel         | ENUM           | ussd, whatsapp, sms   |
| body            | TEXT           |                       |
| template_id     | VARCHAR        | optional              |
| status          | ENUM           | pending, sent, failed |
| attempts        | INT            |                       |
| correlation_id  | UUID           |                       |
| created_at      | TIMESTAMP      |                       |

### notification_dlq (ADR-005)

| Column    | Type      | Notes        |
| --------- | --------- | ------------ |
| id        | UUID PK   |              |
| outbox_id | UUID FK   |              |
| error     | TEXT      | last failure |
| failed_at | TIMESTAMP |              |

### audit_events (append-only)

| Column         | Type      | Notes                                   |
| -------------- | --------- | --------------------------------------- |
| id             | UUID PK   |                                         |
| actor_id       | UUID      | user or admin                           |
| actor_type     | ENUM      | user, admin, system                     |
| action         | VARCHAR   | e.g. certificate.issued, msisdn.changed |
| resource_type  | VARCHAR   |                                         |
| resource_id    | UUID      |                                         |
| payload_json   | JSONB     | immutable snapshot                      |
| correlation_id | UUID      |                                         |
| created_at     | TIMESTAMP | no UPDATE/DELETE                        |

### engagement_risk_scores (S9-02)

Latest risk score per enrolment (`low` \| `medium` \| `high`), numeric `score`, `factors_json`, `signals_json`, `scored_at`. Unique on `enrolment_id`. See [engagement-risk.md](./engagement-risk.md).

### remediation_plans (S9-05)

One plan per `(user_id, quiz_id)` after week-block: `pending_recap` → `retest_unlocked` → `passed` \| `failed` \| `admin_cleared`. Stores missed question ids + recap lesson ids. `quiz_attempts.answers_json` supports missed-question derivation.

## Table count

**25 tables:** users, locations, verticals, business_profiles, courses, lessons, quizzes, quiz_questions, enrolments, lesson_logs, quiz_attempts, assignments, certificates, channel_providers, message_templates, delivery_attempts, consent_logs, msisdn_history, identity_recovery_logs, webhook_events, notification_outbox, notification_dlq, audit_events, engagement_risk_scores, remediation_plans.

## Indexes

- `users.msisdn`
- All `user_id` foreign keys
- `enrolments.status`
