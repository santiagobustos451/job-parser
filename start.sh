#!/usr/bin/env bash
# Starts the app: the API on 127.0.0.1:3001 and the pages on http://localhost:5173.
# Ctrl+C stops both.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ ! -d "$root/backend/node_modules" ]; then
  echo "Run ./setup.sh first." >&2
  exit 1
fi

# The Node that came in the download, or the one installed on this computer.
node=node
if [ -x "$root/runtime/node" ]; then node="$root/runtime/node"; fi

(cd "$root/backend" && exec "$node" src/server.ts) &
api=$!
trap 'kill "$api" 2> /dev/null || true' EXIT
echo "Open http://localhost:5173"
cd "$root/frontend"
"$node" serve.js
