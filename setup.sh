#!/usr/bin/env bash
# Sets the app up on Linux: checks Node, installs the backend's packages,
# prepares the database, and optionally loads the sample data and schedules
# the daily search.
#
#   ./setup.sh                  install and prepare the database
#   ./setup.sh --seed           also load data/cv-seed.json (if you have one) and sample targets (dev seed)
#   ./setup.sh --daily 09:00    also run the daily search every day at that time
#   ./setup.sh --remove-daily   stop the daily search
#
# Safe to run again: it never deletes the database.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
seed=0
daily=""
remove_daily=0
while [ $# -gt 0 ]; do
  case "$1" in
    --seed) seed=1 ;;
    --daily)
      daily="${2:-}"
      shift
      ;;
    --remove-daily) remove_daily=1 ;;
    -h | --help)
      sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Unknown option: $1 (see ./setup.sh --help)" >&2
      exit 2
      ;;
  esac
  shift
done

if [ "$remove_daily" = 1 ]; then
  exec "$root/backend/scripts/register-daily-task.sh" --remove
fi

# --- Node 24 or newer ---
if ! command -v node > /dev/null; then
  echo "Node.js is not installed. This app needs Node 24 or newer." >&2
  echo "Install it from https://nodejs.org or with nvm, then run this again." >&2
  exit 1
fi
major="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$major" -lt 24 ]; then
  echo "Node $(node -v) is too old. This app needs Node 24 or newer." >&2
  echo "The version in the system packages is usually older: use https://nodejs.org or nvm." >&2
  exit 1
fi
echo "Node $(node -v)"

# --- Packages and database ---
cd "$root/backend"
echo "Installing backend packages..."
npm ci --no-audit --no-fund
mkdir -p data
npm run --silent db:migrate

if [ "$seed" = 1 ]; then
  npm run --silent seed:dev
fi

# --- Browser for the boards that need one ---
if browser="$(node -e "import('./src/browser/chromium.ts').then((m) => { const p = m.findChromium(null); if (!p) process.exit(1); console.log(p); })" 2> /dev/null)"; then
  echo "Browser for Computrabajo: $browser"
else
  echo "No Chrome or Chromium found. Computrabajo needs one: install it"
  echo "(for example: sudo apt install chromium), or set its location in Settings."
fi

if [ -n "$daily" ]; then
  "$root/backend/scripts/register-daily-task.sh" "$daily"
fi

# --- Menu entry for the launcher window ---
echo
if /usr/bin/python3 -c 'import gi; gi.require_version("Gtk", "3.0")' 2> /dev/null; then
  menu="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
  mkdir -p "$menu"
  # The menu does not read your shell's settings, so it is told where node is.
  cat > "$menu/job-matches.desktop" << DESKTOP
[Desktop Entry]
Type=Application
Name=Job matches
Comment=Start the job matcher and see its log
Exec=env "PATH=$PATH" /usr/bin/python3 "$root/launcher/launcher.py"
Icon=$root/launcher/icon.svg
Terminal=false
Categories=Office;
StartupWMClass=job-matches
DESKTOP
  echo "Ready. Open \"Job matches\" from the menu, or run ./start.sh and open http://localhost:5173"
else
  echo "Ready. Start the app with ./start.sh and open http://localhost:5173"
fi
