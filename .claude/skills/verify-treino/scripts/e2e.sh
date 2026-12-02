#!/usr/bin/env bash
# Runs e2e/*.mjs regressions through scripts/e2e.mjs against the instance launch.sh started, never against port 5180.
# Usage: e2e.sh RUN_DIR [name ...]   (names without .mjs; none runs them all)
# Screenshots go to $RUN_DIR/e2e/ and the output to $RUN_DIR/e2e.log. Every script empties the instance's database first.
set -uo pipefail
RUN_DIR="${1:?usage: e2e.sh RUN_DIR [name ...]}"
shift
ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
"$(dirname "$0")/doctor.sh" "$RUN_DIR" || exit 1
cd "$ROOT"
APP_URL="http://127.0.0.1:$(cat "$RUN_DIR/server.port")/" WORKOUT_DB="$RUN_DIR/workout.sqlite" SHOTS="$RUN_DIR/e2e" \
  node scripts/e2e.mjs "$@" 2>&1 | tee "$RUN_DIR/e2e.log"
