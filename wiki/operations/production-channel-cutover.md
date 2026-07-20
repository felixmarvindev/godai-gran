# Production channel cutover checklist (S7-07)

**Purpose:** Move Africa's Talking USSD, WhatsApp (Wasender Phase 1 default / Meta cutover), and SMS from sandbox/tunnel onto production endpoints with secrets and allowlists correct.

**Owners:** DevOps / Integration  
**Depends on:** AT sandbox wiring (S2-13); Meta templates tracking (S7-06) in parallel  
**Related:** [channel-ops-playbook.md](./channel-ops-playbook.md), [environment-runbook.md](./environment-runbook.md), [wasender-smoke-checklist.md](./wasender-smoke-checklist.md), [at-sandbox-ussd.md](./at-sandbox-ussd.md), [pilot-runbook.md](./pilot-runbook.md)

> This document is the **checklist + smoke commands**. Executing it against live production is a separate ops window (S7-08 deploy + smoke).

---

## Pre-conditions

- [ ] Production (or production-candidate) API URL is HTTPS and returns `GET /health` → `{"status":"ok"}`
- [ ] `NODE_ENV=production`
- [ ] Secrets live in the production secret store (not git): JWT, National ID key, channel credentials, webhook secrets, dispatch key
- [ ] `npx prisma migrate deploy` applied on production DB
- [ ] Reference seed (locations / vertical / published course) applied; **no** demo users
- [ ] Admin user exists (`users.user_type = admin`) and can obtain an access JWT

---

## 1. Africa's Talking — production USSD shortcode

| Step | Action                                                                                                           | Done |
| ---- | ---------------------------------------------------------------------------------------------------------------- | ---- |
| 1.1  | Confirm live shortcode (e.g. `*384#`) is provisioned on the **production** AT app (not sandbox-only)             | [ ]  |
| 1.2  | Set AT USSD callback URL to `https://<prod-api-host>/v1/webhooks/ussd/africas-talking`                           | [ ]  |
| 1.3  | Confirm AT dashboard shows the URL as **Active** / verified                                                      | [ ]  |
| 1.4  | Store any AT API credentials needed for future SMS/reporting (`AT_API_KEY`, `AT_USERNAME`) in production secrets | [ ]  |
| 1.5  | Dial shortcode from a **production-allowed** SIM → CON welcome / registration or main menu (not tunnel host)     | [ ]  |

### USSD smoke commands

```bash
# Health
curl -sS "https://<prod-api-host>/health"

# Webhook CON smoke (provider-shaped form body; expect CON/END USSD text)
curl -sS -X POST "https://<prod-api-host>/v1/webhooks/ussd/africas-talking" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "sessionId=cutover-smoke-1&phoneNumber=%2B2547XXXXXXXX&text=&serviceCode=*384#"

# After tunnel/local parity tooling is available against prod host:
# npm run tunnel:verify:ussd   # only when BASE_URL points at the target host
```

Record: shortcode, callback URL, smoke session id, pass/fail, operator initials, date.

---

## 2. WhatsApp — Phase 1 default (Wasender)

| Step | Action                                                                                               | Done |
| ---- | ---------------------------------------------------------------------------------------------------- | ---- |
| 2.1  | Production Wasender session **connected** (QR linked; dedicated pilot phone)                         | [ ]  |
| 2.2  | Set `WHATSAPP_PROVIDER=wasender`                                                                     | [ ]  |
| 2.3  | Set `WASENDER_API_KEY` (session API key) in production secrets                                       | [ ]  |
| 2.4  | Set `WASENDER_WEBHOOK_SECRET`; webhook URL = `https://<prod-api-host>/v1/webhooks/whatsapp/wasender` | [ ]  |
| 2.5  | Confirm Wasender dashboard delivers signed webhooks to prod (not tunnel)                             | [ ]  |
| 2.6  | Run [wasender-smoke-checklist.md](./wasender-smoke-checklist.md) against **production**              | [ ]  |

### Wasender smoke commands

```bash
# Missing secret must fail closed (expect 503)
curl -sS -o /dev/null -w "%{http_code}\n" -X POST \
  "https://<prod-api-host>/v1/webhooks/whatsapp/wasender" \
  -H "Content-Type: application/json" \
  -d '{}'

# Lesson dispatch → WA outbox (admin JWT + production dispatch key)
curl -sS -X POST "https://<prod-api-host>/v1/admin/lessons/dispatch" \
  -H "Authorization: Bearer $ACCESS_JWT" \
  -H "x-lesson-dispatch-key: $LESSON_DISPATCH_KEY" \
  -H "Content-Type: application/json" \
  -d '{"userId":"<pilot-user-uuid>"}'
```

Then on phone: receive lesson → reply `1` → confirm-read in DB.

---

## 3. WhatsApp — Meta production cutover (when templates approved)

Use when leaving Wasender for Meta Cloud API (`S7-06` template approvals complete).

| Step | Action                                                                                                          | Done |
| ---- | --------------------------------------------------------------------------------------------------------------- | ---- |
| 3.1  | WABA business verification complete; production phone number ID known                                           | [ ]  |
| 3.2  | All Phase 1 templates approved in WhatsApp Manager (see `wiki/templates/whatsapp/`)                             | [ ]  |
| 3.3  | Set `WHATSAPP_PROVIDER=meta`                                                                                    | [ ]  |
| 3.4  | Set `META_WHATSAPP_TOKEN`, `META_PHONE_NUMBER_ID`, `META_APP_SECRET`, `META_VERIFY_TOKEN` in production secrets | [ ]  |
| 3.5  | Meta webhook callback URL = `https://<prod-api-host>/v1/webhooks/whatsapp/meta` (subscribe to messages)         | [ ]  |
| 3.6  | Complete Meta hub.verify_token challenge (`GET` with hub.mode/hub.verify_token/hub.challenge)                   | [ ]  |
| 3.7  | Smoke: template lesson send → inbound reply `1` → confirm-read; invalid `X-Hub-Signature-256` → 403             | [ ]  |

### Meta verify + signature smoke

```bash
# Verify challenge (expect plain-text challenge body)
curl -sS "https://<prod-api-host>/v1/webhooks/whatsapp/meta?hub.mode=subscribe&hub.verify_token=$META_VERIFY_TOKEN&hub.challenge=cutover-ok"

# Unsigned POST should be rejected when META_APP_SECRET is set
curl -sS -o /dev/null -w "%{http_code}\n" -X POST \
  "https://<prod-api-host>/v1/webhooks/whatsapp/meta" \
  -H "Content-Type: application/json" \
  -d '{"object":"whatsapp_business_account"}'
```

Rollback: set `WHATSAPP_PROVIDER=wasender` and restore Wasender webhook if Meta send fails in the pilot window.

---

## 4. SMS (VasPro) — production allowlist policy

| Env                 | Production expectation                                                             |
| ------------------- | ---------------------------------------------------------------------------------- |
| `VASPRO_API_KEY`    | Set (live transactional SMS)                                                       |
| `VASPRO_SENDER_ID`  | Approved sender (e.g. `GRAN`)                                                      |
| `SMS_ALLOWLIST`     | **Empty = allow all recipients** in `NODE_ENV=production`                          |
| `SMS_ALLOWLIST` set | Optional hard gate (pilot SIMs only) — use during soft launch if ops wants a leash |

| Step | Action                                                                                               | Done |
| ---- | ---------------------------------------------------------------------------------------------------- | ---- |
| 4.1  | Confirm `NODE_ENV=production` so empty allowlist does **not** suppress SMS (unlike development/test) | [ ]  |
| 4.2  | For open pilot: leave `SMS_ALLOWLIST` **unset/empty**                                                | [ ]  |
| 4.3  | For leashed soft launch: set `SMS_ALLOWLIST` to the ≤50 pilot MSISDNs only                           | [ ]  |
| 4.4  | Smoke OTP or lesson SMS fallback to a known handset; confirm outbox `channel=sms` → `sent`           | [ ]  |

Policy source: `apps/api/src/notifications/sms-allowlist.ts` and [sms-fallback.md](../ux/sms-fallback.md).

---

## 5. Webhook secrets & security gates (summary)

| Secret / flag             | Required when                     | Failure mode if wrong             |
| ------------------------- | --------------------------------- | --------------------------------- |
| `WASENDER_WEBHOOK_SECRET` | Wasender provider                 | POST wasender → 503 / 403         |
| `META_APP_SECRET`         | Meta provider (signature verify)  | Invalid signature → 403           |
| `META_VERIFY_TOKEN`       | Meta webhook subscription         | Verify challenge fails            |
| `LESSON_DISPATCH_KEY`     | Production manual lesson dispatch | 401/403 without header            |
| `NATIONAL_ID_KEY`         | Production (no DEV fallback)      | Boot / encrypt failure            |
| `JWT_SECRET`              | Always                            | Auth broken                       |
| `CERT_VERIFY_SECRET`      | Signed cert QR (S9-07)            | Signature invalid on verify pages |

- [ ] All of the above present in production secret store for the active providers
- [ ] Tunnel / staging webhook URLs **removed** from AT / Wasender / Meta dashboards after cutover
- [ ] Correlation / idempotency: duplicate webhook payload does not double-apply keyword side effects (`webhook_events`)

---

## 6. End-to-end cutover smoke (ordered)

Run after sections 1–5 for the active WhatsApp provider:

1. [ ] `GET /health` → 200
2. [ ] USSD dial or CON smoke → registration or main menu
3. [ ] OTP register (or existing pilot user) → enrol avocado course
4. [ ] Lesson dispatch → WhatsApp (or SMS fallback) received
5. [ ] Reply `1` → `read_confirmed_at` set
6. [ ] Keywords `HELP` / `PROGRESS` reply on WhatsApp
7. [ ] Admin risk queue / learners console reachable with admin JWT
8. [ ] Optional: `npm run test:e2e` against a **staging** clone of prod config (do not run destructive tests on live pilot DB)

Automated suite reminders (staging preferred):

```bash
npm run test:keywords
npm run test:whatsapp
npm run test:e2e
```

---

## Sign-off

| Role        | Name | Date | Notes |
| ----------- | ---- | ---- | ----- |
| DevOps      |      |      |       |
| Integration |      |      |       |
| Product     |      |      |       |

**S7-07 engineering Done when:** this checklist exists, covers AT prod callback, Meta WABA/phone path, SMS allowlist production behaviour, webhook secrets, and documented smoke commands — **signed above when executed**.

Next: [S7-08](./production-deploy-smoke.md) production deploy + smoke (then execute this cutover checklist during the deploy window).
