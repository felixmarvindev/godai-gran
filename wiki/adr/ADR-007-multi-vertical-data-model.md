# ADR-007: Multi-Vertical Data Model Strategy

**Date:** 2026-07-04  
**Status:** accepted

## Context

Godai is not agri-only: kinyozi, salons, retail, and future verticals (e.g. Boda Ops) share one MSISDN identity. Current schema centers GRAN avocado course with `users.user_type` enum but no `business_profiles` or `verticals` tables (EA-011, EA-036). Adding a vertical today touches enums, menus, and course categories in multiple files.

## Decision

Use a **config-driven vertical model** with relational tables — not hard-coded agri columns.

### New tables (add to schema)

```sql
verticals (
  id, slug, name, active, menu_config_json, created_at
)

business_profiles (
  id, user_id, vertical_id, business_name, location_*,
  metadata_json,  -- vertical-specific fields (JSONB, schema per vertical)
  created_at, updated_at
)

courses.vertical_id  -- FK to verticals (nullable for cross-cutting)
```

### Rules

1. **`users` table stays vertical-agnostic** — only identity, location, consent, channel prefs
2. **Vertical-specific attributes** live in `business_profiles.metadata_json` validated by Zod per `vertical.slug`
3. **USSD menus** driven by `verticals.menu_config_json` + user active profile — not hard-coded strings in code
4. **GRAN courses** tagged with `vertical_id`; "Commercial Avocado Farming" → `vertical.slug = 'farm-ops'`
5. **Phase 1 pilot:** seed one vertical (`farm-ops`); architecture supports N without migration rewrite

### Extensibility test: "Add Boda Ops"

| Change                     | Location                                           |
| -------------------------- | -------------------------------------------------- |
| Insert vertical row        | DB seed / admin                                    |
| Add course content         | CMS                                                |
| Add `metadata_json` schema | `packages/sme-ops/verticals/boda-ops.ts` (Phase 2) |
| Menu entries               | `menu_config_json` on vertical                     |

**Target:** ≤1 new package module + config, not edits to GRAN core.

### Extensibility test: "Swahili audio channel"

- Add `lessons.content_type` enum: `text | audio | video`
- Add `lessons.media_url` (S3)
- Channel layer unchanged; lesson delivery picks WA audio template or SMS link

## Consequences

**Positive:**

- One MSISDN, multiple business profiles in Phase 2
- Cedric/HIREDD can key off `business_profile_id` not crop type
- Agents add verticals via seed + schema file

**Negative:**

- JSONB metadata requires per-vertical Zod validators — discipline needed
- USSD menu config JSON needs versioning and validation tooling

## Alternatives considered

- **Table per vertical** — rejected; explosion of tables (farmers, salons, bodas...)
- **Single agri-extended users table** — rejected; blocks multi-SME vision
- **EAV anti-pattern** — rejected; JSONB with typed validators is simpler
