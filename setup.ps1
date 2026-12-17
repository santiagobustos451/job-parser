# Sets the app up on Windows: checks Node, installs the backend's packages,
# prepares the database, and optionally loads the sample data and schedules
# the daily search.
#
#   powershell -ExecutionPolicy Bypass -File setup.ps1
#   powershell -ExecutionPolicy Bypass -File setup.ps1 -Seed            also load data/cv-seed.json (if you have one) and sample targets (dev seed)
#   powershell -ExecutionPolicy Bypass -File setup.ps1 -DailyAt 09:00   also run the daily search every day at that time
#   powershell -ExecutionPolicy Bypass -File setup.ps1 -RemoveDaily     stop the daily search
#
# Safe to run again: it never deletes the database.
param(
  [switch]$Seed,
  [string]$DailyAt = '',
  [switch]$RemoveDaily
)
$ErrorActionPreference = 'Stop'
$backend = Join-Path $PSScriptRoot 'backend'
$taskName = 'Job matches daily search'

if ($RemoveDaily) {
  if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
    Write-Output 'Daily search removed.'
  } else {
    Write-Output 'No daily search was scheduled.'
  }
  exit 0
}

if ($DailyAt -ne '' -and $DailyAt -notmatch '^([01][0-9]|2[0-3]):[0-5][0-9]$') {
  Write-Error 'Give the time as HH:mm, for example 09:00'
}

# --- Node 24 or newer ---
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Error 'Node.js is not installed. This app needs Node 24 or newer: https://nodejs.org or "winget install OpenJS.NodeJS.LTS".'
}
# Single quotes inside: Windows PowerShell drops double quotes passed to a program.
$major = [int](node -p "process.versions.node.split('.')[0]")
if ($major -lt 24) {
  Write-Error "Node $(node -v) is too old. This app needs Node 24 or newer: https://nodejs.org or `"winget install OpenJS.NodeJS.LTS`"."
}
Write-Output "Node $(node -v)"

function Invoke-Step([string]$What, [scriptblock]$Run) {
  & $Run
  if ($LASTEXITCODE -ne 0) { throw "$What failed (exit code $LASTEXITCODE)." }
}

# --- Packages and database ---
Push-Location $backend
try {
  Write-Output 'Installing backend packages...'
  Invoke-Step 'Installing packages' { npm ci --no-audit --no-fund }
  New-Item -ItemType Directory -Force (Join-Path $backend 'data') | Out-Null
  Invoke-Step 'Preparing the database' { npm run --silent db:migrate }
  if ($Seed) {
    Invoke-Step 'Loading the sample data' { npm run --silent seed:dev }
  }

  # --- Browser for the boards that need one ---
  $browser = node -e "import('./src/browser/chromium.ts').then((m) => { const p = m.findChromium(null); if (!p) process.exit(1); console.log(p); })" 2>$null
  if ($LASTEXITCODE -eq 0) {
    Write-Output "Browser for Computrabajo: $browser"
  } else {
    Write-Output 'No Chrome or Edge found. Computrabajo needs one: install Chrome, or set its location in Settings.'
  }
} finally {
  Pop-Location
}

if ($DailyAt -ne '') {
  & (Join-Path $backend 'scripts\register-daily-task.ps1') -Time $DailyAt -TaskName $taskName
}

# --- Launcher window ---
& (Join-Path $PSScriptRoot 'launcher\build.ps1')

Write-Output ''
Write-Output 'Ready. Open "Job matches.exe" in this folder, or run start.ps1 and open http://localhost:5173'
