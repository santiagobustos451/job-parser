# Registers (or replaces) the Windows scheduled task that runs the daily search
# and sends the Telegram digest.
#   powershell -ExecutionPolicy Bypass -File scripts\register-daily-task.ps1 -Time 09:00
# It runs only while you are signed in (the search opens a browser window), and
# catches up as soon as possible after a missed start. Remove it with:
#   Unregister-ScheduledTask -TaskName 'Job matches daily search' -Confirm:$false
param(
  [string]$Time = '09:00',
  [string]$TaskName = 'Job matches daily search'
)

$backend = Split-Path -Parent $PSScriptRoot
# The Node that came in the download, or the one installed on this computer.
$node = Join-Path (Split-Path -Parent $backend) 'runtime\node.exe'
if (-not (Test-Path $node)) { $node = (Get-Command node -ErrorAction Stop).Source }
$log = Join-Path $backend 'data\daily.log'

# cmd is used only to send the output to a log file.
$command = "`"$node`" src\cli\search-daily.ts >> `"$log`" 2>&1"
$action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument "/c $command" -WorkingDirectory $backend
$trigger = New-ScheduledTaskTrigger -Daily -At $Time
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 2)

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger `
  -Settings $settings -Description 'job-parser: search all targets and send the Telegram digest' -Force | Out-Null
Write-Output "Registered '$TaskName' to run daily at $Time. Log: $log"
