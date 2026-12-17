# Software factory

Agents explore issues, build them, review the pull requests they open and fix what you ask for in a review, with Claude Code through [Sandcastle](https://www.npmjs.com/package/@ai-hero/sandcastle). Everything lives in `.sandcastle/`: one shared agent setup and the explore, implement, spec chain, review, Implement PR, merge and daily hunter prompts. The implement and review prompts also drive the local loop. A human decides every merge: by hand, or by adding `agent:merge`. [ADR-0009](adr/0009-software-factory-security-model.md) explains the security model, and [the factory workflows](factory-workflows.md#what-the-agents-must-show) what the agents must show.

`Enviar feedback`, the round button floating in the bottom-right corner of every Treino tab under `npm run dev` and `npm run serve`, files a GitHub issue on this repo and starts nothing: the issue has no label, so no agent touches it until you read it and add one. On goku it files the issue through the GitHub API with the token in `WORKOUT_GITHUB_TOKEN` (an issues-only token for this repo, with the repo in `WORKOUT_GITHUB_REPO`); without them it runs `gh issue create` as whoever ran `gh auth login`. It is hidden under `WORKOUT_TEST=1`.

The flow: the button files a plain issue that waits for you, and you start the factory by hand: you label an issue with `agent:explore`. Explore hands an easy call to the implementer with `agent:implement`. The implementer opens a draft pull request and labels it `agent:review` for the reviewer. A spec with sub-issues is built one sub-issue per run onto one pull request, which goes to the reviewer once the last sub-issue is closed. You leave comments on the diff and comment "address the comments" on the pull request, the agent fixes every open thread, and you merge, by hand or with `agent:merge`.

Every agent job installs Matt Pocock's `code-review` skill into `~/.claude/skills` on the runner, pinned, and checks that verify-treino can start the app on port 5190 and screenshot it before the agent starts. Every agent runs at most four subagents at once, none of which can spawn its own.

No job that runs an agent holds a GitHub write token. The agent's commits and files go to a later job on a fresh runner, which pushes, comments and labels with `FACTORY_PAT` and runs nothing from the agent's branch ([how a factory run is split](factory-jobs.md)). That job refuses a commit whose `.github/` files are neither the branch's nor `main`'s, blocks the run and pushes nothing, because a workflow on a pushed branch runs with the repository's secrets. Change the workflows by hand.

## Labels

- `agent:explore` on an issue: `.github/workflows/agent-explore.yml` explores every open `agent:explore` issue as one batch, read-only. It posts what it found on each, closes duplicates onto the oldest, and moves an easy call to `agent:implement` and any other issue to `needs-a-human`. The button adds it; add it by hand to explore an issue you wrote.
- `needs-a-human` on an issue: explore stopped there, the implementer changed no file, or a daily hunter found the cause only in `.github/` or `.sandcastle/`. Settle its open questions, then add `agent:implement` yourself, or make the change by hand.
- `agent:implement` on an issue: `.github/workflows/agent-implement.yml` builds it test-first, runs `npm run check` and opens a draft pull request. Add it again to retry, after closing any pull request the failed run opened. It refuses an issue that is closed or that an open or merged pull request already closes, and checks again before it pushes. When the agent changes no file, it opens no pull request: it posts the agent's notes on the issue and adds `needs-a-human`. When the ticket shows in the UI, the implementer saves a BEFORE screenshot before it changes any code and an AFTER once the change works. It writes the body with the `pr-body` skill: `## Summary`, `## Verified`, `## Decisions` and `## Merge Danger` with a `**Door:**` (one-way or two-way), a `**Blast Radius:**` and a `Callers outside the diff:` line. A script checks the body and hands it back to the same session up to twice; a body that still fails blocks the run. A change to `src/ui/` or `src/styles/` without a screenshot gets a `⚠️ No screenshots` line on top, and the reviewer takes them.
- `agent:implement` on a spec, an issue with sub-issues: `.github/workflows/agent-implement-spec.yml` builds one sub-issue per run, the first open one in the spec's order that no open issue blocks, on the branch `spec/<n>-<slug>`. Each run merges `main` into the branch, builds the sub-issue as the implementer does, runs `npm run check`, pushes and closes the sub-issue. The first run opens the draft pull request, which closes the spec when merged; later runs post their body and screenshots on it as a comment. While sub-issues remain open the run adds `agent:implement` back to the spec to start the next one, and after the last it labels the pull request `agent:review`. It refuses a spec whose sub-issues have sub-issues of their own, are all closed, or are all blocked. Label the spec, never a sub-issue: `agent-implement.yml` refuses a sub-issue and names its spec.
- `agent:review` on a pull request: `.github/workflows/agent-review.yml` reviews it with Matt Pocock's `code-review` skill against `CODING_STANDARDS.md`, the rules table and the ticket, commits its fixes, checks the change in the browser with verify-treino, posts the verdict and inline comments as one review, and marks it ready. It never approves. The implementer adds it; add it by hand to review again. A missing verdict, one without a PASS or CHANGES REQUESTED line per axis, or one that embeds an image from `/tmp/evidence/`, goes back to the agent once. If it still fails, the run fails and labels the pull request `agent:blocked`. Uncommitted changes fail the run too.
- A comment from you on a pull request whose first line starts with "address the comments" or similar (address, fix, handle, apply, implement, resolve, tackle or do, then comments, review, feedback or threads within 40 characters), or `agent:implement` on a pull request: `.github/workflows/agent-implement-pr.yml` fixes every open thread, nothing else on the pull request. A thread is open when it is unresolved and its last comment is not the factory's answer, so the reviewer bot's threads count and an answered thread waits until you reply in it. The rest of your comment reaches the agent as part of the ask. It reacts 👀 to the comment, runs `npm run check`, pushes, and replies on each open thread; resolving them is yours. With no open thread it refuses with a comment. It never runs on a fork. GitHub never lets you request changes on your own pull request, and the factory opens them as you, so a comment is the way to ask.
- `agent:merge` on a pull request: `.github/workflows/agent-merge.yml` merges `main` into the branch and, when that conflicts, has the agent resolve the conflicts so both sides' changes survive. It runs `npm run check`, pushes, marks a draft ready and merges the pull request into `main`, then comments with how it resolved each conflict. Adding the label is your approval of the merge. Labelled pull requests queue and merge one at a time, oldest label first, and a waiting pull request keeps the label until its turn. When `main` moves during the run, it merges the new `main` in, runs `npm run check` again and pushes, once. It stops with `agent:blocked` and merges nothing when a conflict needs your decision, `npm run check` fails, the new `main` conflicts, `main` moved after the last check, or the branch moved during the run; in the last three cases re-add the label. It never runs on a fork or on a pull request that does not target `main`.
- `agent:in-progress` and `agent:blocked` are set by the workflows. A blocked run's comment quotes why it failed and says how to retry.
- A run that ends in `startup_failure` never ran a step, so it comments nowhere and labels nothing. Every three hours `.github/workflows/agent-watchdog.yml` lists the new ones in one open issue, "Factory: workflow runs failed to start". `gh run view` only says such a run "likely failed because of a workflow file issue". Read the run's web page for the real reason, which can be a repository setting such as the `pull_request_target` policy below.
- Every agent job uploads the agent's Claude Code session files, subagents included, as a `<job>-transcript` artifact kept 14 days, from `.github/actions/agent-transcript`. The run log shows only the agent's shell commands and skill calls. The transcript also holds its file reads and edits, which a retro needs. Anyone signed in to GitHub can download a public repo's artifacts, so the step replaces the OAuth token with `[redacted]` before the upload.
- Each workflow first creates or updates the labels it adds, from `.github/actions/agent-labels`: `agent:in-progress`, `agent:blocked`, `agent:implement`, `agent:review`, `needs-a-human`, `agent:improvement:workaround` and `agent:improvement:pattern`. Change a colour or description there, because the next run undoes a change made in GitHub.
- `agent:local` on an issue: the local loop picks it up.
- `agent:improvement:workaround` or `agent:improvement:pattern` on an issue: a daily hunter filed it. It starts nothing.

## Daily hunters

Two read-only hunters run every second day (odd days of the month), from `.github/workflows/agent-hunt.yml`:

| Workflow | Time (UTC) | Finds | Label | Open cap |
|---|---|---|---|---|
| `agent-workarounds.yml` | 00:00 | workarounds: code that routes around a problem instead of fixing its cause | `agent:improvement:workaround` | 15 |
| `agent-patterns.yml` | 03:00 | conflicting patterns: one job, such as data fetching, error handling or logging, done several ways where one would serve | `agent:improvement:pattern` | 10 |

Each reads the whole repo with four subagents, groups what it finds into patterns and ranks them. A second job files up to five new patterns as issues with the hunter's label, but never past its cap of open ones. At the cap, the run skips the hunt and says so on its summary page. The second job also writes the full ranking, known patterns included, to the run's summary page. A pattern that an issue with either label already describes is not filed again, whether that issue is open or closed as not planned. A hunter's prompt is its definitions in `.sandcastle/agent-workflows/hunt/<hunter>.md`, then the shared `steps.md`.

Run one by hand with `gh workflow run agent-patterns.yml` or `gh workflow run agent-workarounds.yml`, then `gh run watch` to follow it.

The issues only wait. Read each one, settle its open questions, and add `agent:explore` to have it checked first or `agent:implement` to have it built. To keep a workaround or a pattern on purpose, close its issue as **not planned**: the hunters leave it alone from then on. An issue closed as completed comes back if the code still has it.

## The local loop

```sh
cp .sandcastle/.env.example .sandcastle/.env   # CLAUDE_CODE_OAUTH_TOKEN from `claude setup-token`, GH_TOKEN with issue access
npm run sandcastle:build                       # builds the Docker image sandcastle:treino, once and after a change to the Dockerfile, .sandcastle/versions.env or Playwright's version
npm run sandcastle                             # planner, implementers, reviewer, merger, up to 10 rounds
```

A planner picks the unblocked open issues labelled `agent:local`. Up to three implementers build them at once, each on `sandcastle/issue-<n>-<slug>` in its own container, and the reviewer reads each branch. A merger merges them into `sandcastle/run-<time>`, which starts from the branch you ran it on, and the loop takes `agent:local` off each merged issue. Nothing is pushed: review `sandcastle/run-<time>` and merge it to `main` yourself, which closes the issues. Each implementer's and reviewer's screenshots are copied to `.sandcastle/logs/evidence/issue-<n>/`. Docker must be running. The worktrees and logs go to `.sandcastle/worktrees/` and `.sandcastle/logs/`, both gitignored.

## One-time setup

- A fine-grained PAT on this repo only, with Actions, Issues, Pull requests, Contents and Workflows, all read and write, saved as the repo secret `FACTORY_PAT`.
- `claude setup-token`, saved as the repo secret `CLAUDE_CODE_OAUTH_TOKEN`.
- Limit issue and pull request creation to collaborators: the repo is public.
- Create the starting labels: `gh label create agent:implement --color 5319E7`, `gh label create agent:review --color 5319E7`, `gh label create agent:local --color 5319E7`, `gh label create agent:explore --color 5319E7`, `gh label create agent:improvement:workaround --color C5DEF5`, `gh label create agent:improvement:pattern --color BFD4F2` and `gh label create needs-a-human --color D93F0B`.
- On a public repo, allow `pull_request_target` for the merger, Implement PR and the reviewer, and `workflow_dispatch` for the merger, which starts its own next run. GitHub blocks `pull_request_target` there by default, and the three workflows then fail to start:

  ```sh
  gh api -X POST repos/{owner}/{repo}/actions/policies --input - <<'EOF'
  {
    "name": "Factory: allow pull_request_target for the merger, Implement PR and the reviewer",
    "enforcement": "active",
    "conditions": { "workflow_path": { "include": [".github/workflows/agent-merge.yml", ".github/workflows/agent-implement-pr.yml", ".github/workflows/agent-review.yml"], "exclude": [] } },
    "rules": [{ "type": "restrict_action_events", "parameters": { "allowed_events": ["pull_request_target", "issue_comment", "workflow_dispatch"] } }]
  }
  EOF
  ```

- The workflows run from `main`, so the first end-to-end test happens after they merge.
