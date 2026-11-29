# The software factory runs on one PAT, kept out of the agent's steps, and a human merges

Treino has a software factory, ported from part one of the course: `agent:explore` on an issue runs `.github/workflows/agent-explore.yml`, which checks every waiting issue against the code and hands the easy calls on; `agent:implement` on an issue runs `.github/workflows/agent-implement.yml`, which builds the issue and opens a draft pull request; `agent:review` on that pull request runs `.github/workflows/agent-review.yml`; and the owner's "address the comments" comment, or `agent:implement`, on a pull request runs `.github/workflows/agent-implement-pr.yml`, which fixes the open comment threads. A daily schedule runs `.github/workflows/agent-workarounds.yml`, which files the workarounds it finds as issues. The agent in both is Claude Code through `@ai-hero/sandcastle`, from `.sandcastle/agent-workflows/`. The workflow files carry no comments; this record holds why they are shaped as they are.

## Who can start it

Labels are the interface, with one exception below. A label is an approval only a collaborator can give, and the repository is public, so issue and pull request creation is limited to collaborators. The ticket the implementer reads keeps only the comments of people with write access (`OWNER`, `MEMBER`, `COLLABORATOR`), and drops the factory's own status lines, which carry a hidden `<!-- factory:status -->`.

The exception is Implement PR, which also runs on `issue_comment`. GitHub never lets a pull request's author request changes on it, and the factory opens every pull request as the owner through `FACTORY_PAT`, so the owner's only way to ask for changes on their own pull request is a comment. The job runs only for a comment on a pull request whose `author_association` is `OWNER`, so a member or a stranger cannot start it. It skips any comment holding `<!-- factory:`: the factory posts as the owner too, and every comment it writes carries a marker (`factory:status`, `factory:summary`, `factory:review`, `factory:reply`), so its own comments never start a run. The first line must start with a verb such as address or fix and name comments, review, feedback or threads within 40 characters; the job's `if` checks for one of those words first, so an unrelated comment never takes the concurrency group's one pending slot.

`issues: labeled` cannot come from a fork. A label on a pull request fires `pull_request`, not `issues`, and `agent-implement.yml` also skips any event whose issue is a pull request, so `agent:implement` on a pull request never starts the issue implementer.

The reviewer runs on `pull_request`: a fork's pull request gets a read-only token and no secrets, so its run fails at the first `gh` call and a fork is never reviewed.

Implement PR runs on `pull_request_target`. GitHub does not run `pull_request` workflows on a pull request with a merge conflict, and a branch that fell behind `main` is one of the commonest things a review asks to fix, so on `pull_request` the label would land and nothing would run. `pull_request_target` runs the workflow from `main`, with secrets, whatever the pull request's state, which is what makes it dangerous: it would hand a fork's code this job's secrets. Its first step therefore refuses, with a comment and before any checkout, any pull request whose head repository is not this one, and any that is not open. What runs after that is a branch of this repository, which only collaborators and the factory can push to, the same trust the reviewer has.

## Where the tokens go

- `FACTORY_PAT`, a fine-grained PAT on this repository only (Actions, Issues, Pull requests, Contents and Workflows, read and write), does every write: labels, comments, the push, the pull request, the review. One token for the whole factory, because two hops need it anyway. By default the built-in `GITHUB_TOKEN` cannot open a pull request, and a label it applies starts no workflow, so `agent:review` added with it would land and the reviewer would never wake.
- `GITHUB_TOKEN` only checks the code out. `permissions: contents: read` caps it to that.
- `CLAUDE_CODE_OAUTH_TOKEN`, from `claude setup-token`, is the agent's subscription login. Only the agent's step has it.

`GH_TOKEN` is set on each step that calls GitHub, never on the job. The agent's step, and every step that runs code the agent wrote (`npm run check`), has no GitHub token in its environment. The checkout keeps none either (`persist-credentials: false`), so the one step that can push is the one that hands git the token for that command, and it switches hooks off with `core.hooksPath=/dev/null`, so nothing from the repository runs while the token is in reach.

That keeps the token out of the agent's way; it is not a wall. The agent runs on the same machine as the steps that hold the PAT, with no sandbox, and a determined one could leave something behind for them to run. The real defence is who can reach the agent at all: collaborators only.

## What the implementer does

Every run works on a branch of its own, `agent/issue-<n>-<run id>`, so a retry never pushes onto a branch an earlier run left, and two runs on one issue make two pull requests. The agent commits; the repository's pre-commit hook runs on every commit, as `npm ci` turns it on through `prepare`, and the workflow fails if `core.hooksPath` is not `.githooks`. The runner's checkout gets a local `main` that the branch starts from, because the hook refuses a branch missing commits from it. After the agent, the job runs `npm run check` with Playwright's Chromium, `WORKOUT_TEST=1` and a temp `WORKOUT_DB`, and only a passing run pushes and opens the pull request. There is no other CI.

The pull request is always a draft, and the implementer hands it on with `agent:review`. A failed run labels the issue `agent:blocked` and says on the issue how to retry.

## What explore does

Explore is the cheap run in front of the implementer, and it is read-only by construction, not by request. It explores every open `agent:explore` issue as one batch, so duplicates meet. The explore job's checkout keeps no credentials and `FACTORY_PAT` reaches one step, the one that lists the batch with `gh` and `jq` before the agent exists. The agent holds only `CLAUDE_CODE_OAUTH_TOKEN`, reproduces issues with verify-treino on port 5190 and a temp database, and returns a plan: one entry per issue with a closed verdict, `easy-call`, `needs-a-human` or `blocked`, and the comment to post. The job fails if the agent changed the checkout.

A second job, apply, runs no agent and checks nothing out, so nothing from the repository runs beside the PAT. It refuses the whole plan when an issue is missing or doubled, a tag is unknown, a comment is empty or a duplicate points at no surviving issue; every issue in the batch then gets `agent:blocked`. Otherwise it posts each comment, closes duplicates onto the oldest issue, and branches on the tag: `easy-call` gets `agent:implement`, applied with the PAT so the implementer wakes, and anything else gets `needs-a-human` and waits. Explore's comments carry no status marker, because they are the evidence the implementer reads.

## What the workaround hunter does

The workaround hunter runs every day at 00:00 UTC, or by hand through `workflow_dispatch`. No label starts it, and its only inputs are the checkout and the open `agent:improvements` issues, which only the factory and collaborators file. It is split the way explore is. In the hunt job, `FACTORY_PAT` reaches one step, before the agent exists, which lists the open `agent:improvements` issues with `gh` and `jq` so the agent can tell a known pattern from a new one. The agent holds only `CLAUDE_CODE_OAUTH_TOKEN`, the checkout keeps no credentials, and the job fails if the agent changed a tracked file. The plan crosses to the apply job as an artifact.

The apply job runs no agent. It checks out without credentials, installs with `npm ci --ignore-scripts` so no package script runs, and checks the plan again against the zod schema in `.sandcastle/agent-workflows/workarounds/plan-schema.ts`, in a step with no token. A plan that fails the schema, including one with more than ten issues or a title over 80 characters, is refused whole and nothing is filed. Otherwise the one step with the PAT writes the report to the run summary and files each issue with `agent:improvements` and no `agent:*` label that starts a run. No `if:` gate matches `agent:improvements`, so an issue waits until a person adds `agent:explore` or `agent:implement`. Ten is the cap per run, and 15 the cap on open `agent:improvements` issues, so the queue stays short enough to read. The hunt job's first step counts them: with 15 open it skips the agent and the apply job, and otherwise it writes the room left to `/tmp/workarounds/room.txt` for the agent. The apply job counts again before filing and files no more than the room left, in rank order. The patterns left out stay in the report and come back the next day if they are still there. With no issue to comment on, a failed run writes its reason to the run summary.

The subscription behind `CLAUDE_CODE_OAUTH_TOKEN` has a usage cap, so the hunt has a budget of four subagents: the prompt asks for four, one per area, each spawned once. `claudeAgent()` backs that for every factory agent with two Claude Code environment variables, found in Claude Code 2.1.332 ([ADR-0010](0010-factory-agents-verify-and-show-evidence.md)): `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS=4` refuses a fifth subagent while four are running, and `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1` stops a subagent from spawning its own. Claude Code has no cap on the total a session spawns, so only the prompt holds back a fifth subagent started after one of the four has returned.

## What the reviewer does

It shares nothing with the implementer: no session, no transcript, no scratch files. It starts from a cold checkout and three sources it fetches itself: the diff against the base, `CODING_STANDARDS.md` with the rules table in `AGENTS.md`, and the issue the pull request closes, read from the issue, not from the pull request's description. An implementer that argued itself into a shortcut would argue a reviewer that shares its context into the same one.

It fixes every finding that is not a decision for a person, as commits on the pull request's branch, and leaves the rest as inline comments on one `COMMENT` review whose body is the verdict; findings on lines outside the diff go into the verdict, since GitHub rejects a whole review for one such comment. Its push is never forced. When someone pushed during the run, the fixes go to `<branch>-<run id>` as a draft pull request of their own, and the original gets `agent:blocked`. When a hook says the branch is missing commits from `main`, the reviewer merges `main` rather than rebasing, so the push stays a fast-forward.

Once the verdict is posted, the pull request goes ready for review, on a fail as on a pass. Ready is not approved. A human always merges.

## What Implement PR does

It acts on every open thread: unresolved, with a comment from an owner, member or collaborator, and a last comment that is not the factory's own answer. Implement PR marks each reply it posts with `<!-- factory:reply -->`, so a thread it answered waits until the owner writes in it again, and then only the comments after that answer are to act on. The reviewer bot's threads count. Before, it acted on the latest "Request changes" review, which the owner can never submit on a pull request the factory opened as them. The comment that started the run reaches the agent as the owner's ask. Everything else, reviews, resolved and answered threads and other comments, reaches it as context it must not act on. `.sandcastle/agent-workflows/implement-pr/select-feedback.ts` makes that choice as a pure function, tested apart from GitHub. A pull request with no open thread is refused with a comment.

The reviews, threads and comments are fetched with the PAT before the checkout; the choice runs after it, with no token. The agent commits on the branch and names a reply per thread. The workflow runs `npm run check`, then pushes with `--force-with-lease` against the head SHA it read in its first step: a branch that moved during the run fails it, with that as the reason, and nothing is pushed or answered. It then replies on every open thread, saying so where the agent gave no answer, and posts the agent's summary. It never resolves a thread; that is the owner's.

The reviewer and Implement PR share the concurrency group `agent-pr-<n>`, so they never push to one branch at once.

## Failure reasons

Every agent script writes `$OUTPUT_DIR/failure_reason.txt` before it exits non-zero, through `withFailureReason` and `fail` in `.sandcastle/agent-workflows/shared/common.ts`, and so does every workflow step after the agent that can fail on its own account: no commits, uncommitted changes, `npm run check`, a rejected push, a refused plan. The `agent:blocked` comment on explore, implement, review and Implement PR quotes the file, or says that no reason file was written. Explore's reason crosses jobs as a job output. The comment is posted with `--body-file`, so the reason is never run by a shell.

## The shared setup

The steps every agent job needs, Node, `npm ci`, a pinned Claude Code with Matt Pocock's skills, Chromium, a temp `WORKOUT_DB` with `WORKOUT_TEST=1`, a smoke check that verify-treino can drive the app, the bot's git identity and the check that `core.hooksPath` is `.githooks`, live once in the composite action `.github/actions/agent-setup`. [ADR-0010](0010-factory-agents-verify-and-show-evidence.md) explains the skills, the smoke check and what the agents must show. A local action loads from the checkout, so on Implement PR it is the pull request's copy. It gets no token, which is the same trust as `npm ci` running the branch's `prepare` script.

## The local loop

`.sandcastle/main.ts` runs the same implement and review prompts in Docker on the Mac, over issues labelled `agent:local`. It reads `CLAUDE_CODE_OAUTH_TOKEN` and a `GH_TOKEN` from `.sandcastle/.env`, which is gitignored, and Sandcastle passes both into each container. Every merge of a run lands on a `sandcastle/run-<time>` branch that nothing pushes; a person merges it to `main`.

## The feedback button

`Enviar feedback` files an issue with `gh issue create` on the Mac that runs the server, as whoever ran `gh auth login`. It labels the issue `agent:explore`, and because the label comes from a person's `gh` and not from `GITHUB_TOKEN`, it starts the explore run. Explore decides only what goes on to the implementer; anything that is not an easy call waits for a person. Under `WORKOUT_TEST=1`, which every test and agent server sets, the button is absent and `POST /api/feedback` answers 404, so no test or agent ever files a real issue.

The label is what lets an issue skip a collaborator, so `POST /api/feedback` takes only a request whose `content-type` is `application/json` and whose `Origin` header names the host the request was sent to. The iPhone loads the app from the same server, so its button is same-origin and passes. This blocks cross-site requests from a browser: a page on another site, open in the owner's browser or on any phone on the Wi-Fi, cannot send JSON to another origin without a CORS preflight the server never answers, and its browser sets an `Origin` it cannot forge. It cannot block a device on the LAN under `npm run serve:phone` that writes the request by hand, with whatever `Origin` and `content-type` it likes. Such a device can already read and change every stored document through the store API, which has no login either (README, Same Wi-Fi), so `serve:phone` belongs on a network you trust. A body over 64 KiB is answered 413 and the connection closed, without reading the rest.

## Consequences

The workflows run from `main`, so a change to them is tested only after it merges. The local loop has no explore and no Implement PR. A run that fails `npm run check` pushes nothing: retrying rebuilds the issue from scratch.
