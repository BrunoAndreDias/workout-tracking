# The software factory runs on one PAT, in jobs apart from the agent's, and a human decides every merge

Treino has a software factory, ported from part one of the course. `docs/software-factory.md` lists its workflows and [the factory workflows](../factory-workflows.md), part of this record, gives each one's steps. The agent is Claude Code through `@ai-hero/sandcastle`. The workflow files carry no comments, so this record holds why they are shaped as they are.

## Who can start it

Labels are the interface, with one exception below. A label is an approval only a collaborator can give. The repository is public, so only collaborators can create issues and pull requests. The ticket an agent reads keeps only comments from people with write access (`OWNER`, `MEMBER`, `COLLABORATOR`), and drops the factory's own status lines, which carry a hidden `<!-- factory:status -->`.

That rule lives once, as `isTrustedComment` in `.sandcastle/agent-workflows/shared/trusted-comments.ts`, and always runs from `main`'s checkout before the agent starts. Explore, the spec chain, Implement PR and the reviewer run it in their prepare job. The implementer runs it in its agent job, whose checkout is `main`, before the agent step. No pull request's copy of the rule decides what an agent reads.

The exception is Implement PR, which also runs on `issue_comment`. GitHub never lets a pull request's author request changes on it, and the factory opens every pull request as the owner through `FACTORY_PAT`, so a comment is the owner's only way to ask for changes. The workflow runs only for a comment on a pull request whose `author_association` is `OWNER`, so a member or a stranger cannot start it. It skips any comment holding `<!-- factory:`, which every comment the factory writes carries, so its own comments never start a run. Its concurrency group and its first job check for the trigger words before anything starts, so an unrelated comment never takes the group's one pending slot.

`issues: labeled` cannot come from a fork. A label on a pull request fires the pull request events, not `issues`, and the implementer also skips any issue that is a pull request.

The reviewer, Implement PR and the merger run on `pull_request_target`, because GitHub does not run `pull_request` workflows on a pull request with a merge conflict, and a branch behind `main` is one of the commonest things a review asks to fix. `pull_request_target` runs from `main` with secrets whatever the pull request's state, so it would hand a fork's code those secrets. The reviewer's first job runs only when the pull request's head repository is this one. Implement PR and the merger refuse, with a comment and before any checkout, any pull request that is not open or whose head repository is not this one. What runs after that is a branch only collaborators and the factory can push to, and it runs only in the agent's job, which holds no GitHub write token.

## Where the tokens go

- `FACTORY_PAT`, a fine-grained PAT on this repository only (Actions, Issues, Pull requests, Contents and Workflows, read and write), does every write. One token serves the whole factory because two hops need it anyway. By default `GITHUB_TOKEN` cannot open a pull request, and a label it applies starts no workflow, so the next agent would never wake.
- `GITHUB_TOKEN` only checks the code out, capped by `permissions: contents: read`, except in the merger's last job, which starts the next merge run, and in the watchdog, which files one issue. Neither runs an agent.
- `CLAUDE_CODE_OAUTH_TOKEN`, from `claude setup-token`, is the agent's subscription login. Only the agent's job has it.

Each workflow runs its agent in a job of its own, on a runner of its own, and no secret that can write to GitHub is named anywhere in that job. Keeping the PAT off the agent's step would not be enough. GitHub hands a runner every secret its job names, the agent runs unsandboxed with the runner's `sudo`, and it can leave behind a `BASH_ENV` in `$GITHUB_ENV`, a `$GITHUB_PATH` entry, a git config or a `node_modules` for a later step to run. A fresh runner holds none of that.

The jobs before and after the agent's hold the PAT, and they run nothing from a branch an agent can write. They check out `main` when they need a script, install with `--ignore-scripts`, restore no cache the agent's job could have saved, and load every composite action from `main` by its full name. The agent's work crosses to the finish job as an artifact, and the finish job treats it as data. It reads files with `--body-file` or `jq`, uses the agent job's outputs only in `env`, and pushes the commits from a git bundle by their hash, after `agent-take-commits` checks that they build on a base the finish job read itself. The checkout keeps no credentials (`persist-credentials: false`). `.github/actions/agent-push` hands git the token for that one command and sets `core.hooksPath=/dev/null`, so nothing from the repository runs while the token is in reach.

The finish job refuses a commit to push whose `.github/` files are neither the base's nor `main`'s. It checks the pushed tree, not each commit's diff, so a merge commit cannot bring back an older `main`'s workflows. A workflow on a pushed branch runs on that branch's own `push` and `pull_request` events with the repository's secrets, so pushing one would hand the agent the PAT whichever job pushed it. `AGENTS.md` already keeps agents out of `.github/`; the refusal makes that a check. A person makes every workflow change.

`npm run check` runs only in the agent's job, and its stamp (`.git/treino-check-passed`) never leaves it. The finish job does not run the check again, because that would run the agent's code beside the token. A failed agent job hands over no push, but a determined agent could fake a pass. That is why a person still reads what the agent wrote before it reaches `main`, which deploys to goku.

Who can reach the agent, collaborators only, is the first defence. The jobs are the second. A prompt-injected agent holds no token to misuse, and the finish job pushes what it hands over as commits on a branch, posts it as text, or refuses it.

## Which actions load from where

A local composite action loads from the checkout, so in an agent job on a pull request it is the pull request's copy. Only agent jobs load local actions: `.github/actions/agent-setup` gets no GitHub token there, the same trust as `npm ci` running the branch's `prepare` script. Every action in a job that holds the PAT (such as `agent-labels`, `agent-take-commits`, `agent-push` and `agent-failure-reason`) loads from `main` by its full name.

## The local loop

`.sandcastle/main.ts` runs the same implement and review prompts in Docker on the Mac, over issues labelled `agent:local`, with tokens from the gitignored `.sandcastle/.env`. Each run's merges land on a `sandcastle/run-<time>` branch that nothing pushes, and a person merges it to `main`.

## The feedback button

`Enviar feedback` files an issue with the GitHub API token on goku (Issues write on this repo only) or with `gh` on the Mac that runs the server. The issue gets no label, so it starts no agent: a person reads it and adds `agent:explore` or `agent:implement` later. Under `WORKOUT_TEST=1` the button is absent and `POST /api/feedback` answers 404, so no test or agent files a real issue.

The label lets an issue skip a collaborator, so `POST /api/feedback` takes only a JSON `content-type` with an `Origin` that names the host the request was sent to. The iPhone loads the app from the same server, so its button passes. A page on another site cannot send JSON cross-origin without a CORS preflight the server never answers, and it cannot forge `Origin`. A LAN device under `npm run serve:phone` can still write the request by hand. Such a device can already change every stored document through the store API, which has no login either (README, Same Wi-Fi), so `serve:phone` belongs on a trusted network. A body over 64 KiB gets 413.

So explore's input is not strictly a collaborator's. The issue is the owner's, but its text is whatever reached the server. Explore's agent holds no GitHub token, its plan is checked against a schema before the apply job acts on it, and an easy call still goes through the implementer and a person's merge.

## Consequences

The workflows run from `main`, so a change to them is tested only after it merges. Each agent run takes one or two more jobs, a minute or two of runner time, and hands its work over as an artifact kept 14 days. The local loop has no explore and no Implement PR. A run that fails `npm run check` pushes nothing, so a retry rebuilds the issue from scratch. On a spec, only the failed sub-issue is rebuilt. An agent cannot change the factory's workflows, even when a ticket asks it to. `agent:merge` lands the merger's conflict resolution on `main` with no person reading it, so the label trusts that resolution too.
