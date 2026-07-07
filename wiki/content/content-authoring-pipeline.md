# Content Authoring Pipeline

How authors produce content that lands in the **backend database** — the runtime source of truth.

## Critical distinction

| Location                               | Purpose                                                |
| -------------------------------------- | ------------------------------------------------------ |
| **PostgreSQL + Admin CMS**             | ✅ Runtime — scheduler, USSD, WhatsApp read from here  |
| **`project/content/avocado-farming/`** | ❌ Runtime — seed/import reference and agent docs only |

See [content-delivery.md](../architecture/content-delivery.md).

## Authoring flow

```
Author (CMS or import) → Validate → Publish → DB → Scheduler delivers dynamically
```

1. **Author** in Admin CMS (or bulk import from Markdown once)
2. **Validate** — 160–300 words, ≤5 USSD screens auto-chunked on save
3. **Agronomist review** — agri content signed off by subject-matter expert before publish
4. **Publish** — `status = published`, `published_at` set
5. **Deliver** — scheduler loads from DB; no redeploy for content edits

## Import from `wiki/content/` (one-time seed)

Optional script for Sprint 3:

```bash
# Pseudocode — run once to populate DB, not at runtime
import-lessons --from project/content/avocado-farming/lessons/ --course avocado-farming
```

After import, CMS is the editor; Markdown files are archival.

## Lesson requirements

| Rule             | Value                | Enforced                  |
| ---------------- | -------------------- | ------------------------- |
| Word count       | 160–300              | CMS validation on save    |
| USSD screens     | Max 5                | Auto-chunk `ussd_screens` |
| Chars per screen | Max 182              | Chunk algorithm           |
| Status           | published to deliver | API + scheduler           |

## Quiz & assignment pipeline

- Create in CMS linked to `course_id` + `week_number`
- 5 MCQ per week — all in `quiz_questions` table
- Assignments: `assignments` template text per week; submission via DONE keyword

## Template mapping

`message_templates` table maps logical template → provider external name. Lesson send uses:

- `lesson.body_text` → WhatsApp variable `{{4}}`
- Not hardcoded strings in adapter code

## Content readiness (Sprint 0 / Sprint 3 gate)

S0-45: Tracker — content must be **published in CMS/DB**, not merely present in Markdown files.

**Sprint 3 blocker:** Do not publish course to pilot until:

- All 50 lessons: 160–300 words each
- All 10 quizzes: 5 MCQ per week
- Agronomist review complete for all weeks

## Template

[content-lesson-spec.md](../templates/agent/content-lesson-spec.md) for authoring new lessons before CMS entry.

## Gap

Markdown lesson files have **short SMS source text** — expand via CMS before publish. DB stubs may show `CONTENT_PENDING` until filled.
