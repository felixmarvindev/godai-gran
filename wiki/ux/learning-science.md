# Learning Science

Design principles for GRAN (and future Godai learning paths).

## Core principles

### Microlearning

- 1 lesson = 1 concept
- **160–300 words** or **max 5 USSD screens**
- Rural learners: busy, multitasking, intermittent attention — design for **completion**

### Retrieval practice

- Quiz immediately after lesson block
- Improves retention vs passive reading alone

### Spaced schedule

- 5 lessons/week over 10 weeks (Mon–Fri)
- No weekend lessons in MVP scheduler
- Not SM-2/Leitner spaced repetition — fixed weekly cadence only

### Mastery-based progression

- **80%** weekly quiz pass to unlock next week
- Do not advance without competence demonstrated

## USSD constraints

| Rule                  | Limit                                               |
| --------------------- | --------------------------------------------------- |
| Characters per screen | 182 (Safaricom)                                     |
| Screens per lesson    | 5 max                                               |
| Menu options          | 7 max                                               |
| Free-text             | Minimise — numbered menus; free-text only Name + ID |

## Registration (learning science)

- One question per screen
- 9–10 screens total; 60–90 seconds target
- **Progressive profiling** — no extra questions at registration
- Expected completion: 75–85% vs 45–60% for long forms

## Progression badges (future)

Bronze → Silver → Gold → Commercial Farmer

## GRAN enrollment hierarchy

1. **Category:** Commercial Farming, Agribusiness, Financial Literacy, Climate Smart
2. **Pathway:** Crop, Livestock, Mixed
3. **Specialization:** Soil Health, Horticulture, Fruits & Nuts, etc.

Phase 1: Horticulture → Commercial Avocado Farming only.

## Content structure (CMS)

- **Module** → **Unit** → **Lesson**
- Example module: Soil Health → Unit 1: Understanding Soil → Lessons 1–4

## Engine rules (implementation)

See [progression-engine.md](./progression-engine.md) — week gate, quiz retakes (max 1), scheduler Mon–Fri 8AM EAT, lesson confirmation via "1" reply, certification eligibility job.
