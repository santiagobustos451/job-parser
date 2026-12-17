#!/usr/bin/env bash
# Schedules the daily search and Telegram digest with a systemd user timer.
#   scripts/register-daily-task.sh 09:00     run every day at that time
#   scripts/register-daily-task.sh --remove  stop running it
# The timer runs while you are logged in (the search opens a browser window)
# and catches up after a missed start. Output goes to backend/data/daily.log.
# Run it from your desktop session, so the browser window can find your screen.
set -euo pipefail

name="job-matches-daily"
units="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
backend="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if ! command -v systemctl > /dev/null || ! systemctl --user show-environment > /dev/null 2>&1; then
  echo "systemd user services are not available here, so nothing was scheduled." >&2
  echo "To schedule it another way, run this once a day from your desktop session:" >&2
  echo "  cd \"$backend\" && npm run search:daily" >&2
  exit 1
fi

if [ "${1:-}" = "--remove" ]; then
  systemctl --user disable --now "$name.timer" 2> /dev/null || true
  rm -f "$units/$name.timer" "$units/$name.service"
  systemctl --user daemon-reload
  echo "Daily search removed."
  exit 0
fi

time="${1:-}"
if ! [[ "$time" =~ ^([01][0-9]|2[0-3]):[0-5][0-9]$ ]]; then
  echo "Give the time as HH:MM, for example 09:00" >&2
  exit 2
fi

node="$(command -v node)"
# The Node that came in the download wins over the one installed on this computer.
if [ -x "$(dirname "$backend")/runtime/node" ]; then node="$(dirname "$backend")/runtime/node"; fi
mkdir -p "$units" "$backend/data"

# The browser window needs to know which screen session to open on.
env_lines=""
for var in DISPLAY XAUTHORITY WAYLAND_DISPLAY; do
  if [ -n "${!var:-}" ]; then
    env_lines+="Environment=$var=${!var}"$'\n'
  fi
done

cat > "$units/$name.service" << UNIT
[Unit]
Description=job-parser: search all targets and send the Telegram digest

[Service]
Type=oneshot
WorkingDirectory=$backend
${env_lines}ExecStart=/bin/sh -c 'exec "$node" src/cli/search-daily.ts >> data/daily.log 2>&1'
TimeoutStartSec=2h
UNIT

cat > "$units/$name.timer" << UNIT
[Unit]
Description=job-parser: daily search at $time

[Timer]
OnCalendar=*-*-* $time:00
Persistent=true

[Install]
WantedBy=timers.target
UNIT

systemctl --user daemon-reload
systemctl --user enable --now "$name.timer"
echo "Daily search scheduled for $time. Log: $backend/data/daily.log"
echo "Check it with: systemctl --user list-timers $name.timer"
