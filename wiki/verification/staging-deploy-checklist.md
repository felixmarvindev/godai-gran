# Staging deploy verification (S0-38)

**Date:** 2026-07-07  
**Target:** VPS staging (interim); AWS at production go-live (S0-07 deferred)

---

## Preconditions

- [ ] VPS has Docker + Docker Compose v2
- [ ] Repo cloned at `/opt/godai` (or `VPS_APP_PATH`)
- [ ] `.env.staging` created from `.env.staging.example`
- [ ] DNS / reverse proxy points `staging-api.godai.africa` → VPS (optional for external smoke)
- [ ] GitHub secrets: `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY` (if using Actions deploy)
- [ ] Repo variable: `STAGING_VPS_ENABLED=true`

---

## Manual deploy (VPS)

```bash
ssh user@your-vps
cd /opt/godai
git fetch origin develop
git checkout develop
git pull origin develop
chmod +x scripts/*.sh
./scripts/deploy-vps.sh
```

**Pass:** script exits 0 and prints `PASS` with `{"status":"ok"}`.

---

## GitHub Actions deploy

1. Merge PR to `develop`
2. Workflow `.github/workflows/deploy-staging.yml` runs `verify` + `migrate` + `deploy-vps`
3. Check Actions log for smoke test PASS

---

## Smoke test (standalone)

```bash
./scripts/smoke-health.sh http://localhost:3000/health
# or
curl -fsS https://staging-api.godai.africa/health
```

**Expected:** `{"status":"ok"}` with HTTP 200.

---

## Sign-off

| Check                      | Owner   | Date | Result |
| -------------------------- | ------- | ---- | ------ |
| `GET /health` → 200 on VPS | DevOps  |      |        |
| Migrations applied         | Backend |      |        |
| CI green on `develop`      | Eng     |      |        |
