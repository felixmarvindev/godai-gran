# Verify local API + optional public URL through VPS tunnel.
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

$LocalPort = if ($env:LOCAL_API_PORT) { $env:LOCAL_API_PORT } else { "3000" }
$LocalUrl = "http://127.0.0.1:$LocalPort/health"
$fail = 0

Write-Host "==> Step A: local API"
try {
  $local = Invoke-RestMethod -Uri $LocalUrl -TimeoutSec 5
  if ($local.status -eq "ok") {
    Write-Host "PASS: $LocalUrl"
  } else {
    throw "unexpected body"
  }
} catch {
  Write-Host "FAIL: $LocalUrl — start API with: npm run dev"
  $fail = 1
}

if ($env:PUBLIC_HEALTH_URL) {
  Write-Host "==> Step B: public URL (tunnel + nginx)"
  try {
    $public = Invoke-RestMethod -Uri $env:PUBLIC_HEALTH_URL -TimeoutSec 15
    if ($public.status -eq "ok") {
      Write-Host "PASS: $($env:PUBLIC_HEALTH_URL)"
      $public | ConvertTo-Json -Compress
    } else {
      throw "unexpected body"
    }
  } catch {
    Write-Host "FAIL: $($env:PUBLIC_HEALTH_URL)"
    Write-Host "  - Is dev-tunnel running?"
    Write-Host "  - Is nginx configured on VPS?"
    Write-Host "  - Does DNS point to VPS?"
    $fail = 1
  }
}

exit $fail
