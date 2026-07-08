#!/usr/bin/env bash
# Smoke-test USSD webhook returns CON welcome (local + optional public URL).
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
LOCAL_URL="http://127.0.0.1:${LOCAL_API_PORT}/v1/webhooks/ussd/africas-talking"
PUBLIC_URL="${PUBLIC_USSD_WEBHOOK_URL:-}"

PAYLOAD="sessionId=verify-ussd-local&phoneNumber=%2B254700000001&serviceCode=%2A384%23&text="

fail=0

check_ussd() {
  local label="$1"
  local url="$2"
  echo "==> $label"
  local body
  body="$(curl -sS -X POST "$url" \
    -H "Content-Type: application/x-www-form-urlencoded" \
    -d "$PAYLOAD" \
    -w "\n%{http_code}" || true)"
  local code
  code="$(echo "$body" | tail -n1)"
  local text
  text="$(echo "$body" | sed '$d')"

  if [[ "$code" == "200" ]] && [[ "$text" == CON\ Welcome* ]]; then
    echo "PASS: $url"
    echo "  $text" | head -c 80
    echo "..."
  else
    echo "FAIL: $url (HTTP $code)"
    echo "  body: $text"
    fail=1
  fi
}

check_ussd "Step C1: local USSD webhook" "$LOCAL_URL"

if [[ -n "$PUBLIC_URL" ]]; then
  check_ussd "Step C2: public USSD webhook (tunnel)" "$PUBLIC_URL"
else
  echo "==> Step C2: skipped (set PUBLIC_USSD_WEBHOOK_URL in .env.tunnel)"
fi

exit "$fail"
