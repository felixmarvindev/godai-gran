# Content Delivery — Dynamic Backend-Driven Lessons

## Principle

**All learning content is served from the backend at runtime.** Courses, lessons, quizzes, and assignments live in **PostgreSQL** and are managed via the **Admin CMS**. Nothing in `wiki/content/` or the codebase is a runtime source of truth.

```
Admin CMS (authoring) → PostgreSQL (storage) → API (delivery) → Channel adapters (USSD/WA/SMS)
```

## Source of truth hierarchy

| Layer                                               | Role                             | Runtime?                  |
| --------------------------------------------------- | -------------------------------- | ------------------------- |
| **PostgreSQL** (`courses`, `lessons`, `quizzes`, …) | Canonical content                | ✅ Yes                    |
| **Admin CMS**                                       | Create, edit, publish, schedule  | ✅ Yes                    |
| **`project/content/avocado-farming/`**              | Migration seed / agent reference | ❌ No — dev & import only |
| **PDF source docs**                                 | Historical import source         | ❌ No                     |

## Content lifecycle

```
Draft → Review → Published → Scheduled → Delivered → Archived
```

| State       | Behaviour                                            |
| ----------- | ---------------------------------------------------- |
| `draft`     | Visible in admin only; not deliverable               |
| `published` | Eligible for scheduler; API returns content          |
| `archived`  | Hidden from new enrolments; historical logs retained |

## Runtime delivery flow

1. **Scheduler** (cron / queue worker) queries `enrolments` + `lessons` where `is_active = true` and `published_at <= now()`
2. **Lesson service** loads lesson row: `body_text`, `ussd_screens`, `whatsapp_template_id`, metadata
3. **Notification orchestrator** builds channel-specific payload from DB fields
4. **Provider gateway** sends via configured WhatsApp/SMS adapter
5. **lesson_logs** records `delivered_at`, `channel`, `provider_id`

### USSD pull (on-demand)

User dials `*384#` → state machine calls `GET /lessons/:id` (or internal service) → renders `ussd_screens` JSONB from DB — never from static files.

### WhatsApp push

Template `gran_lesson_delivery_v1` receives `{{4}}` = `lesson.body_text` from database at send time.

## Derived fields (computed on save)

When admin saves a lesson:

| Field                 | Computation                                         |
| --------------------- | --------------------------------------------------- |
| `ussd_screens`        | Auto-chunk `body_text` into ≤5 arrays of ≤182 chars |
| `word_count`          | Validated 160–300 for CMS warning                   |
| `estimated_read_time` | Derived from word count                             |

Recompute on every content update — do not hand-maintain chunks in static files.

## Schema extensions

```sql
lessons
  status          ENUM draft | published | archived
  published_at    TIMESTAMP
  version         INT          -- increment on edit
  updated_by      UUID FK      -- admin user

courses
  status          ENUM draft | published | archived
  vertical        VARCHAR      -- agri | business | finance (future)

message_templates
  id              UUID PK
  channel         whatsapp | sms
  provider        meta | twilio | ...
  external_name   VARCHAR      -- gran_lesson_delivery_v1
  body_pattern    TEXT         -- provider template body
  variables_map   JSONB        -- {{1}} → field mapping
```

Decouple template **logical name** from **provider external ID** so Meta → Twilio migration does not break schedulers.

## API endpoints (content runtime)

| Method | Endpoint                     | Use                             |
| ------ | ---------------------------- | ------------------------------- |
| GET    | `/courses`                   | List published courses          |
| GET    | `/courses/:id/lessons`       | Lessons for enrolment/scheduler |
| GET    | `/lessons/:id`               | Full lesson + ussd_screens      |
| GET    | `/quizzes/:courseId/:week`   | Active quiz questions           |
| CRUD   | `/admin/lessons`             | CMS authoring                   |
| POST   | `/admin/lessons/:id/publish` | Publish workflow                |
| POST   | `/admin/lessons/:id/preview` | Preview USSD/WA render          |

## Seeding (one-time)

S0-42 seeds **stubs** into DB (`body_text = 'CONTENT_PENDING'`). Content team fills via CMS. Optional import script reads `project/content/avocado-farming/lessons/*.md` → **insert/update DB once** — then delete dependency on files.

## Multi-course / multi-vertical expansion

Adding a new course (e.g. Soil Health, Salon Business Skills):

1. Admin creates `course` row
2. Authors add lessons/quizzes via CMS
3. Scheduler automatically includes new course — **no code deploy** for content-only changes

## Anti-patterns (forbidden)

- ❌ Shipping lesson text in app bundles or env vars
- ❌ Reading `wiki/content/*.md` at API runtime
- ❌ Hardcoded avocado lesson array in TypeScript
- ❌ Deploying backend to fix a typo in lesson 13

## Related

- [content-authoring-pipeline.md](../../content/content-authoring-pipeline.md) — author workflow
- [database-schema.md](./database-schema.md) — tables
- [provider-abstraction.md](./provider-abstraction.md) — how content reaches channels
