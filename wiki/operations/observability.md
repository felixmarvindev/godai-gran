# Observability

**Date:** 2026-07-07  
**Stack:** CloudWatch + Grafana (managed or self-hosted)  
**Tracing:** OpenTelemetry → X-Ray (optional pilot)

---

## Structured logging

All services JSON to stdout → CloudWatch Logs.

```json
{
  "level": "info",
  "service": "godai-api",
  "correlationId": "uuid",
  "message": "quiz_attempt_submitted",
  "userId": "uuid",
  "quizId": "uuid",
  "durationMs": 45
}
```

**Never log:** national_id, OTP, full message body in production.

---

## Metrics catalog

| Metric                          | Type      | Labels                | Alert                |
| ------------------------------- | --------- | --------------------- | -------------------- |
| `http_request_duration_seconds` | histogram | method, route, status | p95 > 2s USSD routes |
| `channel_send_total`            | counter   | channel, status       | fail rate > 5%       |
| `ussd_session_duration_seconds` | histogram | flow                  | p95 > 2s             |
| `ussd_session_drop_total`       | counter   | flow, reason          | spike > 2x baseline  |
| `webhook_dedup_total`           | counter   | provider              | —                    |
| `notification_dlq_depth`        | gauge     | queue                 | > 10                 |
| `lesson_delivery_lag_seconds`   | gauge     | —                     | > 3600               |
| `quiz_completion_total`         | counter   | week, passed          | —                    |
| `enrolment_active_total`        | gauge     | course                | —                    |

---

## Dashboards

1. **Platform health** — uptime, error rate, latency
2. **Channels** — send success by WA/SMS/USSD, DLQ depth
3. **Learning** — daily lessons sent, quiz pass rate, cert issuances
4. **Business (pilot)** — active learners, week progression funnel

---

## Alerts & runbooks

| Alert                      | Severity | Runbook                                              |
| -------------------------- | -------- | ---------------------------------------------------- |
| DLQ depth > 10             | P2       | Retry failed jobs; check provider status             |
| USSD p95 > 2s              | P1       | Scale API tasks; check Redis latency                 |
| RDS CPU > 80%              | P2       | [capacity-plan.md](../architecture/capacity-plan.md) |
| Webhook sig failures spike | P1       | [threat-model.md](../security/threat-model.md) T-03  |
| Health check fail          | P1       | ECS task restart; check RDS                          |

Runbook links: `wiki/operations/runbooks/` (create per alert in Sprint 1).

---

## Tracing

- Propagate `X-Correlation-Id` from webhook ingress through queue to send
- Sample 10% in pilot; 100% on errors

---

## SLO reporting

Monthly review against [capacity-plan.md](../architecture/capacity-plan.md) SLO table.
