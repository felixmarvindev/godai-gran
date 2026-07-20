# API Specification

Base URL: `https://api.godai.africa/v1`

**OpenAPI 3.1 (machine-readable):** [wiki/api/godai-v1.yaml](../../api/godai-v1.yaml)  
**Standards:** [engineering-standards.md](./engineering-standards.md) — versioning, errors, pagination, correlation IDs

All endpoints return JSON unless webhook-specific.

## USSD & webhooks (provider-specific ingress)

All webhook handlers MUST be **idempotent**. Providers may retry on timeout or deliver duplicate events.

| Header / field      | Use                                                                    |
| ------------------- | ---------------------------------------------------------------------- |
| `Idempotency-Key`   | Client-supplied on mutating API calls                                  |
| Provider message ID | Stored in `webhook_events.idempotency_key` — skip if already processed |

| Method | Endpoint                         | Description                        |
| ------ | -------------------------------- | ---------------------------------- |
| POST   | `/webhooks/ussd/africas-talking` | AT USSD → normalized session event |
| POST   | `/webhooks/ussd/{vendor}`        | Future USSD providers              |
| POST   | `/webhooks/whatsapp/meta`        | Meta inbound messages              |
| POST   | `/webhooks/whatsapp/{vendor}`    | Future WA providers                |
| GET    | `/webhooks/whatsapp/meta`        | Meta verification challenge        |

## Auth & users

| Method | Endpoint                               | Description                                                                     |
| ------ | -------------------------------------- | ------------------------------------------------------------------------------- |
| POST   | `/auth/send-otp`                       | Send OTP to MSISDN                                                              |
| POST   | `/auth/verify-otp`                     | Verify OTP; return JWT                                                          |
| POST   | `/users/register`                      | Complete registration                                                           |
| GET    | `/users/:msisdn`                       | Profile by MSISDN — **S8-03:** access JWT; self or `role=admin` only            |
| GET    | `/admin/users`                         | Paginated learners list — **S8-09:** admin role; filter county/status/enrolment |
| GET    | `/admin/users/:id`                     | Learner drill-in (enrolment, progress, consents) — **S8-09**                    |
| GET    | `/admin/users/:id/consents`            | Consent ledger — **S8-05:** admin role                                          |
| POST   | `/admin/users/:id/consents/tutor-beta` | Opt learner into GRAN Tutor beta (≤10) — **S10-06**                             |
| GET    | `/admin/tutor/qa`                      | Agronomist audit of Tutor Q/A — **S10-06**                                      |
| PATCH  | `/admin/users/:id/notes`               | Agent / admin outreach notes — **S9-04**                                        |
| GET    | `/admin/risk-queue`                    | Ranked engagement risk triage — **S9-04**                                       |
| GET    | `/admin/risk-queue/export`             | Risk queue CSV export — **S9-04**                                               |
| PATCH  | `/users/:id`                           | Update profile (progressive profiling)                                          |
| PATCH  | `/users/:id/msisdn`                    | Admin — MSISDN change after agent vouch (see ADR-002)                           |

## Courses & lessons

| Method | Endpoint               | Description                                                    |
| ------ | ---------------------- | -------------------------------------------------------------- |
| GET    | `/courses`             | List **published** courses                                     |
| GET    | `/courses/:id/lessons` | Published lessons for course                                   |
| GET    | `/lessons/:id`         | Lesson body + ussd_screens from DB                             |
| POST   | `/enrolments`          | Enrol user                                                     |
| GET    | `/enrolments/:userId`  | Active enrolment & progress                                    |
| POST   | `/lesson-logs`         | Log delivery or read confirm (idempotent on user+lesson+event) |

## Quizzes

| Method | Endpoint                         | Description                       |
| ------ | -------------------------------- | --------------------------------- |
| GET    | `/quizzes/:courseId/:weekNumber` | Quiz for week                     |
| POST   | `/quiz-attempts`                 | Submit answers; score + pass/fail |
| GET    | `/quiz-attempts/:userId`         | All attempts                      |

## Notifications & certificates

| Method | Endpoint                     | Description                                                                                                                                                                         |
| ------ | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/notifications/send`        | Internal — trigger push                                                                                                                                                             |
| POST   | `/assignments/submit`        | Mark assignment DONE                                                                                                                                                                |
| POST   | `/certificates/generate`     | Generate if eligible                                                                                                                                                                |
| GET    | `/certificates/:userId`      | User certificates                                                                                                                                                                   |
| GET    | `/certificates/verify/:code` | **Public** — verify cert by code; rate-limited; returns name, course, date (no PII beyond name). Optional `?sig=&issued=` (S9-07 / OQ-23) → `signatureValid`. Optional `?source=api | page | qr`logged as`gran.certificate.verified` (S9-09) |

## Admin (JWT required)

| Method | Endpoint                               | Description                                                                                   |
| ------ | -------------------------------------- | --------------------------------------------------------------------------------------------- |
| CRUD   | `/admin/courses`                       | Course management                                                                             |
| CRUD   | `/admin/lessons`                       | Lesson content & schedule                                                                     |
| GET    | `/admin/lessons`                       | List lessons (week/status filters) — **S8-11**                                                |
| PATCH  | `/admin/lessons/:id`                   | Patch title/body (body change → draft)                                                        |
| POST   | `/admin/lessons/:id/publish`           | Publish draft → runtime delivery (word-count validation)                                      |
| POST   | `/admin/lessons/:id/expand`            | Content studio: expand stub → 160–300 word draft (LLM or deterministic) — **S8-12**           |
| GET    | `/admin/quizzes/questions`             | List quiz questions (week filter) — **S8-11**                                                 |
| POST   | `/admin/lessons/:id/preview`           | Preview USSD/WA render                                                                        |
| CRUD   | `/admin/channel-providers`             | Provider config & failover                                                                    |
| CRUD   | `/admin/message-templates`             | Logical → provider template map                                                               |
| CRUD   | `/admin/quizzes`                       | Quiz questions                                                                                |
| PATCH  | `/admin/quizzes/questions/:id`         | Patch quiz question prompt/options                                                            |
| POST   | `/admin/quizzes/weeks/:n/generate`     | Generate 5 MCQ candidates from week lessons (LLM/deterministic) — **S8-13**                   |
| GET    | `/admin/quizzes/weeks/:n/edit-rate`    | Expert edit rate for generated MCQs — **S8-13**                                               |
| GET    | `/admin/quizzes/blocked`               | Learners blocked after 2 quiz fails (TC-09)                                                   |
| POST   | `/admin/quizzes/blocked/notify`        | Re-send week-blocked / recap notify → outbox                                                  |
| POST   | `/admin/quizzes/blocked/unlock`        | Admin unlock supervised retest (S9-05)                                                        |
| GET    | `/admin/assignments`                   | Submitted DONE assignments (filter course/week)                                               |
| GET    | `/admin/users`                         | Paginated learners (filter county/status/enrolment) — **S8-09**                               |
| GET    | `/admin/users/:id`                     | Learner detail (enrolments, progress, consents) — **S8-09**                                   |
| POST   | `/admin/users/:id/consents/tutor-beta` | GRAN Tutor beta opt-in (`ConsentLog.tutor_beta`, ≤10) — **S10-06**                            |
| GET    | `/admin/tutor/qa`                      | Tutor Q/A audit log for agronomist review — **S10-06**                                        |
| PATCH  | `/admin/users/:id/notes`               | Agent / admin outreach notes — **S9-04**                                                      |
| GET    | `/admin/risk-queue`                    | Ranked engagement risk triage (default medium+high) — **S9-04**                               |
| GET    | `/admin/risk-queue/export`             | Risk queue CSV for field coordination — **S9-04**                                             |
| GET    | `/admin/unit-economics`                | Messages/learner, SMS-fallback %, USSD sessions, cost/active+certified — **S9-06**            |
| GET    | `/admin/certificate-verifications`     | Verify hit analytics by source/course/day (B-13 demand) — **S9-09**                           |
| GET    | `/admin/outbox`                        | Notification outbox list + status counts — **S8-10**                                          |
| GET    | `/admin/outbox/dlq`                    | DLQ list — **S8-10**                                                                          |
| POST   | `/admin/outbox/dlq/:id/retry`          | Idempotent DLQ retry (`dlq-retry:{id}`) — **S8-10**                                           |
| GET    | `/admin/reports/progress`              | Exportable progress report                                                                    |
| POST   | `/admin/notifications/broadcast`       | Bulk WhatsApp/SMS                                                                             |
| POST   | `/admin/lessons/dispatch`              | Manual lesson push (Gate 2; prod requires `x-lesson-dispatch-key`)                            |
| —      | `/admin/*` (all)                       | **S8-02:** Bearer access JWT with `role=admin` (from `users.user_type`); learner tokens → 403 |

## Health

| Method | Endpoint  | Description                   |
| ------ | --------- | ----------------------------- |
| GET    | `/health` | `{ status: "ok", timestamp }` |

## Versioning

- URL prefix `/v1`; breaking changes require `/v2`
- Deprecation: `Sunset` response header, 90-day minimum notice

## Error envelope

```json
{
  "error": {
    "code": "QUIZ_MAX_ATTEMPTS",
    "message": "Maximum quiz attempts reached",
    "correlationId": "uuid",
    "details": {}
  }
}
```

## Correlation ID

Clients may send `X-Correlation-Id` (UUID). Server generates one if missing; returned in errors and logs.

## Pagination (admin list endpoints)

`?cursor=<token>&limit=20` — max 100. Response: `{ data, nextCursor, hasMore }`.
