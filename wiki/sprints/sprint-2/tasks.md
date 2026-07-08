# Sprint 2 Tasks — USSD Engine + Registration

**Sprint:** 2 (Weeks 5–6)  
**Goal:** Africa's Talking USSD webhook, session state machine, **10-screen registration** end-to-end on sandbox

**Exit criteria (Sprint 2):** TC-01 — new MSISDN completes USSD registration + OTP; user row created with `registration_channel = ussd`. TC-12 session resume after timeout (stretch P2).

## Spec reference guide

| Epic / area         | Primary specs                                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| E-03 AT integration | `wiki/architecture/integrations.md`, `wiki/operations/channel-ops-playbook.md`, S0-15–S0-17                            |
| USSD engine         | `wiki/architecture/ussd-session-state-machine.md`, `wiki/ux/ussd-flows.md`, `wiki/verification/ussd-test-scenarios.md` |
| API                 | `wiki/api/godai-v1.yaml` (`POST /webhooks/ussd/africas-talking`), `wiki/architecture/api-spec.md`                      |
| Identity (reuse)    | `packages/platform-kernel` — `IdentityService`, OTP; Sprint 1 auth routes unchanged                                    |
| Dev callback URL    | `wiki/operations/vps-dev-tunnel.md` — `https://gran-api.felixmarvindev.tech` (tunnel must be up for AT sandbox)        |

---

## Provider dependencies

| Capability            | Sprint 2 (now)                                         | Blocked on / notes                                                               |
| --------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------- |
| USSD webhook ingress  | **Implement** `POST /v1/webhooks/ussd/africas-talking` | AT form body; return `CON` / `END` text/plain                                    |
| AT sandbox account    | **S0-15** (pending)                                    | Credentials in `.env` — can dev with mocked adapter until account exists         |
| USSD shortcode        | **S0-16** (pending)                                    | Sandbox `*384#` or AT-assigned code                                              |
| Callback URL          | **S0-17** + tunnel                                     | `https://gran-api.felixmarvindev.tech/v1/webhooks/ussd/africas-talking`          |
| SMS OTP delivery      | **Optional Sprint 2**                                  | Dev: log OTP / reuse `devOtp` pattern; real SMS when `SmsAdapter` lands (S0-15+) |
| WhatsApp welcome      | **Sprint 3+**                                          | Screen 10 END only; WA push after registration deferred                          |
| Enrolment / main menu | **Out of scope**                                       | Entry router stubs registered users → “Enrolment coming soon” END (Sprint 3)     |

**Dev without AT:** Unit/integration tests use `AfricasTalkingUssdAdapter` + supertest simulating form posts. AT simulator is sign-off, not day-1 blocker.

---

## Implementation order (recommended)

```
S2-01 INDEX
  → S2-02 Adapter + S2-03 Session store (parallel)
  → S2-04 Engine shell + S2-05 Entry router
  → S2-06 Location search
  → S2-07–S2-09 Registration screens (incremental)
  → S2-10 Webhook route
  → S2-11–S2-12 Tests
  → S2-13–S2-14 AT sandbox + TC-01 sign-off
```

---

### S2-01 — Register Sprint 2 tasks in INDEX

- **Epic:** E-03
- **Status:** done
- **Owner:** Backend Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 1
- **Spec refs:** `wiki/sprints/sprint-2/tasks.md`
- **Done when:** All S2-xx rows in `wiki/tasks/INDEX.md`; STATE.md next actions updated

### S2-02 — AfricasTalkingUssdAdapter

- **Epic:** E-03
- **Status:** done
- **Owner:** Integration Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 2
- **Depends on:** S0-57 (`UssdAdapter` interface)
- **Spec refs:** `packages/channels`, AT USSD API docs, `wiki/api/godai-v1.yaml`
- **Done when:** `parseInbound` maps `sessionId`, `phoneNumber`, `text`, `serviceCode`; `formatOutbound` returns AT body (`CON …` / `END …`); unit tests with sample payloads

### S2-03 — UssdSessionStore (Redis)

- **Epic:** E-03
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 2
- **Spec refs:** `wiki/architecture/ussd-session-state-machine.md`
- **Done when:** `get` / `set` / `delete` on `ussd:session:{sessionId}`; TTL 180s refreshed on write; memory fallback for tests; shape matches state machine doc

### S2-04 — UssdEngine (session lifecycle)

- **Epic:** E-03
- **Status:** done
- **Owner:** Backend Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 4
- **Depends on:** S2-02, S2-03
- **Spec refs:** `wiki/architecture/ussd-session-state-machine.md`
- **Done when:** `handle(inbound) → outbound`; new session vs resume; `menuVersion` bump clears stale flow; max 3 invalid retries → END with error

### S2-05 — Entry router (new vs registered)

- **Epic:** E-03
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 5
- **Depends on:** S2-04, S1-05 (`getByMsisdn`)
- **Spec refs:** `wiki/ux/ussd-flows.md` (entry routing table)
- **Done when:** Unknown MSISDN → `flow=registration`, screen 1; registered user → placeholder END (“Enrolment opens soon”) until Sprint 3

### S2-06 — LocationSearchService

- **Epic:** E-03
- **Status:** done
- **Owner:** Backend Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 6
- **Depends on:** S0-41 (locations seeded)
- **Spec refs:** `wiki/ux/ussd-flows.md` (location search), TC-21–TC-26
- **Done when:** County by code (1–47) or name; sub-county/ward name search scoped to parent; browse pagination in `context.locationPage`; unit tests for Murang'a (`21`) and invalid `48`

### S2-07 — Registration screens 1–4

- **Epic:** E-03
- **Status:** done
- **Owner:** Backend Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 7
- **Depends on:** S2-05, S2-06
- **Spec refs:** `wiki/ux/ussd-flows.md`, `wiki/templates/agent/ussd-screen-spec.md`
- **Done when:** Consent → full name → national ID (7–8 digits, TC-14) → county step; all prompts ≤182 chars; CON/END correct

### S2-08 — Registration screens 5–8

- **Epic:** E-03
- **Status:** done
- **Owner:** Backend Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 8
- **Depends on:** S2-07
- **Spec refs:** `wiki/ux/ussd-flows.md`
- **Done when:** Sub-county → ward → user type (5 options) → WhatsApp opt-in; `registration_channel` + `preferred_channel` stored in session context

### S2-09 — Registration screens 9–10 + IdentityService

- **Epic:** E-03
- **Status:** done
- **Owner:** Backend Eng
- **Size:** L
- **Priority:** P1
- **Due:** Day 9
- **Depends on:** S2-08, S1-05
- **Spec refs:** `wiki/ux/ussd-flows.md`, TC-01, TC-13
- **Done when:** Screen 9 triggers `sendOtp`; verify OTP; `register` creates user with location IDs; screen 10 success END; duplicate MSISDN → error END (TC-13)

### S2-10 — POST `/v1/webhooks/ussd/africas-talking`

- **Epic:** E-03
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 9
- **Depends on:** S2-04, S2-09
- **Spec refs:** `wiki/api/godai-v1.yaml`, `wiki/security/threat-model.md`
- **Done when:** Route mounted; `application/x-www-form-urlencoded` parsed; correlation ID logged; 200 + plain text body; no auth (provider callback)

### S2-11 — Unit tests (adapter, session, registration)

- **Epic:** E-03
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 10
- **Depends on:** S2-09
- **Spec refs:** `wiki/verification/ussd-test-scenarios.md`
- **Done when:** Vitest coverage for adapter round-trip, session TTL refresh, registration happy path + invalid ID + duplicate MSISDN

### S2-12 — Integration test: simulated USSD registration

- **Epic:** E-03
- **Status:** done
- **Owner:** Backend Eng
- **Size:** M
- **Priority:** P1
- **Due:** Day 10
- **Depends on:** S2-10
- **Spec refs:** TC-01
- **Done when:** Supertest drives full registration sequence (form posts); asserts user in DB; `RUN_INTEGRATION_TESTS=1`; optional `npm run test:ussd`

### S2-13 — AT sandbox wiring (S0-16, S0-17)

- **Epic:** E-03
- **Status:** done
- **Owner:** Integration Eng + DevOps
- **Size:** S
- **Priority:** P1
- **Due:** Day 11
- **Depends on:** S2-10, S0-15, tunnel live
- **Spec refs:** `wiki/sprints/sprint-0/tasks.md` (S0-16, S0-17), `wiki/operations/vps-dev-tunnel.md`
- **Done when:** USSD app created; callback `https://gran-api.felixmarvindev.tech/v1/webhooks/ussd/africas-talking`; AT simulator returns 200; credentials in `.env` (not committed); runbook `wiki/operations/at-sandbox-ussd.md`; `npm run tunnel:verify:ussd`

### S2-14 — Sprint 2 exit: TC-01 + location UAT spot-check

- **Epic:** E-03
- **Status:** done
- **Owner:** QA + Integration Eng
- **Size:** S
- **Priority:** P1
- **Due:** Day 12
- **Depends on:** S2-13
- **Spec refs:** `wiki/verification/ussd-test-scenarios.md` (TC-01, TC-21, TC-25)
- **Done when:** AT simulator (or physical sandbox dial) completes registration; Murang'a county path verified; documented in STATE.md; checklist `wiki/verification/sprint-exit-checklists/sprint-2-exit.md`

---

## Out of scope (Sprint 3+)

- Enrolment flow, main menu, lesson pull, quiz (Sprints 3–5)
- `SmsAdapter` production send (unless AT SMS wired early)
- WhatsApp welcome template send after registration
- Live shortcode (S0-18) — submit in parallel if PM ready

## Risks

| Risk                       | Mitigation                                          |
| -------------------------- | --------------------------------------------------- |
| AT account delay           | Mock adapter + supertest; S2-13 last                |
| Tunnel down during AT test | `npm run tunnel:verify` in checklist                |
| 182-char / 7-item limits   | Screen spec review per prompt; lint helper in tests |
| Shared-phone OTP (USSD)    | Document; field-agent path unchanged (ADR-002)      |
