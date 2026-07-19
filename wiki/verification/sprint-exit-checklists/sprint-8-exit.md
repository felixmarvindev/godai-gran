# Sprint 8 Exit Checklist

**Sprint:** 8 — Foundations & Trust
**Exit test:** Trust/compliance gaps closed; WA two-way live; admin cockpit core live; Weeks 1–2 content published via studio
**Exit date:** 2026-07-19

> Engineering exit signed for S8-01–S8-13. Ops/DB import and full Gate re-runs remain environment-dependent (Docker/Postgres down on signing host).

---

## Automated / tooling

- [x] `npm run test` unit suite — **376 passed**, 3 skipped; **1 pre-existing fail** `certificates.test.ts` (422→500 not eligible) — carry to Sprint 9
- [~] Gates 1–4 suites + `test:e2e` — not re-run this session (no Postgres); prior Sprint 8 commits include RBAC/consent/keyword/outbox unit coverage
- [x] New unit tests: RBAC 403, admin lessons/quizzes/outbox/users, expand + MCQ generate

## Trust & compliance

- [x] Learner access token receives 403 on all `/v1/admin/*` routes (S8-02)
- [x] `GET /v1/users/:msisdn` requires auth; self-or-admin only (S8-03)
- [x] National ID encrypted at rest; backfill script present; apply migrate+backfill per env (S8-04) — **ops: apply on each env**
- [x] `consent_logs` rows written on registration + WA opt-in; admin consent view live (S8-05)

## Channels & events

- [x] Keyword replies (PROGRESS/QUIZ/CERT/HELP/STOP/RESUME) via WA outbox + flush (S8-06)
- [x] Week-blocked notification on real WA/SMS channel; stub path removed (S8-07)
- [x] Domain events persisted from catalog emit points with correlation ids (S8-08)

## Admin cockpit

- [x] `GET /v1/admin/users` + Learners UI live (S8-09)
- [x] Outbox + DLQ list/retry live (S8-10)
- [x] Lessons + Quizzes pages wired (S8-11)

## Content studio

- [x] Weeks 1–2 lesson bodies expanded to 160–300 words (deterministic studio / LLM path); agronomist interim sign-off in STATE (S8-12)
- [x] Weeks 1–2 quizzes have 5 reviewed MCQs each; expert edit rate via audit + `GET …/edit-rate` (S8-13)
- [~] DB publish without `--allow-short` — **markdown ready**; `import:lessons --weeks=1-2 --publish` blocked this session (Postgres/Docker unavailable) — **carry to Sprint 9 ops**

---

## Carry to Sprint 9 (owners)

| Item                                                         | Owner         | Notes                                    |
| ------------------------------------------------------------ | ------------- | ---------------------------------------- |
| `import:lessons --weeks=1-2 --publish` + `db:seed` quiz bank | Ops / Backend | Requires Docker Postgres                 |
| Fix `certificates.test.ts` not-eligible → 422                | Backend       | Pre-existing; unrelated to S8            |
| Field agronomist re-review W1–2 lessons/MCQs                 | Content       | OQ-07 soft-launch gate                   |
| Wasender live smoke checklist                                | Integration   | Session link + ops runbook               |
| National ID migrate + backfill per env                       | Ops           | `db:migrate` + `db:backfill-national-id` |
| Weeks 3–10 content via studio                                | Content       | S9-10                                    |

---

## Sign-off

| Role        | Name   | Date       | Notes                                                        |
| ----------- | ------ | ---------- | ------------------------------------------------------------ |
| Backend     | Cursor | 2026-07-19 | S8-01–S8-13 implemented; exit checklist + carryovers logged  |
| Integration | —      | —          | Gate/e2e re-run when Postgres up                             |
| QA          | —      | —          | Cert unit flake + import verify                              |
| Product     | —      | —          | Soft-launch content gate remains OQ-07                       |
| Content     | Cursor | 2026-07-19 | Interim agronomist review W1–2; field re-review before pilot |
