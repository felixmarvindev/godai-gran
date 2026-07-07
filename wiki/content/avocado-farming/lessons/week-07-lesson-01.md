# Week 7, Lesson 31: Record Keeping & Traceability

- **Course:** Commercial Avocado Farming
- **Week:** 7 — Record Keeping & Traceability
- **Lesson number:** 31 of 50
- **Day of week:** 1 (Mon=1 … Fri=5)
- **Channel:** WhatsApp (primary), SMS (fallback), USSD (pull)
- **Word count note:** Expand to 160–300 words for CMS if needed; source SMS text below.

## Lesson body

Simple records build trust. Record spraying dates, products used and harvest dates.

## USSD delivery

- Max 5 screens, ~100 chars per screen chunk
- Store in `ussd_screens` JSONB when ingested to CMS

## Confirmation

Learner replies **1** on WhatsApp or confirms via USSD to mark `read_confirmed_at`.
