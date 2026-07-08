#!/usr/bin/env bash
# One-time VPS setup: nginx reverse proxy for local dev SSH tunnel.
# Does NOT clone repo or deploy API containers.
#
# Run ON THE VPS (Ubuntu/Debian):
#   export DEV_API_DOMAIN=dev-api.godai.africa
#   export VPS_TUNNEL_PORT=19000
#   export CERTBOT_EMAIL=ops@example.com
#   sudo -E bash scripts/vps/setup-dev-proxy.sh
#
# Or copy this script to the VPS if you are not deploying code yet.
set -euo pipefail

DOMAIN="${DEV_API_DOMAIN:?Set DEV_API_DOMAIN (e.g. dev-api.godai.africa)}"
TUNNEL_PORT="${VPS_TUNNEL_PORT:-19000}"
EMAIL="${CERTBOT_EMAIL:?Set CERTBOT_EMAIL for Let's Encrypt}"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
TEMPLATE="${SCRIPT_DIR}/nginx-dev-tunnel.conf.template"
SITE_NAME="godai-dev-tunnel"
AVAILABLE="/etc/nginx/sites-available/${SITE_NAME}.conf"
ENABLED="/etc/nginx/sites-enabled/${SITE_NAME}.conf"

if [[ ! -f "$TEMPLATE" ]]; then
  echo "Missing template: $TEMPLATE"
  exit 1
fi

echo "==> Installing nginx + certbot (if needed)"
if ! command -v nginx >/dev/null; then
  apt-get update
  apt-get install -y nginx
fi
if ! command -v certbot >/dev/null; then
  apt-get install -y certbot python3-certbot-nginx
fi

echo "==> Rendering nginx site for ${DOMAIN} → 127.0.0.1:${TUNNEL_PORT}"
sed -e "s/{{DOMAIN}}/${DOMAIN}/g" -e "s/{{TUNNEL_PORT}}/${TUNNEL_PORT}/g" "$TEMPLATE" >"/tmp/${SITE_NAME}.conf"
install -m 644 "/tmp/${SITE_NAME}.conf" "$AVAILABLE"
ln -sf "$AVAILABLE" "$ENABLED"

echo "==> Testing nginx config"
nginx -t
systemctl reload nginx

echo "==> Requesting TLS certificate (certbot --nginx)"
certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$EMAIL" --redirect

echo "==> Done. With tunnel DOWN, expect 502 from:"
echo "    curl -sS -o /dev/null -w '%{http_code}' https://${DOMAIN}/health"
echo "With tunnel UP + local API running, expect 200."
