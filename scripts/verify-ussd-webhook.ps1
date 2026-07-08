# Smoke-test USSD webhook returns CON welcome (local + optional public URL).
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
$LocalUrl = "http://127.0.0.1:$LocalPort/v1/webhooks/ussd/africas-talking"
$fail = 0

function Test-UssdWebhook([string]$Label, [string]$Url) {
  Write-Host "==> $Label"
  try {
    $body = @{
      sessionId      = "verify-ussd-local"
      phoneNumber    = "+254700000001"
      serviceCode    = "*384#"
      text           = ""
    }
    $response = Invoke-WebRequest -Uri $Url -Method POST -Body $body -ContentType "application/x-www-form-urlencoded" -TimeoutSec 15 -UseBasicParsing
    if ($response.StatusCode -eq 200 -and $response.Content.StartsWith("CON Welcome")) {
      Write-Host "PASS: $Url"
      $preview = $response.Content.Substring(0, [Math]::Min(80, $response.Content.Length))
      Write-Host "  $preview..."
    } else {
      throw "unexpected response: $($response.StatusCode) $($response.Content)"
    }
  } catch {
    Write-Host "FAIL: $Url"
    Write-Host "  $_"
    $script:fail = 1
  }
}

Test-UssdWebhook "Step C1: local USSD webhook" $LocalUrl

if ($env:PUBLIC_USSD_WEBHOOK_URL) {
  Test-UssdWebhook "Step C2: public USSD webhook (tunnel)" $env:PUBLIC_USSD_WEBHOOK_URL
} else {
  Write-Host "==> Step C2: skipped (set PUBLIC_USSD_WEBHOOK_URL in .env.tunnel)"
}

exit $fail
