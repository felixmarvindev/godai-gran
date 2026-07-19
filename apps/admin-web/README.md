# GRAN Admin (`@godai/admin-web`)

Next.js operations console for Godai GRAN (S0-28 / backlog B-10).

## Prerequisites

- API running locally: `npm run dev` (port **3000**)
- Postgres seeded; at least one registered user MSISDN for OTP login

## Setup

```bash
cp apps/admin-web/.env.example apps/admin-web/.env.local
# GRAN_API_URL=http://localhost:3000
```

## Dev

```bash
# from monorepo root
npm run dev -w @godai/admin-web
# → http://localhost:3001
```

Browser calls `/backend/*`, which Next rewrites to `GRAN_API_URL` (avoids CORS).

## Auth

1. Open `/login`
2. Send OTP for a registered MSISDN (development returns `devOtp`)
3. Optional: set `x-lesson-dispatch-key` for production-gated admin routes
4. Or paste an access JWT from the API OTP flow

## Modules

| Area         | Status                                    |
| ------------ | ----------------------------------------- |
| Assignments  | Live — `GET /v1/admin/assignments`        |
| Lessons      | Stub UI (API exists)                      |
| Quizzes      | Stub UI (API exists)                      |
| Learners     | Live — `GET /v1/admin/users` (+ detail)   |
| Certificates | Stub UI                                   |
| Outbox       | Live — `GET /v1/admin/outbox` + DLQ retry |

## Build

```bash
npm run build -w @godai/admin-web
```
