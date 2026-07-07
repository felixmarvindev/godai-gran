# Week 3, Lesson 13: Harvesting Best Practices

- **Course:** Commercial Avocado Farming
- **Week:** 3 — Harvesting Best Practices
- **Lesson number:** 13 of 50
- **Day of week:** 3 (Mon=1 … Fri=5)
- **Channel:** WhatsApp (primary), SMS (fallback), USSD (pull)
- **Word count note:** Expand to 160–300 words for CMS if needed; source SMS text below.

## Lesson body

Never harvest immediately after spraying. Observe recommended waiting periods before harvest.

## USSD delivery

- Max 5 screens, ~100 chars per screen chunk
- Store in `ussd_screens` JSONB when ingested to CMS

## Confirmation

Learner replies **1** on WhatsApp or confirms via USSD to mark `read_confirmed_at`.
