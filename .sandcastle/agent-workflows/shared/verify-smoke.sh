#!/usr/bin/env bash
set -euo pipefail
ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
SCRIPTS="$ROOT/.claude/skills/verify-treino/scripts"
PORT="${1:-5190}"
cd "$ROOT"

command -v lsof >/dev/null || { echo "verify-treino needs lsof, and it is not installed."; exit 1; }

if ! launch="$("$SCRIPTS/launch.sh" "$PORT" 2>&1)"; then
  echo "verify-treino's launch.sh failed on port $PORT:"
  echo "$launch"
  exit 1
fi
RUN_DIR="$(sed -n 's/^RUN_DIR=//p' <<< "$launch")"
APP_URL="$(sed -n 's/^APP_URL=//p' <<< "$launch")"
trap '"$SCRIPTS/cleanup.sh" "$RUN_DIR" >/dev/null' EXIT

if ! doctor="$("$SCRIPTS/doctor.sh" "$RUN_DIR" 2>&1)"; then
  echo "verify-treino's doctor.sh failed: $doctor"
  exit 1
fi

if ! drive="$(APP_URL="$APP_URL" RUN_DIR="$RUN_DIR" node --input-type=module -e "
  const { openApp } = await import('$SCRIPTS/session.mjs')
  const app = await openApp({ feature: 'smoke' })
  await app.shot('treino')
  await app.close()
" 2>&1)"; then
  echo "verify-treino could not open the app in Chromium and take a screenshot:"
  echo "$drive"
  exit 1
fi
[ -s "$RUN_DIR/smoke/treino.png" ] || { echo "verify-treino's screenshot $RUN_DIR/smoke/treino.png is missing or empty."; exit 1; }

echo "verify-treino works: $doctor, screenshot $RUN_DIR/smoke/treino.png"
