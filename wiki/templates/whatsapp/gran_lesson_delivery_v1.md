# gran_lesson_delivery_v1

- **Category:** UTILITY
- **Language:** en (English)
- **Trigger:** Mon–Fri 8:00 AM EAT daily lesson push
- **Variables:**
  - `{{1}}` First name
  - `{{2}}` Week / day label (e.g. `Week 1 Day 1`)
  - `{{3}}` Lesson title
  - `{{4}}` Lesson body (truncated so full message ≤1024 chars)

## Body (paste into Meta)

```
Good morning {{1}}! {{2}}: {{3}} — {{4}}

Reply 1 when you have read this lesson. Dial *384# for USSD. Reply STOP to pause.
```

## Sample values (Meta review)

| Var   | Sample                                                                                                                   |
| ----- | ------------------------------------------------------------------------------------------------------------------------ |
| {{1}} | Jane                                                                                                                     |
| {{2}} | Week 1 Day 1                                                                                                             |
| {{3}} | Intro to Avocado Quality                                                                                                 |
| {{4}} | Plant healthy seedlings in well-drained soils. Keep mulch clear of the stem and water deeply twice a week in dry spells. |

## Footer (optional)

`GRAN Learning · Reply HELP for support`

## Notes

- Keep promotional language out (UTILITY).
- Runtime truncates `{{4}}` so the rendered body stays ≤1024 characters (WA-03).
- Related: [whatsapp-templates.md](../../ux/whatsapp-templates.md), [sms-fallback.md](../../ux/sms-fallback.md)
