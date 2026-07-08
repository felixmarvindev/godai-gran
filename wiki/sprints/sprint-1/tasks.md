# Sprint 1 Tasks — Core Backend + Auth

**Sprint:** 1 (Weeks 3–4)  
**Goal:** User service, OTP, JWT, MSISDN identity — **Gate 1:** registration + OTP for 10 users

## Spec reference guide

| Epic                 | Primary specs                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| E-10 Auth & identity | `wiki/architecture/platform-kernel.md`, `wiki/adr/ADR-002-identity-recovery.md`, `wiki/architecture/api-spec.md`, `wiki/api/godai-v1.yaml` |
| E-11 API layer       | `wiki/architecture/engineering-standards.md`, `wiki/security/threat-model.md`                                                              |

---

## Provider dependencies (SMS / AT / Meta)

| Capability              | Sprint 1 (now)                              | When provider needed                                                                  |
| ----------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------- |
| OTP generation + verify | In-app (Redis/memory); dev returns `devOtp` | —                                                                                     |
| OTP delivery via SMS    | **Not required**                            | **S0-15** AT account + `SmsAdapter` before real-phone OTP or staging without `devOtp` |
| USSD registration       | **Not required**                            | **Sprint 2** — AT sandbox + webhook (S0-16–17)                                        |
| WhatsApp lesson push    | **Not required**                            | **Sprint 4** — Meta (S0-19–23)                                                        |

**Pattern:** `IdentityService.sendOtp` → `NotificationService` / `ChannelGateway` → `SmsAdapter` when providers land. Sprint 1 tests use logged OTP only.

---

### S1-01 — Register Sprint 1 tasks in INDEX

- **Epic:** E-10
- **Status:** in_progress
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 1
- **Spec refs:** `wiki/sprints/sprint-1/tasks.md`
- **Done when:** All S1-xx rows in `wiki/tasks/INDEX.md`; STATE.md next actions updated

### S1-02 — Platform-kernel env + Prisma client wiring

- **Epic:** E-10
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 1
- **Depends on:** S0-39
- **Spec refs:** `wiki/adr/ADR-004-runtime-stack.md`
- **Done when:** `apps/api` creates shared Prisma singleton; Zod-validated `JWT_SECRET`, `REDIS_URL`

### S1-03 — OTP service (Redis + dev memory fallback)

- **Epic:** E-10
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 2
- **Spec refs:** `wiki/security/threat-model.md` (3 OTP/hour per MSISDN)
- **Done when:** 4-digit OTP stored with TTL; rate limit enforced; dev logs OTP when `NODE_ENV=development`
- **Note:** No SMS provider required for Sprint 1 — OTP is in-memory/Redis + dev log. Wire `SmsAdapter` (Africa's Talking) when implementing channel providers (S0-15+, Sprint 2+).

### S1-04 — JWT issue and verify (jose)

- **Epic:** E-10
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 2
- **Spec refs:** `wiki/api/godai-v1.yaml` (`AuthTokenResponse`)
- **Done when:** Access token for existing users; registration token after OTP verify; unit tests pass

### S1-05 — IdentityService (sendOtp, verifyOtp, register, getByMsisdn)

- **Epic:** E-10
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 4
- **Depends on:** S1-03, S1-04
- **Spec refs:** `wiki/architecture/platform-kernel.md`
- **Done when:** Service methods match kernel contract; duplicate MSISDN returns conflict; `isVerified` set on register

### S1-06 — POST `/v1/auth/send-otp` and `/v1/auth/verify-otp`

- **Epic:** E-11
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 5
- **Depends on:** S1-05
- **Spec refs:** `wiki/api/godai-v1.yaml`
- **Done when:** Zod validation; standard error envelope; correlation ID on responses

### S1-07 — POST `/v1/users/register`

- **Epic:** E-11
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 6
- **Depends on:** S1-06
- **Spec refs:** `wiki/api/godai-v1.yaml` (`RegisterUserRequest`)
- **Done when:** Requires registration JWT; creates user row; returns User DTO

### S1-08 — GET `/v1/users/:msisdn` (profile lookup)

- **Epic:** E-11
- **Status:** pending
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P2
- **Due:** Day 7
- **Depends on:** S1-05
- **Done when:** URL-encoded E.164 MSISDN returns profile or 404

### S1-09 — Auth middleware + integration tests

- **Epic:** E-11
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 8
- **Depends on:** S1-07
- **Done when:** `requireAuth` middleware; happy-path test: send-otp → verify → register

### S1-10 — Gate 1 verification (10 users)

- **Epic:** E-10
- **Status:** pending
- **Owner:** Backend Eng + QA
- **Size:** S
- **Priority:** P1
- **Due:** Day 10
- **Depends on:** S1-09
- **Spec refs:** `wiki/sprints/roadmap.md` (Gate 1)
- **Done when:** 10 distinct MSISDNs complete OTP + registration locally or staging
