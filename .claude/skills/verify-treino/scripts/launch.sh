#!/usr/bin/env bash
# Starts a private Vite dev server for one verification run, through scripts/testServer.mjs.
# Usage: launch.sh [port] [--fake-gh]   (default 5190; testServer.mjs refuses 5180, the user's own `npm run dev`; --fake-gh turns feedback on with a fake gh)
# Prints RUN_DIR=... and APP_URL=... on success.
set -euo pipefail
ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
(cd "$ROOT" && scripts/link-node-modules.sh)
PORT="${1:-5190}"
if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then echo "port $PORT is busy; pass another port" >&2; exit 1; fi
RUN_DIR="$ROOT/e2e/shots/verify/$(date +%Y%m%d-%H%M%S)-$PORT"
cd "$ROOT"
APP_URL="$(node scripts/testServer.mjs --port "$PORT" --dir "$RUN_DIR" --detach "${@:2}")"
[ -n "$APP_URL" ] || { echo "scripts/testServer.mjs printed no URL; it needs Node 24.2 or later (node -v: $(node -v))" >&2; exit 1; }
echo "RUN_DIR=$RUN_DIR"
echo "APP_URL=$APP_URL"
