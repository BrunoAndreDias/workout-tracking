#!/usr/bin/env bash
# Usage: already-built.sh <issue>. Exits 1 and says why when the issue is closed or an open or merged pull request already closes it, else exits 0.
set -euo pipefail
issue="$1"
found="$(gh issue view "$issue" --json state,closedByPullRequestsReferences)"
if [ "$(jq -r .state <<<"$found")" != "OPEN" ]; then
  echo "#${issue} is closed."
  exit 1
fi
for pr in $(jq -r '.closedByPullRequestsReferences[].number' <<<"$found"); do
  state="$(gh pr view "$pr" --json state --jq .state)"
  case "$state" in
    OPEN) echo "#${pr} already closes #${issue} and is still open."; exit 1 ;;
    MERGED) echo "#${pr} already closes #${issue} and is merged."; exit 1 ;;
  esac
done
