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
REMOTE="${VPS_USER}@${VPS_HOST}"

SSH_BASE=()
if [[ -n "${VPS_SSH_KEY:-}" ]]; then
  SSH_BASE+=(-i "$VPS_SSH_KEY")
fi

# Free stale reverse-tunnel listener on the VPS.
# OpenSSH owns the -R listen socket as root — needs passwordless sudo.
echo "Freeing VPS port ${VPS_TUNNEL_PORT} if in use..."
ssh "${SSH_BASE[@]}" "$REMOTE" bash -s -- "$VPS_TUNNEL_PORT" <<'EOF'
port="$1"
killed=$(sudo -n fuser -k "${port}/tcp" 2>/dev/null || true)
if [ -z "$killed" ]; then
  pids=$(sudo -n lsof -tiTCP:"${port}" -sTCP:LISTEN 2>/dev/null || true)
  if [ -n "$pids" ]; then
    echo "Killing stale listener(s) on ${port}: $pids"
    # shellcheck disable=SC2086
    sudo -n kill $pids 2>/dev/null || true
  fi
else
  echo "Freed VPS port ${port} (fuser)"
fi
sleep 0.5
if sudo -n ss -Hlnpt 2>/dev/null | grep -q ":${port} "; then
  echo "WARN: ${port} still in use after kill (need passwordless sudo for fuser/lsof/ss?)" >&2
  exit 1
fi
true
EOF

SSH_OPTS=(
  "${SSH_BASE[@]}"
  -N
  -o ExitOnForwardFailure=yes
  -o ServerAliveInterval=30
  -o ServerAliveCountMax=3
  -R "127.0.0.1:${VPS_TUNNEL_PORT}:127.0.0.1:${LOCAL_API_PORT}"
)

echo "Tunnel: localhost:${LOCAL_API_PORT} → ${REMOTE}:127.0.0.1:${VPS_TUNNEL_PORT}"
echo "Public URL (when nginx + DNS ready): https://${DEV_API_DOMAIN:-<set DEV_API_DOMAIN>}/"
echo "Press Ctrl+C to stop the tunnel."

exec ssh "${SSH_OPTS[@]}" "$REMOTE"
