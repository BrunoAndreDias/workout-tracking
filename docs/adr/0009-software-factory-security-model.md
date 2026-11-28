# The software factory runs on one PAT, kept out of the agent's steps, and a human merges

Treino has a software factory, ported from part one of the course: `agent:implement` on an issue runs `.github/workflows/agent-implement.yml`, which builds the issue and opens a draft pull request, and `agent:review` on that pull request runs `.github/workflows/agent-review.yml`. The agent in both is Claude Code through `@ai-hero/sandcastle`, from `.sandcastle/agent-workflows/`. The workflow files carry no comments; this record holds why they are shaped as they are.

## Who can start it

One label is the whole interface: no comment, no trigger phrase, no mention. A label is an approval only a collaborator can give, and the repository is public, so issue and pull request creation is limited to collaborators. The ticket the implementer reads keeps only the comments of people with write access (`OWNER`, `MEMBER`, `COLLABORATOR`), and drops the factory's own status lines, which carry a hidden `<!-- factory:status -->`.

`issues: labeled` cannot come from a fork. The reviewer runs on `pull_request`, never `pull_request_target`: a fork's pull request gets a read-only token and no secrets, so its run fails at the first `gh` call and a fork is never reviewed. `pull_request_target` would run a stranger's code with this job's secrets.

## Where the tokens go

- `FACTORY_PAT`, a fine-grained PAT on this repository only (Actions, Issues, Pull requests, Contents and Workflows, read and write), does every write: labels, comments, the push, the pull request, the review. One token for the whole factory, because two hops need it anyway. By default the built-in `GITHUB_TOKEN` cannot open a pull request, and a label it applies starts no workflow, so `agent:review` added with it would land and the reviewer would never wake.
- `GITHUB_TOKEN` only checks the code out. `permissions: contents: read` caps it to that.
- `CLAUDE_CODE_OAUTH_TOKEN`, from `claude setup-token`, is the agent's subscription login. Only the agent's step has it.

`GH_TOKEN` is set on each step that calls GitHub, never on the job. The agent's step, and every step that runs code the agent wrote (`npm run check`), has no GitHub token in its environment. The checkout keeps none either (`persist-credentials: false`), so the one step that can push is the one that hands git the token for that command, and it switches hooks off with `core.hooksPath=/dev/null`, so nothing from the repository runs while the token is in reach.

That keeps the token out of the agent's way; it is not a wall. The agent runs on the same machine as the steps that hold the PAT, with no sandbox, and a determined one could leave something behind for them to run. The real defence is who can reach the agent at all: collaborators only.

## What the implementer does

Every run works on a branch of its own, `agent/issue-<n>-<run id>`, so a retry never pushes onto a branch an earlier run left, and two runs on one issue make two pull requests. The agent commits; the repository's pre-commit hook runs on every commit, as `npm ci` turns it on through `prepare`, and the workflow fails if `core.hooksPath` is not `.githooks`. The runner's checkout gets a local `main` that the branch starts from, because the hook refuses a branch missing commits from it. After the agent, the job runs `npm run check` with Playwright's Chromium, `WORKOUT_TEST=1` and a temp `WORKOUT_DB`, and only a passing run pushes and opens the pull request. There is no other CI.

The pull request is always a draft, and the implementer hands it on with `agent:review`. A failed run labels the issue `agent:blocked` and says on the issue how to retry.

## What the reviewer does

It shares nothing with the implementer: no session, no transcript, no scratch files. It starts from a cold checkout and three sources it fetches itself: the diff against the base, `CODING_STANDARDS.md` with the rules table in `AGENTS.md`, and the issue the pull request closes, read from the issue, not from the pull request's description. An implementer that argued itself into a shortcut would argue a reviewer that shares its context into the same one.

It fixes every finding that is not a decision for a person, as commits on the pull request's branch, and leaves the rest as inline comments; findings on lines outside the diff go into the verdict, since GitHub rejects a whole review for one such comment. Its push is never forced. When someone pushed during the run, the fixes go to `<branch>-<run id>` as a draft pull request of their own, and the original gets `agent:blocked`. When a hook says the branch is missing commits from `main`, the reviewer merges `main` rather than rebasing, so the push stays a fast-forward.

Once the verdict is posted, the pull request goes ready for review, on a fail as on a pass. Ready is not approved. A human always merges.

## The local loop

`.sandcastle/main.ts` runs the same implement and review prompts in Docker on the Mac, over issues labelled `agent:local`. It reads `CLAUDE_CODE_OAUTH_TOKEN` and a `GH_TOKEN` from `.sandcastle/.env`, which is gitignored, and Sandcastle passes both into each container. Every merge of a run lands on a `sandcastle/run-<time>` branch that nothing pushes; a person merges it to `main`.

## The feedback button

`Enviar feedback` files an issue with `gh issue create` on the Mac that runs the server, as whoever ran `gh auth login`. It labels the issue `agent:explore`, and because the label comes from a person's `gh` and not from `GITHUB_TOKEN`, it starts the explore run. Explore decides only what goes on to the implementer; anything that is not an easy call waits for a person. Under `WORKOUT_TEST=1`, which every test and agent server sets, the button is absent and `POST /api/feedback` answers 404, so no test or agent ever files a real issue.

## Consequences

The workflows run from `main`, so a change to them is tested only after it merges. A run that fails `npm run check` pushes nothing: retrying rebuilds the issue from scratch.
