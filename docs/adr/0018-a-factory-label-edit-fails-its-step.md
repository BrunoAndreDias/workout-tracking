# A factory label or comment edit fails its step

**Deprecated** on 2026-12-03. The rule is in `docs/factory-workflows.md`, which comes from the factory template in home-repo. The record below is kept for its reasons and is not maintained.

The agent workflows used to end every `gh` label and comment edit in `|| true`. The guards dated from before `.github/actions/agent-labels` created every label first ([ADR-0009](0009-software-factory-security-model.md), The shared setup). By then they hid only real failures: an expired or wrong `FACTORY_PAT`, a rate limit, or a pull request that no longer exists. An issue kept `agent:in-progress`, or never got `agent:blocked`, while the step showed as passed.

Every `gh issue edit`, `gh pr edit` and `gh … comment` in `.github/workflows/agent-*.yml` now fails its step when it fails. Removing a label the issue or pull request does not carry exits 0 in `gh`, so the removals at the start of a run need no check. `gh label create --force` exits 0 on a label that exists.

A step that marks a run failed or refuses it posts the comment with the reason first and then edits the labels. It tries every edit, records a failure with `|| rc=1` and ends with `exit "$rc"`, so one failed call cannot skip the rest. The explore loops that mark or clean up a batch do the same per issue. The job has already failed by then, so a red step hides no reason, and the later `if: always()` steps still run. When `Remove in-progress` fails after a green run, the run ends red with no `agent:blocked`: the red run is the signal.

Explore adds `agent:in-progress` before it removes `agent:explore`, so an issue in the batch never has neither label.

The 👀 reaction Implement PR adds to the comment that starts it is cosmetic. A failure there prints a `::warning::` and the run goes on.

## Considered options

- One shared action that retries transient errors and fails on any other. It would gather the comment-then-label block the workflows repeat, and ride out a transient error. #92 did not take it, so a transient `gh` error now fails a run.
- Keep the guards and print a `::warning::`. A warning on a passed step is easy to miss, and the label state would still be wrong.
