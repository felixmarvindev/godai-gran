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

$sshArgs = @(
  "-N",
  "-o", "ExitOnForwardFailure=yes",
  "-o", "ServerAliveInterval=30",
  "-o", "ServerAliveCountMax=3",
  "-R", "127.0.0.1:${TunnelPort}:127.0.0.1:${LocalPort}",
  "${env:VPS_USER}@${env:VPS_HOST}"
)

if ($env:VPS_SSH_KEY) {
  $sshArgs = @("-i", $env:VPS_SSH_KEY) + $sshArgs
}

Write-Host "Tunnel: localhost:${LocalPort} → ${env:VPS_USER}@${env:VPS_HOST}:127.0.0.1:${TunnelPort}"
if ($env:DEV_API_DOMAIN) {
  Write-Host "Public URL: https://$($env:DEV_API_DOMAIN)/"
}
Write-Host "Press Ctrl+C to stop the tunnel."

& ssh @sshArgs
