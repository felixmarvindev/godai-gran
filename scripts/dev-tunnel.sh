#!/usr/bin/env bash
# SSH reverse tunnel: local API → VPS loopback → nginx → public subdomain
# Requires: local API on LOCAL_API_PORT, .env.tunnel configured, VPS nginx ready.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT/.env.tunnel}"

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

VPS_HOST="${VPS_HOST:?Set VPS_HOST in .env.tunnel}"
VPS_USER="${VPS_USER:?Set VPS_USER in .env.tunnel}"
LOCAL_API_PORT="${LOCAL_API_PORT:-3000}"
VPS_TUNNEL_PORT="${VPS_TUNNEL_PORT:-19000}"

SSH_OPTS=(
  -N
  -o ExitOnForwardFailure=yes
  -o ServerAliveInterval=30
  -o ServerAliveCountMax=3
  -R "127.0.0.1:${VPS_TUNNEL_PORT}:127.0.0.1:${LOCAL_API_PORT}"
)

if [[ -n "${VPS_SSH_KEY:-}" ]]; then
  SSH_OPTS+=(-i "$VPS_SSH_KEY")
fi

echo "Tunnel: localhost:${LOCAL_API_PORT} → ${VPS_USER}@${VPS_HOST}:127.0.0.1:${VPS_TUNNEL_PORT}"
echo "Public URL (when nginx + DNS ready): https://${DEV_API_DOMAIN:-<set DEV_API_DOMAIN>}/"
echo "Press Ctrl+C to stop the tunnel."

exec ssh "${SSH_OPTS[@]}" "${VPS_USER}@${VPS_HOST}"
