#!/usr/bin/env bash
# Usage: already-built.sh <issue>. Exits 0 when the issue can be built. Exits 10 and says why when the issue is closed or an open or merged pull request already closes it. Any other exit is an error.
set -euo pipefail
issue="$1"
found="$(gh issue view "$issue" --json state,closedByPullRequestsReferences)"
if [ "$(jq -r .state <<<"$found")" != "OPEN" ]; then
  echo "#${issue} is closed."
  exit 10
fi
for pr in $(jq -r '.closedByPullRequestsReferences[].number' <<<"$found"); do
  state="$(gh pr view "$pr" --json state --jq .state)"
  case "$state" in
    OPEN) echo "#${pr} already closes #${issue} and is still open. Close it to build #${issue} again."; exit 10 ;;
    MERGED) echo "#${pr} already closes #${issue} and is merged."; exit 10 ;;
  esac
done
