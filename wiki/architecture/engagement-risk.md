# Engagement risk scoring (S9-02)

Rules-based `EngagementRiskService` scores every **active** or **paused** enrolment into `low` | `medium` | `high`. Nightly cron (`RISK_CRON_ENABLED`, default `0 2 * * *` Africa/Nairobi) enqueues `score_engagement_risk` and persists to `engagement_risk_scores`.

## Signals

| Signal           | Source                                                             | Notes                                                |
| ---------------- | ------------------------------------------------------------------ | ---------------------------------------------------- |
| Confirmation lag | `lesson_logs` with `delivered_at` and null `read_confirmed_at`     | Days since oldest unconfirmed delivery               |
| Quiz fails       | `quiz_attempts.passed = false`                                     | Count of fails; blocked week = ≥2 fails never passed |
| Days inactive    | Max of confirm / deliver / quiz / assignment timestamps            | Falls back to `enrolments.created_at`                |
| Pause history    | `audit_events` action `enrolment.paused` + current `status=paused` | STOP keyword writes pause audit                      |

## Default thresholds (configurable via env)

| Env                                 | Default | Effect                                 |
| ----------------------------------- | ------- | -------------------------------------- |
| `RISK_CONFIRMATION_LAG_MEDIUM_DAYS` | 3       | Pilot Day-3 reminder band (+2 pts)     |
| `RISK_CONFIRMATION_LAG_HIGH_DAYS`   | 7       | Longer unconfirmed (+3 pts)            |
| `RISK_INACTIVE_MEDIUM_DAYS`         | 7       | Soft inactivity (+2 pts)               |
| `RISK_INACTIVE_HIGH_DAYS`           | 14      | FR-08 window; **forces high** (+4 pts) |
| `RISK_INACTIVE_CRITICAL_DAYS`       | 21      | Day-21 SOP (+5 pts)                    |
| `RISK_QUIZ_FAIL_MEDIUM`             | 1       | One fail (+1 pt)                       |
| `RISK_QUIZ_FAIL_HIGH`               | 2       | Two fails / blocked (+3 pts)           |
| `RISK_PAUSE_MEDIUM`                 | 1       | Paused or ≥1 pause event (+2 pts)      |
| `RISK_SCORE_MEDIUM_MIN`             | 2       | Numeric → medium                       |
| `RISK_SCORE_HIGH_MIN`               | 6       | Numeric → high                         |

Aligns with [pilot-runbook.md](../operations/pilot-runbook.md) Day 3 / 14 / 21 dropout SOP.

## Enable

```bash
RISK_CRON_ENABLED=true
QUEUE_BACKEND=redis
REDIS_URL=redis://localhost:6379
```

Apply migration: `npx prisma migrate deploy` (adds `engagement_risk_scores`).

## FR-08 re-engagement (S9-03)

When `RISK_CRON_ENABLED=true`, the same nightly tick also enqueues `scan_reengagement`. Eligible learners (active enrolment, not STOP/paused, inactive ≥14 days) receive `gran_reengagement_v1` once per inactivity episode (`reengagement:{userId}:{enrolmentId}:{episodeDate}:{channel}`).

## Admin risk triage (S9-04)

| Method | Endpoint                      | Description                                                              |
| ------ | ----------------------------- | ------------------------------------------------------------------------ |
| GET    | `/v1/admin/risk-queue`        | Ranked scores (default `level=medium,high`); county filter; level counts |
| GET    | `/v1/admin/risk-queue/export` | CSV for field coordination                                               |
| PATCH  | `/v1/admin/users/:id/notes`   | Persist agent notes (`users.admin_notes`)                                |

Admin UI: **Risk triage** (`/risk`). Dropout SOP: [pilot-runbook.md](../operations/pilot-runbook.md) + [field-agent-playbook.md](../operations/field-agent-playbook.md).
