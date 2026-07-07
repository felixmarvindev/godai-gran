#!/usr/bin/env bash
# Smoke test: GET /health returns {"status":"ok"}
set -euo pipefail

URL="${1:-http://localhost:3000/health}"
MAX_ATTEMPTS="${SMOKE_MAX_ATTEMPTS:-30}"
SLEEP_SECS="${SMOKE_SLEEP_SECS:-2}"

echo "Smoke test: $URL"

for i in $(seq 1 "$MAX_ATTEMPTS"); do
  if response="$(curl -fsS "$URL" 2>/dev/null)" && echo "$response" | grep -q '"status":"ok"'; then
    echo "PASS ($i/$MAX_ATTEMPTS): $response"
    exit 0
  fi
  echo "  attempt $i/$MAX_ATTEMPTS — waiting ${SLEEP_SECS}s..."
  sleep "$SLEEP_SECS"
done

echo "FAIL: $URL did not return {\"status\":\"ok\"} within $((MAX_ATTEMPTS * SLEEP_SECS))s"
exit 1
