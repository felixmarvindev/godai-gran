#!/usr/bin/env bash
# Verify local API + optional public URL through VPS tunnel.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT/.env.tunnel}"

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

LOCAL_API_PORT="${LOCAL_API_PORT:-3000}"
LOCAL_URL="http://127.0.0.1:${LOCAL_API_PORT}/health"
PUBLIC_URL="${PUBLIC_HEALTH_URL:-}"

fail=0

echo "==> Step A: local API"
if curl -fsS "$LOCAL_URL" | grep -q '"status":"ok"'; then
  echo "PASS: $LOCAL_URL"
else
  echo "FAIL: $LOCAL_URL — start API with: npm run dev"
  fail=1
fi

if [[ -n "$PUBLIC_URL" ]]; then
  echo "==> Step B: public URL (tunnel + nginx)"
  code="$(curl -sS -o /tmp/godai-health.json -w '%{http_code}' "$PUBLIC_URL" || true)"
  if [[ "$code" == "200" ]] && grep -q '"status":"ok"' /tmp/godai-health.json 2>/dev/null; then
    echo "PASS: $PUBLIC_URL"
    cat /tmp/godai-health.json
  else
    echo "FAIL: $PUBLIC_URL (HTTP $code)"
    echo "  - Is dev-tunnel running?"
    echo "  - Is nginx configured on VPS?"
    echo "  - Does DNS point to VPS?"
    fail=1
  fi
fi

exit "$fail"
