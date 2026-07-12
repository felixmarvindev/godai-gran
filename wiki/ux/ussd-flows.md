# USSD Flows

Short code: `*384#`

## Entry routing

| Condition                | Route              |
| ------------------------ | ------------------ |
| New MSISDN               | Registration flow  |
| Registered, no enrolment | Enrolment flow     |
| Active enrolment         | Main learning menu |

## Registration (screens 1–10)

1. Welcome & consent (Terms & Data Policy)
2. Full name (free text)
3. National ID (7–8 digits)
4. **County** — number **or** name, then confirm (see [Location search](#location-search-county-sub-county-ward))
5. **Sub-county** — search then confirm (scoped to selected county)
6. **Ward** — search then confirm (scoped to selected sub-county)
7. User type (5 options)
8. WhatsApp opt-in (Yes → WhatsApp / No → SMS)
9. OTP verification (4 digits)
10. Success — dial again to enrol

**OTP note:** OTP is sent to the same MSISDN as the USSD session. On shared household phones, use [field-agent-assisted registration](../operations/field-agent-playbook.md) (`registration_channel = field_agent`).

**Session resume:** If the 180s USSD session times out mid-flow, state is stored in Redis. User re-dials `*384#` and continues from the last incomplete screen (TC-12).

## Location search (county, sub-county, ward)

**Decision:** Do not list all 47 counties on one screen. User enters a **county number (1–47)** or **name/search term**, then **confirms** from a short result list. Sub-county and ward use **name search** only (scoped to parent). Same confirm pattern at each level.

### Why

- USSD max **7 items** and **182 chars** per screen — national browse-only pagination is slow (GA-021).
- Many users know their **county number** (from ID, extension training, or posters); name search suits others.
- Fallback **Browse list** shows `code + name` (e.g. `21 Murang'a`) with paginated 6 + More.

### Flow (county)

| Step | Screen                 | Type       | Content                                       |
| ---- | ---------------------- | ---------- | --------------------------------------------- |
| A    | Entry prompt           | CON + text | `Enter county no. (1-47) or name:`            |
| B    | Results / lookup       | CON        | See rules below                               |
| C    | Confirm (single match) | CON        | `21 Murang'a County? 1. Yes 2. No, try again` |
| D    | No results             | CON        | `No match. 1. Try again 2. Browse list`       |

### Flow (sub-county → ward)

Same A–D pattern; prompt is name only (`Enter sub-county name:` / `Enter ward name:`). Queries scoped to `parent_id`. No national numeric codes for sub-county/ward in Phase 1.

### Input rules (county step A)

| Input                                 | Behaviour                                                                  |
| ------------------------------------- | -------------------------------------------------------------------------- |
| **1–47** (or `01`, `021` zero-padded) | Lookup `locations` where `level = 1` and `code` matches → step C (confirm) |
| **2+ letter text**                    | Name search → step B                                                       |
| **Invalid number** (0, 48, 99)        | Step D (no match)                                                          |
| **1 digit that is 1–9**               | Treat as county code `01`–`09` (not as menu selection)                     |

Display county code on confirm and in browse lists: **`{code} {name}`** (e.g. `21 Murang'a`).

### Result rules (name search — step B)

| Matches | Behaviour                                                                           |
| ------- | ----------------------------------------------------------------------------------- |
| **0**   | Go to step D (retry or browse)                                                      |
| **1**   | Go to step C (confirm Yes/No)                                                       |
| **2–6** | Numbered list with `code name` where code exists; user picks → store ID, next level |
| **>6**  | Show top 6 by relevance + `7. Refine search`                                        |

### Matching (backend)

- **By code (county only):** `locations.code` = zero-padded 3-digit (`21` → `021`).
- **By name:** case-insensitive; ignore apostrophes, hyphens, extra spaces (`muranga` → `Murang'a`).
- **Prefix match** ranks above contains-match.
- Min **2 characters** for name search; max **30 characters** input.
- Query `locations` table: `level` 1 = county, 2 = sub-county, 3 = ward; filter children by selected parent.

### Fallback browse (optional path)

From step D option 2: paginated list **`{code} {name}`** — 6 items + `7. More...` (TC-18). Offset in Redis `context.locationPage`. County browse always shows official code prefix.

### Redis context (registration)

```json
{
  "countyId": 21,
  "subcountyId": 412,
  "wardId": 1203,
  "locationPage": 0,
  "locationSearch": "muranga"
}
```

### UAT focus

| ID    | Scenario                                         |
| ----- | ------------------------------------------------ |
| TC-18 | Browse fallback: More...; items show `code name` |
| TC-21 | Name `muranga` → confirm `21 Murang'a`           |
| TC-22 | Name `ki` → multiple results → pick one          |
| TC-23 | Name `zzzz` → no results → retry                 |
| TC-24 | Sub-county/ward scoped to selected parent        |
| TC-25 | Number `21` → confirm `21 Murang'a`              |
| TC-26 | Invalid number `48` → no match                   |

Pilot UAT (`pilot-runbook.md`): primary paths **Murang'a** and **Kisii** — no need to walk all 47 counties manually.

## Enrolment

1. Learning categories (Horticulture, Dairy, Business Skills, Crop Production, My Profile)
2. Courses in category (Commercial Avocado Farming — 10 wks | Free)
3. Course detail + Enrol Now
4. Enrolment confirmed END screen

## Main learning menu (active learner)

```
GRAN — Avocado Farming
Week 3 | Lesson 13 of 50
1. Read Today's Lesson
2. Take This Week's Quiz
3. My Progress
4. Assignments
5. My Certificates
0. Exit
```

## Lesson pull

- Header + paginated body (max 5 screens, ~100 chars each)
- Continue / Restart / Menu

## Quiz flow

- Intro: 5 questions, pass 4/5, attempts remaining
- Per-question feedback
- END: Pass (week unlocked) or Fail (retake prompt)

## My progress

Shows: course, week, lessons done, quizzes passed, assignments, avg score.

## My Certificates

- Menu option 5 — latest issued code, issue date, KDPA disclaimer (≤182 chars)
- Empty: “No certificate yet” + dial hint
- Keyword `CERT` (WA/SMS): issued / eligible / not yet + dial `*384# → 5`

## Godai top-level menu (ecosystem — Phase 2)

See [godai-menu-architecture.md](../ecosystem/godai-menu-architecture.md).
