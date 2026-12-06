# Factory agents verify in the browser, show screenshots, and write a checked PR body

The factory's agents ([ADR-0009](0009-software-factory-security-model.md)) used to say how they checked their work. Now they show it. The implementer builds test-first, takes a BEFORE and an AFTER screenshot with verify-treino, and writes the pull request body in Matt Pocock's `pr` template, which a script checks. The reviewer runs his `code-review` skill and drives the change in the browser. This record holds why each piece is shaped as it is.

## Matt Pocock's skills are installed on the runner, not committed

`.github/actions/agent-setup` and `.sandcastle/Dockerfile` install the skills `MATT_SKILLS` lists into `~/.claude/skills` with the `skills` CLI. They are not copied into `.claude/skills`:

- They are someone else's general skills. A copy in the repo would drift from upstream with nobody noticing, and would sit beside Treino's own `verify-treino`, and the factory's `delete-comment`, as if Treino owned it.
- Outside the work tree, an agent's `git add` can never sweep them into a pull request, and the rule that agents leave `.sandcastle/` and `.github/` alone does not have to stretch to cover them.

Sandcastle starts Claude Code with no `--setting-sources`, so it loads user skills from `~/.claude/skills` and project skills from the checkout alike.

The `skills` CLI, the skills' tag and Claude Code are pinned once, in `.sandcastle/versions.env`, which the runner and the image both read. A run then behaves as it did the day it was checked, and an upgrade is a commit that can be reverted. The job fails, with a reason, when a listed skill's `SKILL.md` is missing.

## `/pstack:maintain-verification-skill` stays with the owner

It is a skill in the owner's own pstack plugin, not a public install. It sets `disable-model-invocation: true`, so an agent cannot invoke it; it links to docs outside its own folder, which a copy of the one skill would break; and it audits the whole feature map and opens a pull request of its own, which an agent with no GitHub token on a one-ticket branch cannot do. Agents edit `.claude/skills/verify-treino/features/` by hand in the commit that changes the behaviour, and the owner runs the skill now and then.

## verify-treino is checked before the agent starts

Every agent job runs `.sandcastle/agent-workflows/shared/verify-smoke.sh` in the shared setup, and the Docker loop runs it when a sandbox is ready. It takes a few seconds, so a runner that cannot show the app fails before the agent spends its budget, with the reason in `failure_reason.txt`.

A cache saved by a pull request's run is visible only to that pull request, and an `issues` run such as the implementer's cannot save one, so `warm-whisper-cache.yml` saves the dictation check's Whisper model on `main`, where every job can read it.

## The pull request body and the review verdict are checked, and sent back when they fail

`.sandcastle/agent-workflows/shared/pr-body.ts` checks the implementer's body as a pure function, and `review/verdict.ts` checks the reviewer's verdict. When a check fails, the script resumes the same Claude Code session with the list of problems and asks for that file alone: the session still holds the agent's work, so it only rewrites the file. If it still fails, the run exits non-zero with the problems in `failure_reason.txt` and nothing is pushed. No script writes a placeholder verdict or rewrites the agent's image paths: a missing verdict blocks the pull request instead of hiding the failure.

## Only the implementer writes the pull request body

What the implementer wrote, and `pr-body.ts` checked, is the body that stays. The reviewer and Implement PR only comment: a correction to a claim the body makes goes in the reviewer's verdict or Implement PR's summary, and no workflow step may post a body either of them changed.

The factory does not follow this yet. `review/prompt.md` still tells the reviewer to correct the body, and `agent-review.yml` still posts it with `gh pr edit` whenever it differs from the body it fetched, while the prompt's arguments and this record say the body cannot be edited. Both files come from the home-repo template, so the fix lands there and reaches Treino with the next sync: delete the prompt's two lines and the workflow's `gh pr edit` block with the `pr-body-before.md` copy it compares against. Until then, which sentence the model follows decides the outcome, and an edited body goes up without the check this record relies on. The owner chose comments only over checking an edited body or allowing an appended `Corrections` section: the body stays the implementer's checked account, and every later word about it is signed by the agent that wrote it.

## A UI change without screenshots says so

When the run changed a file under `src/ui/` or `src/styles/` and took no screenshot, the script puts `⚠️ No screenshots` at the top of the body. The reviewer's prompt looks for that line and then takes the BEFORE and the AFTER itself. The line stays visible to the owner either way.

## Screenshots go in a table, each BEFORE beside its AFTER

`gh --attach` used to append every PNG the agent had not embedded at the end of the body, so a pair was hard to compare and stray shots piled up at the bottom. Every shot is now named by the view it shows, `before-<view>.png` and `after-<view>.png`, and `screenshotTable()` pairs them, one row per view. The scripts build the table in the agent's step, which holds no GitHub token, and the steps that post only attach the files. The table is Markdown, not HTML, because `gh` documents its path rewrite for `![alt](path)` references only. The body check refuses a body that embeds a screenshot itself, since it would show twice.

The implementer takes its BEFORE before it changes any code, so it needs no second server.

## The reviewer works like course-video-manager's

Its prompt follows course-video-manager's `.sandcastle/review/prompt.md`: the `code-review` skill's report is the whole worklist, handed the fixed point, the ticket as the spec and `CODING_STANDARDS.md` with the `AGENTS.md` rules table as the standards. A correctness finding gets a test that tries to break the code, and a fix if it breaks; a standards finding gets fixed; a spec gap is left for the owner, not quietly built. The workflow never approves.

Treino keeps what it had already settled where course-video-manager differs: a commit per fix rather than one squashed commit, `npm run check` rather than typecheck and tests, the push and fallback rules, and Implement PR answering the owner's threads, so the reviewer replies to none.

## Four subagents at most

The subscription behind `CLAUDE_CODE_OAUTH_TOKEN` has a usage cap, and `code-review` fans out to two subagents on its own. Every prompt caps the run at four, and `claudeAgent()` in `.sandcastle/agent-workflows/shared/common.ts` sets `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS=4` and `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1` for every factory agent. Both are undocumented; they were found in the pinned Claude Code binary, so an upgrade must check they still exist.

## Follow-ups are listed, not filed

The rules send a hack to an issue, and so does the `delete-comment` skill, but no agent holds a GitHub token. Each agent lists follow-ups where its output goes (the pull request body, the verdict, Implement PR's summary, the local loop's final message), and the owner files the ones worth keeping.
