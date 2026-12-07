#!/usr/bin/env bash
set -uo pipefail
what="$1"
shift
for attempt in 1 2 3; do
  "$@" && exit 0
  [ "$attempt" = 3 ] && break
  echo "::warning::$what failed on attempt $attempt of 3. Trying again in $((attempt * 20)) seconds."
  sleep $((attempt * 20))
done
echo "$what failed three times. A network error on the runner is the usual cause; the run logs show why." > "$RUNNER_TEMP/failure_reason.txt"
exit 1
