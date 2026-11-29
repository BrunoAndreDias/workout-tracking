## One sub-issue of a spec

This run builds sub-issue #{{SUB_ISSUE_NUMBER}} of spec #{{SPEC_NUMBER}},
and nothing else of the spec. The ticket file holds the sub-issue first, then
the spec and the list of its sub-issues. Read them so this step fits the
whole plan, and leave the work of every other sub-issue to its own run.

- `{{BRANCH}}` is the spec's branch. It may already hold the commits of the
  sub-issues built before this one, and merges from `main`. Add your commits
  on top of them: never rebase, amend, reset or rewrite them.
- End each commit message's body with `Part of #{{SPEC_NUMBER}}.` Write no
  `Closes`, `Fixes` or `Resolves` line: the workflow closes the sub-issue,
  and merging the pull request closes the spec.
- The pull request body covers this run's commits only, `git log
  {{BASE}}..HEAD`, not the sub-issues built before it.
