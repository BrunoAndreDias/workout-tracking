# The software factory runs on one PAT, kept out of the agent's steps, and a human decides every merge

Treino has a software factory, ported from part one of the course. Its workflows in `.github/workflows/agent-*.yml` are these:

- `agent:explore` on issues runs explore, which checks each waiting issue against the code and hands the easy calls on.
- `agent:implement` on an issue runs the implementer, which builds it and opens a draft pull request. On a spec with sub-issues it runs the spec chain instead.
- `agent:review` on a pull request runs the reviewer.
- The owner's "address the comments" comment, or `agent:implement`, on a pull request runs Implement PR, which fixes the open comment threads.
- `agent:merge` on a pull request runs the merger, which merges `main` into the branch, resolves any conflicts and merges the pull request.
- A daily schedule runs the workaround and pattern hunters, which file what they find as issues.

The agent is Claude Code through `@ai-hero/sandcastle`, from `.sandcastle/agent-workflows/`. The workflow files carry no comments, so this record holds why they are shaped as they are.

## Who can start it

Labels are the interface, with one exception below. A label is an approval only a collaborator can give. The repository is public, so only collaborators can create issues and pull requests. The ticket the implementer reads keeps only comments from people with write access (`OWNER`, `MEMBER`, `COLLABORATOR`). It drops the factory's own status lines, which carry a hidden `<!-- factory:status -->`.

That rule lives once, as `isTrustedComment` in `.sandcastle/agent-workflows/shared/trusted-comments.ts`. Explore, the implementer and the reviewer pipe `gh`'s JSON through `trusted-comments-cli.ts`, and the spec chain and Implement PR call it from TypeScript. Explore and the implementer run it from the default branch's checkout, in a step before the agent starts. The reviewer runs it from the pull request's checkout, the same trust as its workflow file, which `pull_request` also reads from the branch.

The exception is Implement PR, which also runs on `issue_comment`. GitHub never lets a pull request's author request changes on it. The factory opens every pull request as the owner through `FACTORY_PAT`, so a comment is the owner's only way to ask for changes. The job runs only for a comment on a pull request whose `author_association` is `OWNER`, so a member or a stranger cannot start it. It skips any comment holding `<!-- factory:`. The factory posts as the owner too, and every comment it writes carries such a marker, so its own comments never start a run. The job's `if` checks for the trigger words before the job starts, so an unrelated comment never takes the concurrency group's one pending slot.

`issues: labeled` cannot come from a fork. A label on a pull request fires `pull_request`, not `issues`, and the implementer also skips any issue that is a pull request.

The reviewer runs on `pull_request`. A fork's pull request gets a read-only token and no secrets, so its run fails at the first `gh` call and a fork is never reviewed.

Implement PR runs on `pull_request_target`, because GitHub does not run `pull_request` workflows on a pull request with a merge conflict. A branch behind `main` is one of the commonest things a review asks to fix, so on `pull_request` the label would land and nothing would run. `pull_request_target` runs from `main` with secrets whatever the pull request's state, so it would hand a fork's code those secrets. Its first step therefore refuses, with a comment and before any checkout, any pull request that is not open or whose head repository is not this one. What runs after that is a branch only collaborators and the factory can push to, the same trust the reviewer has.

## Where the tokens go

- `FACTORY_PAT`, a fine-grained PAT on this repository only (Actions, Issues, Pull requests, Contents and Workflows, read and write), does every write. One token serves the whole factory because two hops need it anyway. By default `GITHUB_TOKEN` cannot open a pull request, and a label it applies starts no workflow, so the next agent would never wake.
- `GITHUB_TOKEN` only checks the code out, capped by `permissions: contents: read`.
- `CLAUDE_CODE_OAUTH_TOKEN`, from `claude setup-token`, is the agent's subscription login. Only the agent's step has it.

`GH_TOKEN` is set on each step that calls GitHub, never on the job. The agent's step, and every step that runs code the agent wrote, such as `npm run check`, has no GitHub token. The checkout keeps none either (`persist-credentials: false`). The one step that pushes hands git the token for that command and sets `core.hooksPath=/dev/null`, so nothing from the repository runs while the token is in reach.

This keeps the token out of the agent's way, but it is not a wall. The agent runs unsandboxed on the same machine as the steps that hold the PAT, and a determined agent could leave something behind for them to run. The real defence is who can reach the agent at all, which is collaborators only.

## What the implementer does

Every run works on its own branch, `agent/issue-<n>-<run id>`, so a retry never pushes onto a branch an earlier run left. The repository's pre-commit hook runs on every agent commit, and the workflow fails if `core.hooksPath` is not `.githooks`. The checkout gets a local `main` for the branch to start from, and the hook refuses a branch missing commits from `origin/main`, the base its pull request merges into. It reads `origin/main` and not local `main`, so another session's unpushed commit on `main` never blocks a branch. After the agent, the job runs `npm run check`, and only a passing run pushes and opens the pull request. A passing `npm run check` stamps the working tree's hash in `.git/treino-check-passed` (`.sandcastle/agent-workflows/shared/check-stamp.ts`). When the agent's last run of it passed on the exact tree it committed, the job skips the second run and saves the minutes its browser checks take. The stamp trusts the agent as far as the rest of this section does: a determined agent could forge it, as it could leave something behind for a later step. Only the implementer, the spec chain and Implement PR trust it. A human reads their work before it lands, and the reviewer reads the first two's. The reviewer and the merger never read the stamp, because no agent reads what they push before it can land on `main`. The local pre-push hook ignores the stamp. There is no other CI.

The pull request is always a draft, and the implementer hands it on with `agent:review`. A failed run labels the issue `agent:blocked` and says how to retry.

## What the spec chain does

A spec is an issue with sub-issues. `agent:implement` starts both implement workflows, and each leaves the other's issues alone. `agent-implement.yml` refuses a sub-issue with `agent:blocked` and names the spec to label instead, because a sub-issue built on its own would get a pull request beside the spec's.

Each run builds one sub-issue, so a run fits in the job's hour and the agent's budget. `.sandcastle/agent-workflows/implement-spec/next-sub-issue.ts` picks the first open sub-issue in list order with no open blocker in GitHub's native dependencies. course-video-manager takes the first open one, which can build a step before the step it waits on. The run refuses a spec it cannot advance with `agent:blocked` and the reason.

A spec has one branch, `spec/<n>-<slug>`, and one pull request. A later run finds the branch by its `spec/<n>` prefix, so a renamed spec keeps its branch. Each run merges `main` into the branch, because the hook refuses a branch missing commits from `main`. A conflict fails the run for a person to merge. The agent gets the implement prompt with `implement-spec/prompt.md` after it, so a fix to the implement prompt reaches both. It only adds commits, so the push is a fast-forward, never forced. A passing run closes its sub-issue with a comment naming the commit. The first run opens the draft pull request with `Closes #<spec>`, so the reviewer reads the spec as its ticket. A later run posts its body and screenshots as a comment, so every sub-issue keeps its evidence.

While open sub-issues remain, the run re-adds `agent:implement` to the spec with the PAT, which starts the next run. When none remain, it labels the pull request `agent:review`. A failed run labels the spec `agent:blocked`. Re-adding `agent:implement` retries from the first sub-issue that can start.

## What explore does

Explore is the cheap run in front of the implementer. It is read-only by construction, not by request. It takes every open `agent:explore` issue as one batch, so duplicates meet. `FACTORY_PAT` reaches one step, which lists the batch before the agent exists. The agent holds only `CLAUDE_CODE_OAUTH_TOKEN` and returns a plan with a verdict per issue (`easy-call`, `needs-a-human` or `blocked`) and the comment to post. The job fails if the agent changed the checkout.

A second job, apply, runs no agent and checks nothing out, so nothing from the repository runs beside the PAT. It refuses a malformed plan whole, and every issue in the batch then gets `agent:blocked`. Otherwise it posts the comments, closes duplicates onto the oldest issue, and gives `easy-call` issues `agent:implement` with the PAT so the implementer wakes. Anything else gets `needs-a-human` and waits for a person. Explore's comments carry no status marker, because they are the evidence the implementer reads.

## What the daily hunters do

No label starts the workaround or pattern hunter, which share `agent-hunt.yml`. A hunter's only inputs are the checkout and the open `agent:improvement:*` issues, which only the factory and collaborators file. It is split the way explore is. In the hunt job, `FACTORY_PAT` reaches one step before the agent, which lists the known issues so the agent can tell a known pattern from a new one. The job fails if the agent changed a tracked file.

The apply job runs no agent. It installs with `npm ci --ignore-scripts`, so no package script runs, and checks the plan against `.sandcastle/agent-workflows/hunt/plan-schema.ts` in a step with no token. A plan that fails is refused whole. Only then does the one step with the PAT file each issue with the hunter's label and no label that starts a run, so an issue waits until a person adds `agent:explore` or `agent:implement`. A run files at most ten issues, and no run files past its hunter's cap of open ones, so the queue stays short enough to read. Patterns left out stay in the report and come back the next day if they still exist. With no issue to comment on, a failed run writes its reason to the run summary.

The subscription behind `CLAUDE_CODE_OAUTH_TOKEN` has a usage cap, so the hunt asks for four subagents, one per area. `claudeAgent()` backs that for every factory agent with two Claude Code variables ([ADR-0010](0010-factory-agents-verify-and-show-evidence.md)). `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS=4` refuses a fifth subagent while four run, and `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1` stops a subagent from spawning its own. Claude Code has no cap on the total, so only the prompt holds back a fifth subagent started after one returns.

## What the reviewer does

It shares nothing with the implementer: no session, no transcript, no scratch files. It starts from a cold checkout and fetches three sources itself:

- the diff against the base,
- `CODING_STANDARDS.md` with the rules table in `AGENTS.md`,
- the issue the pull request closes, read from the issue and not from the pull request's description, with the comments of people with write access, as the implementer reads it, since the owner answers open questions there.

An implementer that argued itself into a shortcut would argue a reviewer that shares its context into the same one.

It commits a fix for every finding that is not a decision for a person. It leaves the rest as inline comments on one `COMMENT` review whose body is the verdict. Findings on lines outside the diff go into the verdict, since GitHub rejects a whole review for one such comment. Its push is never forced. When the review made commits, the job runs `npm run check` on the tree it pushes, after `npm ci` when its merge of `main` changed the lockfile, and ignores the stamp. The push turns hooks off, so the pre-push hook never checks the fixes, and a human can merge them with the button with no merger run in between. A failing check pushes nothing, still posts the verdict, and labels the pull request `agent:blocked`. So do uncommitted changes. A bad verdict (ADR-0010) posts nothing and blocks. When someone pushed during the run, the fixes go to `<branch>-<run id>` as a draft pull request of their own, and the original gets `agent:blocked`. It merges `main` rather than rebasing, so the push stays a fast-forward.

Once the verdict is posted, the pull request goes ready for review, on a fail as on a pass, unless an earlier step failed. Ready is not approved. A human decides every merge: with the merge button, or by adding `agent:merge`.

## What Implement PR does

It acts on every open thread. An open thread is unresolved, has a comment from someone with write access, and does not end on the factory's own answer. Each reply carries `<!-- factory:reply -->`, so an answered thread waits until the owner writes in it again. Each finding the reviewer leaves carries `<!-- factory:finding -->` and waits the same way. The reviewer posts as the owner, so without the marker its decision questions would read as the owner's requests, and the agent would answer them itself. Implement PR used to act on the latest "Request changes" review, which the owner can never submit on a pull request the factory opened as them. The comment that started the run reaches the agent as the owner's ask. Everything else reaches it as context it must not act on. `.sandcastle/agent-workflows/implement-pr/select-feedback.ts` makes that choice as a pure function, tested apart from GitHub.

The PAT fetches the threads before the checkout, and the choice runs after it with no token. The push uses `--force-with-lease` against the head SHA read in the first step, so a branch that moved during the run fails it and nothing is pushed or answered. It never resolves a thread, because that is the owner's call.

The reviewer, Implement PR and the merger share the concurrency group `agent-pr-<n>`, so they never push to one branch at once.

## What the merger does

The merger is the one agent that merges into `main`. It is ported from the `agent:update-branch` workflow in Matt Pocock's Sandcastle, which resolves the conflicts and stops, with a last step added that merges. The label is the owner's approval of the merge: only a collaborator can add it, and adding it says "this goes in". Nothing adds it for the owner, and no agent holds a token that could.

It runs on `pull_request_target` for the reason Implement PR does: a pull request with a conflict is exactly the one it must run on. Its first step refuses, with a comment and before any checkout, a pull request that is not open, is from a fork, or does not target `main`. It removes the label first, so the label never lingers as a standing approval.

The workflow merges `origin/main` into the branch in a shell step, before any script from the repository runs. A branch made before `agent:merge` existed has no `merge.ts`, and the merge brings it in from `main`. A branch that already has `main`, or that merges cleanly, needs no agent. On a conflict, `.sandcastle/agent-workflows/merge/merge.ts` runs the agent. The agent, with no GitHub token, resolves the conflict, keeping both sides' intents, or the pull request's goal where they cannot both stand. It invents no behaviour. A conflict that needs a person's decision comes back as `safeToMerge: false`, and the run fails without pushing, quoting the agent's account of the conflict. The script also fails when conflicts are left, the merge is uncommitted, or the branch no longer contains `main`.

Then `npm run check` runs, always and without reading the stamp, since this tree is what lands on `main`, after `npm ci` when the merge changed the lockfile. The push is a fast-forward with `--force-with-lease` against the head SHA the first step read. Before merging, the job reads `main` again. If it moved during the run, `npm run check` did not test what would land, so the job merges the new `main` in, runs `npm run check` again and pushes, up to three times. A new `main` that conflicts stops the run with `agent:blocked`, for the agent to resolve on the next `agent:merge`. Otherwise it marks a draft ready and runs `gh pr merge --merge --match-head-commit`, so GitHub merges only the commit that passed. The repository deletes the merged branch.

## Failure reasons

Every agent script writes `$OUTPUT_DIR/failure_reason.txt` before it exits non-zero, through `withFailureReason` and `fail` in `.sandcastle/agent-workflows/shared/common.ts`. So does every later workflow step that can fail on its own account. The `agent:blocked` comment quotes the file, or says no reason file was written. The comment is posted with `--body-file`, so a shell never runs the reason. A failed label or comment edit fails its step ([ADR-0018](0018-a-factory-label-edit-fails-its-step.md)).

## The shared setup

The steps every agent job needs live once in the composite action `.github/actions/agent-setup`. [ADR-0010](0010-factory-agents-verify-and-show-evidence.md) explains its skills and smoke check. A local action loads from the checkout, so on Implement PR it is the pull request's copy. It gets no token, the same trust as `npm ci` running the branch's `prepare` script.

The labels the workflows add are defined once, with their colours and descriptions, in the composite action `.github/actions/agent-labels`. In each workflow, the first job that changes a label runs it as its first step, with `FACTORY_PAT`. It runs `gh label create --force`, which creates or updates a label and fails only on a real error, such as a bad token. The workflows load it from `main` by its full name, not from the checkout, because it holds the PAT and on Implement PR the checkout is the pull request's branch. That keeps `agent-setup` free of tokens.

## The local loop

`.sandcastle/main.ts` runs the same implement and review prompts in Docker on the Mac, over issues labelled `agent:local`. It reads its tokens from the gitignored `.sandcastle/.env`. Each run's merges land on a `sandcastle/run-<time>` branch that nothing pushes, and a person merges it to `main`.

## The feedback button

`Enviar feedback` files an issue with `gh` on the Mac that runs the server, as whoever ran `gh auth login`. The issue gets `agent:explore`, and because the label comes from a person's `gh`, it starts explore. Explore passes on only the easy calls. Under `WORKOUT_TEST=1` the button is absent and `POST /api/feedback` answers 404, so no test or agent files a real issue.

The label lets an issue skip a collaborator, so `POST /api/feedback` takes only a JSON `content-type` with an `Origin` that names the host the request was sent to. The iPhone loads the app from the same server, so its button passes. A page on another site cannot send JSON cross-origin without a CORS preflight the server never answers, and it cannot forge `Origin`. A LAN device under `npm run serve:phone` can still write the request by hand. Such a device can already change every stored document through the store API, which has no login either (README, Same Wi-Fi), so `serve:phone` belongs on a trusted network. A body over 64 KiB is read to its end and gets 413 ([ADR-0023](0023-one-body-reader-drains-then-413.md)).

## Consequences

The workflows run from `main`, so a change to them is tested only after it merges. The local loop has no explore and no Implement PR. A run that fails `npm run check` pushes nothing, so a retry rebuilds the issue from scratch. On a spec, only the failed sub-issue is rebuilt.
