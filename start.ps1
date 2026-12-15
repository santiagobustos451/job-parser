# Starts the app: the API on 127.0.0.1:3001 and the pages on http://localhost:5173.
# Ctrl+C stops both.
#   powershell -ExecutionPolicy Bypass -File start.ps1
$ErrorActionPreference = 'Stop'
$backend = Join-Path $PSScriptRoot 'backend'
if (-not (Test-Path (Join-Path $backend 'node_modules'))) {
  Write-Error 'Run setup.ps1 first.'
}

$api = Start-Process node -ArgumentList 'src/server.ts' -WorkingDirectory $backend -NoNewWindow -PassThru
try {
  Write-Output 'Open http://localhost:5173'
  Push-Location (Join-Path $PSScriptRoot 'frontend')
  node serve.js
} finally {
  Pop-Location
  if (-not $api.HasExited) { Stop-Process -Id $api.Id -Force }
}
