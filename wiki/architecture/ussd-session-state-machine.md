# USSD Session State Machine

**Date:** 2026-07-07  
**ADR:** [ADR-005](../adr/ADR-005-channel-abstraction.md)  
**Short code:** `*384#`

---

## Session lifecycle

```
DIAL → LOOKUP_SESSION → [RESUME | NEW]
  NEW → REGISTRATION | ENROLMENT | MAIN_MENU (based on user state)
  RESUME → continue from saved screen
  INPUT → validate → transition → RESPONSE (CON or END)
  TIMEOUT (180s) → state retained in Redis (TTL 180s)
  REDIAL within TTL → RESUME
  REDIAL after TTL → NEW (restart current flow)
```

---

## Redis state shape

Key: `ussd:session:{providerSessionId}`  
TTL: **180 seconds** (extend on every request)

```json
{
  "flow": "registration",
  "screen": 4,
  "menuVersion": "2026-07-01",
  "userId": null,
  "context": {
    "fullName": "Jane Doe",
    "countyId": 47,
    "subcountyId": null,
    "wardId": null,
    "locationPage": 0,
    "locationSearch": "muranga"
  },
  "updatedAt": "2026-07-07T07:00:00Z"
}
```

| Field       | Purpose                                                        |
| ----------- | -------------------------------------------------------------- |
| flow        | `registration`, `enrolment`, `main_menu`, `lesson`, `quiz`     |
| screen      | Integer step within flow                                       |
| menuVersion | Bump when USSD menu structure changes — stale sessions restart |
| context     | Flow-specific temp data (not yet persisted to DB)              |

---

## Timeouts

| Timer            | Value             | Behavior                                         |
| ---------------- | ----------------- | ------------------------------------------------ |
| Inter-input      | 180s              | Safaricom session default                        |
| Redis TTL        | 180s              | Matches session; refresh on each hit             |
| OTP validity     | 10 min            | Separate key `ussd:otp:{msisdn}`                 |
| Quiz in-progress | 180s per question | Context in session; abandon = restart quiz intro |

---

## Flow transitions

### Registration (screens 1–10)

See [ussd-flows.md](../ux/ussd-flows.md). Invalid input → re-prompt same screen (max 3 retries → END with error message).

### Enrolment

Category → course → confirm → END success.

### Main menu

Options 1–5 dispatch sub-flows; `0` → END.

### Lesson pull

Paginate `ussd_screens` JSONB; `Continue` / `Restart` / `Menu`.

### Quiz

One question per USSD request; server holds correct answers — never sent to client.

---

## Concurrent sessions

- One active session per MSISDN per provider session ID
- New dial with different `sessionId` while old TTL active: **latest session wins**; old key overwritten
- Same user, two phones: each has independent session (household risk — OQ-15)

---

## Menu versioning

When `menuVersion` in code > session `menuVersion`:

1. Clear context (except `userId`)
2. Reset to flow entry screen
3. Show one-time "Menu updated" line if space permits

---

## Error handling

| Condition      | USSD response                                             |
| -------------- | --------------------------------------------------------- |
| Redis down     | END "Service temporarily unavailable. Try again." + alert |
| DB timeout     | END generic error; log correlation ID                     |
| Invalid option | Re-show menu with "Invalid choice" prefix                 |
| Rate limit     | END "Too many attempts. Wait 5 minutes."                  |

---

## Provider adapter contract

```typescript
interface UssdInbound {
  sessionId: string;
  msisdn: string;
  text: string; // cumulative user input e.g. "1*2*3"
  serviceCode: string;
}

interface UssdOutbound {
  message: string;
  continueSession: boolean; // CON vs END
}
```

Adapter normalizes AT XML/JSON → `UssdInbound`; outbound → provider format.

---

## Test scenarios

TC-12 (resume), TC-01–TC-05 (registration), TC-06–TC-09 (learning) in `verification/ussd-scenarios.md`.
