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

That rule lives once, as `isTrustedComment` in `.sandcastle/agent-workflows/shared/trusted-comments.ts`. Explore pipes `gh`'s JSON through `trusted-comments-cli.ts`, the implementer and reviewer through `ticket-cli.ts`, and the spec chain and Implement PR call it from TypeScript. Explore and the implementer run it from the default branch's checkout, in a step before the agent starts. The reviewer runs it from the pull request's checkout, the same trust as its workflow file, which `pull_request` also reads from the branch.

The exception is Implement PR, which also runs on `issue_comment`. GitHub never lets a pull request's author request changes on it. The factory opens every pull request as the owner through `FACTORY_PAT`, so a comment is the owner's only way to ask for changes. The job runs only for a comment on a pull request whose `author_association` is `OWNER`, so a member or a stranger cannot start it. It skips any comment holding `<!-- factory:`. The factory posts as the owner too, and every comment it writes carries such a marker, so its own comments never start a run. The job's `if` checks for the trigger words before the job starts, so an unrelated comment never takes the concurrency group's one pending slot.

`issues: labeled` cannot come from a fork. A label on a pull request fires `pull_request`, not `issues`, and the implementer also skips any issue that is a pull request.

The reviewer runs on `pull_request`. A fork's pull request gets a read-only token and no secrets, so its run fails at the first `gh` call and a fork is never reviewed.

Implement PR runs on `pull_request_target`, because GitHub does not run `pull_request` workflows on a pull request with a merge conflict. A branch behind `main` is one of the commonest things a review asks to fix, so on `pull_request` the label would land and nothing would run. `pull_request_target` runs from `main` with secrets whatever the pull request's state, so it would hand a fork's code those secrets. Its first step therefore refuses, with a comment and before any checkout, any pull request that is not open or whose head repository is not this one. What runs after that is a branch only collaborators and the factory can push to, the same trust the reviewer has.

## Where the tokens go

- `FACTORY_PAT`, a fine-grained PAT on this repository only (Actions, Issues, Pull requests, Contents and Workflows, read and write), does every write. One token serves the whole factory because two hops need it anyway. By default `GITHUB_TOKEN` cannot open a pull request, and a label it applies starts no workflow, so the next agent would never wake.
- `GITHUB_TOKEN` only checks the code out, capped by `permissions: contents: read`.
- `CLAUDE_CODE_OAUTH_TOKEN`, from `claude setup-token`, is the agent's subscription login. Only the agent's step has it.

`GH_TOKEN` is set on each step that calls GitHub, never on the job. The agent's step, and every step that runs code the agent wrote, such as `npm run check`, has no GitHub token. The checkout keeps none either (`persist-credentials: false`). A step that pushes, the composite action `.github/actions/agent-push` or the merger's step that merges a new `main` in, hands git the token for that command and sets `core.hooksPath=/dev/null`, so nothing from the repository runs while the token is in reach.

This keeps the token out of the agent's way, but it is not a wall. The agent runs unsandboxed on the same machine as the steps that hold the PAT, and a determined agent could leave something behind for them to run. The real defence is who can reach the agent at all, which is collaborators only.

## What each workflow does

Each workflow's own steps, and how each keeps to the rules above, are in [the factory workflows](../factory-workflows.md), part of this record.

## Failure reasons

Every agent script writes `$OUTPUT_DIR/failure_reason.txt` before it exits non-zero, through `withFailureReason` and `fail` in `.sandcastle/agent-workflows/shared/common.ts`. So does every later workflow step that can fail on its own account. The `agent:blocked` comment quotes the file, or says no reason file was written. The comment is posted with `--body-file`, so a shell never runs the reason. A failed label or comment edit fails its step ([ADR-0018](0018-a-factory-label-edit-fails-its-step.md)).

## The shared setup

The steps every agent job needs live once in the composite action `.github/actions/agent-setup`. [ADR-0010](0010-factory-agents-verify-and-show-evidence.md) explains its skills and smoke check. A local action loads from the checkout, so on Implement PR it is the pull request's copy. It gets no token, the same trust as `npm ci` running the branch's `prepare` script.

The labels the workflows add are defined once, with their colours and descriptions, in the composite action `.github/actions/agent-labels`. In each workflow, the first job that changes a label runs it as its first step, with `FACTORY_PAT`. It runs `gh label create --force`, which creates or updates a label and fails only on a real error, such as a bad token. The workflows load it from `main` by its full name, not from the checkout, because it holds the PAT and on Implement PR the checkout is the pull request's branch. That keeps `agent-setup` free of tokens.

Three more composite actions hold steps every agent job repeated. `agent-check` runs `npm run check` before a push and writes the failure reason when it fails. A job trusts the check stamp only when it passes `trust-stamp` ([the factory workflows](../factory-workflows.md)). `agent-push` pushes with the PAT and writes the failure reason when the push fails, and `agent-failure-reason` renders the reason the `agent:blocked` comment quotes. All three load from `main` by full name, not from the checkout. `agent-push` holds the PAT, and `agent-failure-reason` runs in jobs whose later steps hold it. Explore's finish job has no checkout to load from. `agent-check` gets no token and runs the checkout's own `npm run check`, but a pull request branch made before it existed has no copy of it, and Implement PR does not merge `main` in first.

## The local loop

`.sandcastle/main.ts` runs the same implement and review prompts in Docker on the Mac, over issues labelled `agent:local`. It reads its tokens from the gitignored `.sandcastle/.env`. Each run's merges land on a `sandcastle/run-<time>` branch that nothing pushes, and a person merges it to `main`.

## The feedback button

`Enviar feedback` files an issue with `gh` on the Mac that runs the server, as whoever ran `gh auth login`. The issue gets `agent:explore`, and because the label comes from a person's `gh`, it starts explore. Explore passes on only the easy calls. Under `WORKOUT_TEST=1` the button is absent and `POST /api/feedback` answers 404, so no test or agent files a real issue.

The label lets an issue skip a collaborator, so `POST /api/feedback` takes only a JSON `content-type` with an `Origin` that names the host the request was sent to. The iPhone loads the app from the same server, so its button passes. A page on another site cannot send JSON cross-origin without a CORS preflight the server never answers, and it cannot forge `Origin`. A LAN device under `npm run serve:phone` can still write the request by hand. Such a device can already change every stored document through the store API, which has no login either (README, Same Wi-Fi), so `serve:phone` belongs on a trusted network. A body over 64 KiB gets 413 (ADR-0023).

## Consequences

The workflows run from `main`, so a change to them is tested only after it merges. The local loop has no explore and no Implement PR. A run that fails `npm run check` pushes nothing, so a retry rebuilds the issue from scratch. On a spec, only the failed sub-issue is rebuilt.
