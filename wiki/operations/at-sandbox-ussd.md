# Africa's Talking USSD Sandbox (S2-13)

**Callback URL (dev tunnel):**  
`https://gran-api.felixmarvindev.tech/v1/webhooks/ussd/africas-talking`

**Route:** `POST` · `application/x-www-form-urlencoded` · response `text/plain` (`CON …` / `END …`)

---

## Prerequisites

| Item                            | Status                                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------------------------ |
| AT sandbox account (S0-15)      | Dashboard login; sandbox funded                                                                  |
| USSD app + shortcode (S0-16)    | Sandbox `*384#` or AT-assigned code                                                              |
| Callback URL registered (S0-17) | Points to URL above                                                                              |
| Local stack                     | `docker compose up -d` (Postgres **5433**, Redis **6379**)                                       |
| API                             | `npm run dev`                                                                                    |
| Tunnel                          | `npm run tunnel` (separate terminal)                                                             |
| Env                             | `.env` with `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `NODE_ENV=development`                    |
| AT credentials                  | `AT_API_KEY`, `AT_USERNAME` in `.env` (not committed) — for future SMS; OTP dev uses console log |

---

## One-time AT dashboard setup

1. Log in to [Africa's Talking sandbox](https://account.africastalking.com/).
2. **USSD** → Create application (e.g. `Godai GRAN dev`).
3. Set **Callback URL** to:
   ```
   https://gran-api.felixmarvindev.tech/v1/webhooks/ussd/africas-talking
   ```
4. Note sandbox **service code** (often `*384#`) — must match `serviceCode` in AT requests.
5. Store in local `.env` (never commit):
   ```
   AT_API_KEY=your_sandbox_api_key
   AT_USERNAME=your_sandbox_username
   ```

---

## Daily dev workflow (before sandbox dial/simulator)

```bash
docker compose up -d
npm run dev                    # terminal 1
npm run tunnel                 # terminal 2
npm run tunnel:verify          # health: local + public
npm run tunnel:verify:ussd     # USSD webhook smoke (CON welcome)
```

**Pass:** Both verify scripts exit 0.

---

## AT simulator / sandbox dial

1. Open AT dashboard **USSD simulator** (or dial sandbox shortcode from registered test MSISDN).
2. Complete registration flow (screens 1–10).
3. **OTP (screen 8 → 9):** When you pick WhatsApp or SMS on screen 8, OTP is issued immediately. In `NODE_ENV=development`, it is logged in the API terminal:
   ```json
   { "level": "info", "message": "OTP issued (dev only)", "msisdn": "+2547...", "otp": "1234" }
   ```
   Real SMS is not sent until `SmsAdapter` is wired (post S0-15 production path).
4. **Murang'a spot-check (S2-14 / TC-25):** County `21` → confirm `21 Murang'a` → sub-county/ward by name.

---

## Verify webhook manually

```bash
curl -sS -X POST "https://gran-api.felixmarvindev.tech/v1/webhooks/ussd/africas-talking" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "sessionId=manual-1&phoneNumber=%2B254712345678&serviceCode=%2A384%23&text="
```

**Expected:** HTTP 200, body starts with `CON Welcome to Godai.`

---

## Known sandbox limitations (Phase 1)

| Behaviour                  | Notes                                                                                  |
| -------------------------- | -------------------------------------------------------------------------------------- |
| **Session expired (AT)**   | AT/carrier idle timeout (often shorter in sandbox). Complete each step before pausing. |
| **Re-dial resume (TC-12)** | Not implemented yet — new dial starts at screen 1. Planned P2.                         |
| **Redis TTL 180s**         | In-progress state keyed by AT `sessionId`; re-dial uses new ID.                        |
| **Tunnel down**            | AT callbacks fail — run `npm run tunnel:verify` first.                                 |

---

## Troubleshooting

| Symptom                               | Check                                                       |
| ------------------------------------- | ----------------------------------------------------------- |
| AT timeout / no response              | Tunnel running? `npm run tunnel:verify`                     |
| 502 on public URL                     | nginx on VPS; `VPS_TUNNEL_PORT` matches tunnel `-R` binding |
| `END Service temporarily unavailable` | API logs; Postgres/Redis up?                                |
| OTP never arrives on phone            | Expected in dev — read API console for `devOtp`             |
| Registration completes but no DB row  | `DATABASE_URL` correct; migrations + seed applied           |

---

## Related

- [vps-dev-tunnel.md](./vps-dev-tunnel.md) — SSH tunnel + nginx
- [ussd-flows.md](../ux/ussd-flows.md) — screen list
- [ussd-test-scenarios.md](../verification/ussd-test-scenarios.md) — TC-01, TC-12–TC-26
- [sprint-2-exit.md](../verification/sprint-exit-checklists/sprint-2-exit.md) — exit checklist
