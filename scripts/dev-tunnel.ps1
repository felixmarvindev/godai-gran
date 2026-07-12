# SSH reverse tunnel: local API → VPS loopback → nginx → public subdomain
# Usage: .\scripts\dev-tunnel.ps1
# Requires: OpenSSH client, .env.tunnel in repo root

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$EnvFile = Join-Path $Root ".env.tunnel"

function Import-DotEnv([string]$Path) {
  if (-not (Test-Path $Path)) { return }
  Get-Content $Path | ForEach-Object {
    if ($_ -match '^\s*#' -or $_ -match '^\s*$') { return }
    $name, $value = $_ -split '=', 2
    Set-Item -Path "env:$name" -Value $value.Trim()
  }
}

Import-DotEnv $EnvFile

if (-not $env:VPS_HOST) { throw "Set VPS_HOST in .env.tunnel" }
if (-not $env:VPS_USER) { throw "Set VPS_USER in .env.tunnel" }

$LocalPort = if ($env:LOCAL_API_PORT) { $env:LOCAL_API_PORT } else { "3000" }
$TunnelPort = if ($env:VPS_TUNNEL_PORT) { $env:VPS_TUNNEL_PORT } else { "19000" }
$Remote = "${env:VPS_USER}@${env:VPS_HOST}"

$sshBase = @()
if ($env:VPS_SSH_KEY) {
  $sshBase = @("-i", $env:VPS_SSH_KEY)
}

# Free stale reverse-tunnel listener on the VPS.
# OpenSSH owns the -R listen socket as root — needs passwordless sudo.
# Pipe script on stdin so Windows OpenSSH does not strip quotes.
$freePortScript = @"
port=$TunnelPort
killed=`$(sudo -n fuser -k "`${port}/tcp" 2>/dev/null || true)
if [ -z "`$killed" ]; then
  pids=`$(sudo -n lsof -tiTCP:"`${port}" -sTCP:LISTEN 2>/dev/null || true)
  if [ -n "`$pids" ]; then
    echo "Killing stale listener(s) on `${port}: `$pids"
    sudo -n kill `$pids 2>/dev/null || true
  fi
else
  echo "Freed VPS port `${port} (fuser)"
fi
sleep 0.5
if sudo -n ss -Hlnpt 2>/dev/null | grep -q ":${TunnelPort} "; then
  echo "WARN: ${TunnelPort} still in use after kill" >&2
  exit 1
fi
"@

Write-Host "Freeing VPS port ${TunnelPort} if in use..."
$freePortScript | & ssh @sshBase $Remote "bash -s"
if ($LASTEXITCODE -ne 0) {
  throw "Failed to free VPS port ${TunnelPort} (ssh exit $LASTEXITCODE). Need passwordless sudo for fuser/lsof/ss?"
}

$sshArgs = $sshBase + @(
  "-N",
  "-o", "ExitOnForwardFailure=yes",
  "-o", "ServerAliveInterval=30",
  "-o", "ServerAliveCountMax=3",
  "-R", "127.0.0.1:${TunnelPort}:127.0.0.1:${LocalPort}",
  $Remote
)

Write-Host "Tunnel: localhost:${LocalPort} → ${Remote}:127.0.0.1:${TunnelPort}"
if ($env:DEV_API_DOMAIN) {
  Write-Host "Public URL: https://$($env:DEV_API_DOMAIN)/"
}
Write-Host "Press Ctrl+C to stop the tunnel."

& ssh @sshArgs
