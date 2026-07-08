# VPS dev tunnel — local API on a public subdomain

**Purpose:** Expose your **local** Godai API at a stable HTTPS URL (e.g. `https://dev-api.godai.africa`) so Africa's Talking / Meta can register USSD and SMS webhook callbacks **before** you deploy code to the VPS.

**What this is NOT:**

- Not a staging deploy (`scripts/deploy-vps.sh` is separate — use later when you want code on VPS)
- Not pushing `develop` to the server
- Not running Postgres/Redis on VPS for dev (keep using local Docker)

**Architecture:**

```
AT / Meta  →  HTTPS dev-api.yourdomain.com  →  VPS nginx  →  127.0.0.1:19000  →  SSH reverse tunnel  →  localhost:3000 (your laptop)
```

Work through **one step at a time**. Do not skip verification — fix errors before continuing.

---

## Prerequisites

| Item    | Notes                                                     |
| ------- | --------------------------------------------------------- |
| VPS     | Ubuntu/Debian, public IP, SSH access                      |
| Domain  | DNS control for a subdomain (e.g. `dev-api.godai.africa`) |
| Local   | Node 20, Docker (Postgres/Redis), repo cloned             |
| OpenSSH | Client on your machine (built into Windows 10+)           |

**Suggested subdomain:** `dev-api.<your-domain>` — keep `staging-api` for future real VPS deploy.

---

## Step 1 — Confirm VPS SSH access

**On your machine:**

```bash
ssh YOUR_USER@YOUR_VPS_IP "echo VPS_OK && uname -a"
```

**Pass:** prints `VPS_OK` and kernel info.

**Fix if fail:**

- Check IP, username, firewall (port 22 open)
- Add your SSH public key to `~/.ssh/authorized_keys` on VPS

---

## Step 2 — Open firewall for HTTP/HTTPS (if ufw enabled)

**On VPS:**

```bash
sudo ufw status
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable   # only if not already enabled
```

**Pass:** `ufw status` shows 80/tcp and 443/tcp allowed.

---

## Step 3 — DNS A record

In your DNS provider, create:

| Type | Name      | Value             |
| ---- | --------- | ----------------- |
| A    | `dev-api` | `<VPS public IP>` |

**Verify (may take a few minutes to propagate):**

```bash
dig +short dev-api.yourdomain.com
# or: nslookup dev-api.yourdomain.com
```

**Pass:** returns your VPS IP.

**Fix if fail:** TTL/propagation; wrong hostname; Cloudflare proxy (orange cloud) can be OK but start with DNS-only while debugging.

---

## Step 4 — Install nginx on VPS (no app yet)

**On VPS:**

```bash
sudo apt-get update
sudo apt-get install -y nginx
sudo systemctl enable nginx
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1/
```

**Pass:** HTTP `200` or `404` from default nginx page (not connection refused).

---

## Step 5 — Install nginx dev-proxy site

Copy the repo's VPS scripts to the server **or** clone the repo once for ops files only (you still won't run the API there).

**Option A — scp scripts only (no full deploy):**

```bash
# From your machine (repo root)
scp -r scripts/vps YOUR_USER@YOUR_VPS_IP:/tmp/godai-vps-scripts
```

**On VPS:**

```bash
export DEV_API_DOMAIN=dev-api.yourdomain.com
export VPS_TUNNEL_PORT=19000
export CERTBOT_EMAIL=ops@yourdomain.com
sudo -E bash /tmp/godai-vps-scripts/setup-dev-proxy.sh
```

**Pass:**

- Script completes without error
- `sudo nginx -t` succeeds

**With tunnel OFF**, public health should **not** be 200 yet:

```bash
curl -sS -o /dev/null -w '%{http_code}\n' https://dev-api.yourdomain.com/health
```

**Expected:** `502` (nginx up, nothing listening on tunnel port) — that is correct at this step.

**Fix if fail:**

| Symptom                      | Action                                                 |
| ---------------------------- | ------------------------------------------------------ |
| `502` on HTTP before certbot | Expected until SSL step                                |
| certbot fails                | DNS not pointing to VPS; port 80 blocked               |
| nginx test fails             | Check `/etc/nginx/sites-enabled/godai-dev-tunnel.conf` |

---

## Step 6 — Local tunnel config

**On your machine (repo root):**

```bash
cp .env.tunnel.example .env.tunnel
# Edit: VPS_HOST, VPS_USER, DEV_API_DOMAIN, PUBLIC_HEALTH_URL
```

`.env.tunnel` is gitignored — never commit it.

**Pass:** file exists with real values.

---

## Step 7 — Start local stack (no tunnel yet)

```bash
docker compose up -d          # Postgres + Redis
npm run db:migrate            # if needed
npm run dev                   # API on :3000
```

**In another terminal:**

```bash
curl http://127.0.0.1:3000/health
```

**Pass:** `{"status":"ok"}`

**Fix if fail:** see [environment-runbook.md](./environment-runbook.md) local section.

---

## Step 8 — Start SSH reverse tunnel

Keep `npm run dev` running. **New terminal:**

**Windows (PowerShell):**

```powershell
.\scripts\dev-tunnel.ps1
```

**macOS / Linux / Git Bash:**

```bash
bash scripts/dev-tunnel.sh
```

**Pass:** SSH stays connected (no immediate exit). No `ExitOnForwardFailure` error.

**Verify on VPS** (third terminal, SSH to VPS):

```bash
curl -sS http://127.0.0.1:19000/health
```

**Pass:** `{"status":"ok"}`

**Fix if fail:**

| Symptom                       | Action                                  |
| ----------------------------- | --------------------------------------- |
| SSH exits immediately         | `LOCAL_API_PORT` wrong; API not running |
| VPS curl connection refused   | Tunnel not up; check SSH `-R` binding   |
| Permission denied (publickey) | Fix `VPS_SSH_KEY` or agent              |

---

## Step 9 — Public HTTPS health check

**On your machine:**

```powershell
.\scripts\verify-tunnel.ps1
```

or

```bash
bash scripts/verify-tunnel.sh
```

**Pass:** Step A and Step B both PASS.

Manual check:

```bash
curl https://dev-api.yourdomain.com/health
```

**Pass:** `{"status":"ok"}`

---

## Step 10 — Register provider callbacks (Sprint 2+)

Use your public base URL when configuring sandboxes:

| Provider              | Example callback                                            |
| --------------------- | ----------------------------------------------------------- |
| Africa's Talking USSD | `https://<dev-api-domain>/v1/webhooks/ussd/africas-talking` |
| Africa's Talking SMS  | `https://<dev-api-domain>/v1/webhooks/sms/africas-talking`  |

**Godai dev tunnel:** `https://gran-api.felixmarvindev.tech/v1/webhooks/ussd/africas-talking`  
See [at-sandbox-ussd.md](./at-sandbox-ussd.md) for dashboard setup and `npm run tunnel:verify:ussd`.

**Important:** Tunnel must be running whenever you test webhooks from the provider. Laptop asleep = callbacks fail.

---

## Daily dev workflow

1. `docker compose up -d`
2. `npm run dev` (terminal 1)
3. `.\scripts\dev-tunnel.ps1` or `bash scripts/dev-tunnel.sh` (terminal 2)
4. `.\scripts\verify-tunnel.ps1` before AT/Meta tests

Optional npm shortcuts (from repo root):

```bash
npm run tunnel          # start SSH tunnel (bash)
npm run tunnel:verify     # local + public health
npm run tunnel:verify:ussd  # health + USSD webhook CON smoke
```

---

## Later: real staging on VPS

When ready to **deploy code** to VPS (not tunnel):

1. Clone repo on VPS, `.env.staging`, `scripts/deploy-vps.sh`
2. Point `staging-api.yourdomain.com` at the same or different VPS
3. Disable or stop dev tunnel when not needed

See [staging-deploy-checklist.md](../verification/staging-deploy-checklist.md).

---

## Troubleshooting

| Problem               | Likely cause                                        |
| --------------------- | --------------------------------------------------- |
| 502 on public URL     | Tunnel down or wrong `VPS_TUNNEL_PORT`              |
| 200 local, 502 public | nginx `proxy_pass` port mismatch                    |
| SSL errors            | certbot not run; wrong domain                       |
| Webhooks timeout      | Tunnel down; firewall; API crash                    |
| Works then stops      | SSH idle disconnect — tunnel script sets keepalives |

---

## Files reference

| File                                         | Role                      |
| -------------------------------------------- | ------------------------- |
| `.env.tunnel.example`                        | Local tunnel env template |
| `scripts/dev-tunnel.sh` / `.ps1`             | SSH reverse tunnel        |
| `scripts/verify-tunnel.sh` / `.ps1`          | Health checks             |
| `scripts/verify-ussd-webhook.sh` / `.ps1`    | USSD webhook smoke        |
| `scripts/vps/setup-dev-proxy.sh`             | One-time VPS nginx + TLS  |
| `scripts/vps/nginx-dev-tunnel.conf.template` | nginx site template       |
