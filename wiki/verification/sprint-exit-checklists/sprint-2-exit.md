# Sprint 2 Exit Checklist

**Goal:** USSD registration end-to-end on AT sandbox (TC-01)  
**Exit date target:** Sprint 2 Day 12

---

## Automated (CI / local)

- [x] Unit tests — adapter, session store, engine, registration handler (`npm run test`)
- [x] Webhook route smoke — `apps/api/src/ussd-webhook.test.ts`
- [x] Integration TC-01 — `npm run test:ussd` (`RUN_INTEGRATION_TESTS=1`, Postgres seeded)
- [x] Typecheck + lint pass in CI

---

## AT sandbox (manual — S2-13 / S2-14)

- [ ] `npm run tunnel:verify` PASS
- [ ] `npm run tunnel:verify:ussd` PASS (public URL returns `CON Welcome`)
- [ ] AT dashboard callback = `https://gran-api.felixmarvindev.tech/v1/webhooks/ussd/africas-talking`
- [ ] AT simulator or sandbox dial: new MSISDN completes screens 1–10
- [ ] OTP entered from API console log (`devOtp`) — screen 9
- [ ] User row in Postgres: `registration_channel = ussd`, `is_verified = true`
- [ ] **TC-25:** County `21` → `21 Murang'a` confirm path works on sandbox
- [ ] **TC-21:** Name search `muranga` resolves to Murang'a (optional spot-check)

---

## Deferred (not Sprint 2 exit)

- [ ] TC-12 — Re-dial resume after 180s timeout (P2)
- [ ] WhatsApp welcome template after registration (Sprint 3+)
- [ ] Production SMS OTP delivery (`SmsAdapter`)
- [ ] Live shortcode S0-18

---

## Sign-off

| Role        | Name | Date | Notes               |
| ----------- | ---- | ---- | ------------------- |
| Integration |      |      | AT simulator TC-01  |
| QA          |      |      | Murang'a path TC-25 |
