# Factory agents verify in the browser, show screenshots, and write a checked PR body

The factory's agents ([ADR-0009](0009-software-factory-security-model.md)) used to say how they checked their work. Now they show it. The implementer builds test-first, takes a BEFORE and an AFTER screenshot with verify-treino, and writes the pull request body in Matt Pocock's `pr` template, which a script checks. The reviewer runs his `code-review` skill and drives the change in the browser. This record holds why each piece is shaped as it is.

## Matt Pocock's skills are installed on the runner, not committed

`.github/actions/agent-setup` installs `pr`, `tdd`, `code-review` and `diagnosing-bugs` into `~/.claude/skills` with `npx skills add mattpocock/skills -g -a claude-code --copy`, the way course-video-manager does, and `.sandcastle/Dockerfile` does the same for the local loop. They are not copied into `.claude/skills`:

- They are someone else's general skills. A copy in the repo would drift from upstream with nobody noticing, and would sit beside Treino's own `verify-treino` and `delete-comment` as if Treino owned it.
- Outside the work tree, an agent's `git add` can never sweep them into a pull request, and the rule that agents leave `.sandcastle/` and `.github/` alone does not have to stretch to cover them.

Sandcastle starts Claude Code as `claude --print --verbose --dangerously-skip-permissions --output-format stream-json --model … --effort …`, with no `--setting-sources`, so Claude Code loads user skills from `~/.claude/skills` and project skills from the checkout's `.claude/skills` alike. Started that way from a home that held only this install, Claude Code 2.1.332 listed `code-review`, `diagnosing-bugs`, `pr`, `tdd`, `delete-comment` and `verify-treino`, with the `Task` and `Skill` tools.

Everything is pinned, unlike course-video-manager's `@latest`: the `skills` CLI at 1.9.1, the skills at the `mattpocock/skills` tag `v1.3.2`, and Claude Code at 2.1.332, on the runner and in the image. The pins live once, in `.sandcastle/versions.env`, which agent-setup and the Dockerfile both read. Playwright takes its version from `package-lock.json` in both places. A run then behaves as it did the day it was checked, and an upgrade is a commit that can be reverted. A step after the install fails the job, with a reason, when the `SKILL.md` of any skill that `MATT_SKILLS` lists is missing. The CLI's telemetry is off (`DISABLE_TELEMETRY=1`).

## `/pstack:maintain-verification-skill` stays with the owner

It is a skill in the owner's own pstack plugin, not a public install. It sets `disable-model-invocation: true`, so an agent cannot invoke it; it links to docs outside its own folder, which a copy of the one skill would break; and it audits the whole feature map and opens a pull request of its own, which an agent with no GitHub token on a one-ticket branch cannot do. Agents edit `.claude/skills/verify-treino/features/` by hand in the commit that changes the behaviour, and the owner runs the skill now and then.

## verify-treino is checked before the agent starts

Every agent job runs `.sandcastle/agent-workflows/shared/verify-smoke.sh` in the shared setup: verify-treino's `launch.sh` on port 5190, its `doctor.sh`, a Chromium drive through `session.mjs` that saves a screenshot, and `cleanup.sh`. It takes a few seconds. A runner that cannot show the app then fails before the agent spends its budget, with the reason in `failure_reason.txt`. The Docker loop runs the same script when a sandbox is ready. `doctor.sh` and `launch.sh` need `lsof`, which the image lacked, so the Dockerfile installs it, and the setup installs it on the runner when it is missing.

The setup caches Playwright's browsers, keyed on the Playwright version, and the Whisper model the dictation check downloads (about 250 MB), keyed on `e2e/dictation.mjs` and the lockfile. A cache saved by a pull request's run is visible only to that pull request, and an `issues` run such as the implementer's cannot save one, so `warm-whisper-cache.yml` saves the model on `main`, where every job can read it, whenever its key changes.

## The pull request body is checked, and sent back when it fails

The implementer writes `/tmp/pr-body.md` with the `pr` skill. `.sandcastle/agent-workflows/shared/pr-body.ts` checks it as a pure function: one non-empty `## Summary`, `## Evidence` and `## Merge Danger` each; in Merge Danger, exactly one `**Door:**` line reading `one-way` or `two-way` and one `**Blast Radius:**` line with a description; and none of the template's placeholders left in. Other sections, such as Follow-ups, are allowed.

`implement.ts`, and the spec chain's `implement-spec.ts`, run the check right after the agent, through `implement/run-implementer.ts`. When it fails, it resumes the same Claude Code session with the list of problems and asks for the body alone, up to two times (`shared/checked-file.ts` on top of `resume-until-valid.ts`, after course-video-manager's `run-with-retry.ts`). The session still holds the agent's work, so it only rewrites the body. If the body still fails, the script exits non-zero with the problems in `failure_reason.txt`, and nothing is pushed.

The reviewer's verdict gets the same treatment. `.sandcastle/agent-workflows/review/verdict.ts` checks `/tmp/review-verdict.md`: exactly one `## Standards:` line and one `## Spec:` line, each saying PASS or CHANGES REQUESTED, and no image embedded from `/tmp/evidence/`. `review.ts` resumes the review session once with the problems, through the same `checked-file.ts`, then fails the run. No script or workflow writes a placeholder verdict or rewrites the agent's image paths: a missing verdict blocks the pull request instead of hiding the failure.

The reviewer and Implement PR hold no GitHub token, so neither can edit the body: what the implementer wrote, and the script checked, is what stays.

## A UI change without screenshots says so

After the body passes, the script lists the files the run changed: against `main` for an issue, against the commit the run started from for a spec's sub-issue. When one is under `src/ui/` or `src/styles/` and `/tmp/evidence/` holds no PNG, it puts `⚠️ No screenshots` at the top of the body. The reviewer's prompt looks for that line and then takes the BEFORE, from a `git worktree` of the base served on port 5191, and the AFTER itself. The line stays visible to the owner either way.

## Screenshots go in a table, each BEFORE beside its AFTER

`gh --attach` used to append every PNG the agent had not embedded at the end of the body, and the agent embedded BEFOREs and AFTERs in rows of its own, so a pair was hard to compare and stray shots piled up at the bottom. Every shot is now named by the view it shows: `before-<view>.png` and `after-<view>.png`, taken with the same viewport, data and scroll position. `screenshotTable()` in `.sandcastle/agent-workflows/shared/screenshots.ts` pairs them by `<view>`, one row per view, BEFORE on the left and AFTER on the right, with a dash for a missing side and no Before column when the run took none. The scripts build the table in the agent's step, which holds no GitHub token, and the steps that post only attach the files, whose paths `gh` rewrites into the uploaded images:

- `implement.ts` puts it under `### Screenshots` at the end of the Evidence section. The body check refuses a body that embeds a screenshot itself, since it would show twice.
- `review.ts` writes it to `$RUNNER_TEMP/review-shots.md`, under the screenshots comment's first line.
- `implement-pr.ts` puts it at the end of the summary.

The table is Markdown, not HTML, because `gh` documents the rewrite for `![alt](path)` references only.

The implementer takes its BEFORE before it changes any code, so it needs no second server. The local loop has no pull request: its agents save screenshots in the worktree's ignored `e2e/shots/evidence/`, and `main.ts` copies them to `.sandcastle/logs/evidence/issue-<n>/` before the worktree goes.

## The reviewer works like course-video-manager's

Its prompt follows course-video-manager's `.sandcastle/review/prompt.md`: the `code-review` skill's report is the whole worklist, handed the fixed point, the ticket as the spec and `CODING_STANDARDS.md` with the `AGENTS.md` rules table as the standards, so the skill neither looks for an issue tracker nor runs a setup skill. A correctness finding gets a test that tries to break the code, and a fix if it breaks; a standards finding gets fixed; a spec gap is left for the owner, not quietly built. The verdict and the inline comments go up as one `COMMENT` review, as course-video-manager posts them; GitHub would reject a whole review for one comment outside the diff, so those go into the verdict. The workflow marks the pull request ready and never approves.

Treino keeps what course-video-manager does differently and Treino already settled: a commit per fix rather than one squashed commit, `npm run check` rather than typecheck and tests, the push and fallback rules, and Implement PR answering the owner's threads, so the reviewer replies to none. Screenshots cannot ride on a review posted through the API, so they go up in a comment of their own just before it.

## Four subagents at most

The subscription behind `CLAUDE_CODE_OAUTH_TOKEN` has a usage cap, and `code-review` fans out to two subagents on its own. Every prompt caps the run at four subagents, and `claudeAgent()` in `.sandcastle/agent-workflows/shared/common.ts` sets two Claude Code environment variables for every factory agent, on Actions and in the local loop: `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS=4` refuses a fifth subagent while four run, and `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1` stops a subagent from spawning its own. Both are undocumented; they were found in the Claude Code 2.1.332 binary, which is why that version is pinned. An upgrade must check they still exist. A caller can pass its own values over them.

## Follow-ups are listed, not filed

The rules send a hack to an issue, and so does the `delete-comment` skill, but no agent holds a GitHub token. The implementer lists follow-ups under `## Follow-ups` in the pull request body, the reviewer in its verdict's last section, Implement PR in its summary, and the local loop's agents in their final message. The owner files the ones worth keeping.
