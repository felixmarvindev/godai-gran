#!/usr/bin/env bash
# S7-08 — production (or prod-candidate) smoke from live URLs.
# Usage: ./scripts/smoke-production.sh https://api.godai.africa
# Optional: SMOKE_MSISDN=+2547... for live OTP send check
set -euo pipefail

BASE="${1:-${PRODUCTION_API_URL:-}}"
if [[ -z "$BASE" ]]; then
  echo "Usage: $0 <base-url>"
  echo "  or: PRODUCTION_API_URL=https://api.godai.africa $0"
  exit 1
fi

BASE="${BASE%/}"
HEALTH_URL="$BASE/health"
USSD_URL="$BASE/v1/webhooks/ussd/africas-talking"
OTP_URL="$BASE/v1/auth/send-otp"
WA_URL="$BASE/v1/webhooks/whatsapp/wasender"
CERT_URL="$BASE/v1/certificates/verify/SMOKE-INVALID-CODE"

SMOKE_MSISDN="${SMOKE_MSISDN:-+254700000001}"
USSD_PAYLOAD="sessionId=smoke-prod-$(date +%s)&phoneNumber=%2B254700000001&serviceCode=%2A384%23&text="

fail=0

pass() { echo "PASS: $*"; }
fail_check() { echo "FAIL: $*"; fail=1; }

echo "==> Production smoke: $BASE"
echo ""

echo "==> 1/5 Health"
if body="$(curl -fsS "$HEALTH_URL" 2>/dev/null)" && echo "$body" | grep -q '"status":"ok"'; then
  pass "$HEALTH_URL → $body"
else
  fail_check "$HEALTH_URL did not return {\"status\":\"ok\"}"
fi

echo ""
echo "==> 2/5 USSD webhook"
ussd_resp="$(curl -sS -X POST "$USSD_URL" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "$USSD_PAYLOAD" \
  -w "\n%{http_code}" || true)"
ussd_code="$(echo "$ussd_resp" | tail -n1)"
ussd_body="$(echo "$ussd_resp" | sed '$d')"
if [[ "$ussd_code" == "200" ]] && [[ "$ussd_body" == CON\ Welcome* ]]; then
  pass "USSD CON welcome (HTTP 200)"
else
  fail_check "USSD webhook (HTTP $ussd_code): $ussd_body"
fi

echo ""
echo "==> 3/5 OTP send (no devOtp leak)"
otp_json="$(curl -sS -X POST "$OTP_URL" \
  -H "Content-Type: application/json" \
  -d "{\"msisdn\":\"$SMOKE_MSISDN\"}" \
  -w "\n%{http_code}")"
otp_code="$(echo "$otp_json" | tail -n1)"
otp_body="$(echo "$otp_json" | sed '$d')"
if [[ "$otp_code" == "200" ]] && echo "$otp_body" | grep -q '"expiresIn"'; then
  if echo "$otp_body" | grep -q '"devOtp"'; then
    fail_check "OTP response must not include devOtp in production"
  else
    pass "OTP send OK (no devOtp)"
  fi
else
  fail_check "OTP send (HTTP $otp_code): $otp_body"
fi

echo ""
echo "==> 4/5 Wasender webhook fail-closed"
wa_code="$(curl -sS -o /dev/null -w '%{http_code}' -X POST "$WA_URL" \
  -H "Content-Type: application/json" \
  -d '{}' || true)"
if [[ "$wa_code" == "503" || "$wa_code" == "403" ]]; then
  pass "Wasender unsigned POST → HTTP $wa_code"
else
  fail_check "Wasender unsigned POST → HTTP $wa_code (expected 503 or 403)"
fi

echo ""
echo "==> 5/5 Certificate verify route"
cert_code="$(curl -sS -o /dev/null -w '%{http_code}' "$CERT_URL" || true)"
if [[ "$cert_code" == "404" ]]; then
  pass "Cert verify route live (404 for invalid code)"
else
  fail_check "Cert verify route → HTTP $cert_code (expected 404)"
fi

echo ""
if [[ "$fail" -eq 0 ]]; then
  echo "All production smoke checks passed."
  exit 0
fi

echo "One or more production smoke checks failed."
exit 1
