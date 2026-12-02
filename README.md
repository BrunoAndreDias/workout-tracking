# Treino

A private, single-user workout log in European Portuguese, for the gym.

The app opens on `Treino`. Its `Plano de treino` tab holds your workout plan: a 3-day split (Push, Pull, Full body) or a 4-day one (Upper and Lower twice), which starts filled with exercises from a catalog you swap and add to, each with its sets and rep range. The plan names the muscle groups each day trains and adds up the block's sets a week per muscle group, so a group left untrained shows. It is written as training blocks, each with a length, such as 6 weeks, and an optional light switch for a deload. Each set aims at about 80% effort: 2 reps in reserve on compound lifts and 1 to 3 on isolation and core work, 2 more in a light block. The app counts the weeks you trained, starts the next day of the rotation from the current block, and on the week a new block starts says which exercises come in and go. `Registo` logs the sets of one date: each set comes with a suggested weight and reps worked out from the last time, and one tap marks it done; the session names the muscle groups its done sets trained. It also keeps how each session felt at its end and, on the following days, how it still feels, for the whole session or one exercise, so an injury that shows a day or two late can be followed. `Material` says what each exercise needs and what each place you train has, so the exercise picker lists first what you can do there.

## Run

```sh
npm install
npm run dev            # http://localhost:5180
```

## Where the data lives

Exercises, workout plans, sessions and material live in a SQLite file on this machine, `~/.workout-tracking/workout.sqlite`. Set `WORKOUT_DB` to use another file. The file is outside the repo on purpose, so `git clean` and worktrees never touch it and it is never committed. `npm run dev`, `vite preview` and `npm run serve` all read and write it through `/api/stores`.

The browser keeps a working copy in localStorage, under `workout-tracking:` keys. When the page opens, it takes the server's copy of each store, sends any change it made that the server never got, and uploads any store the server does not have yet. After that, each change is sent a moment after it is made. If the server does not answer, the app runs from the browser's copy and says `Sem ligação ao servidor. As alterações ficam neste navegador até voltar.`, and it sends the changes when the server answers again: it retries every 15 seconds, when the browser is back online and when the page is shown or hidden. If another device changed the same store first, it says `Os dados mudaram noutro dispositivo.` and stops sending that store until you press `Recarregar`, which takes the server's copy and drops this browser's unsent change to it.

The first time a browser opens the app against an empty database, it uploads what it has in localStorage, except a store it holds only as the app's untouched starting copy. If a browser replaces a store it never sent, it keeps its own copy, unsent, under `workout-tracking:<store>:unsynced:<ISO time>`.

Each store's first change of a day keeps the version from before it in the `snapshots` table, so a bad day can be undone from the file:

```sh
node -e 'const db = new (require("node:sqlite").DatabaseSync)(process.argv[1]); console.log(db.prepare("SELECT day, key, length(doc) FROM snapshots ORDER BY day DESC LIMIT 20").all())' "$WORKOUT_DB"
```

To run the built app on its own Node server:

```sh
npm run serve          # builds, then serves dist/ and /api/stores on http://127.0.0.1:4173
npm run serve:phone    # the same on all interfaces, printing the addresses for the iPhone on the Wi-Fi
PORT=8080 WORKOUT_DB=/path/to/workout.sqlite npm run serve
```

It listens on this machine only. `HOST=0.0.0.0` would open it to your network, and it has no login: anyone who can reach it reads and changes everything. Put it behind authentication before that.

Tests never open this file. `npm run e2e` and the verify-treino skill give each dev server they start a temp `WORKOUT_DB` and `WORKOUT_TEST=1`, through `scripts/testServer.mjs`. It runs vite with `scripts/testVite.config.ts`, which adds `DELETE /api/stores` to empty that temp database between flows. `npm run dev` and `npm run serve` have no such route ([ADR-0017](docs/adr/0017-the-test-server-owns-the-reset.md)).

## On the iPhone

The app installs on the iPhone home screen as a web app, with its own icon and no browser bars. There is no App Store step.

1. Open the app in Safari on the iPhone (see below for the address).
2. Tap `Partilhar`, then `Adicionar ao ecrã principal`.

The phone must reach the server. `npm run dev` and `npm run serve` listen on this machine only, so:

- **Same Wi-Fi.** `npm run serve:phone` (the same as `HOST=0.0.0.0 npm run serve`) builds, serves on port 4173 and prints the addresses to open on the iPhone. Open the `http://<Mac name>.local:4173/` one: it stays the same when the Mac gets a new IP. The printed IPs skip VPN tunnels such as `utun`, which the phone cannot reach. The API has no login, so everyone on that Wi-Fi can read and change everything. Use a network you trust.
- **Tailscale.** Install it on the Mac and the iPhone. `tailscale serve --bg 4173` gives an HTTPS address on your tailnet, and the server keeps listening on `127.0.0.1` only.

The microphone needs HTTPS, so dictation works on the phone only through the Tailscale address. Over plain `http://` on the Wi-Fi, the rest of the app works and the mic button does not.

There is no service worker. The app needs the Mac's server for its data anyway, so it does not launch offline. The manifest and icons are static files in `public/`. `node scripts/build-icons.mjs` redraws the icons from `public/favicon.svg`.

**Untested on a device.** The manifest, the icons and the head tags are checked in `e2e/pwa.mjs`. Adding to the home screen has not been tried on an iPhone.

## Backup

`Exportar dados`, at the bottom of `Treino`, downloads every store as one `treino-<date>.json`. `Importar dados` reads such a file. `Juntar aos meus dados` adds what you do not have yet, by id (an exercise named like one you have becomes that one), and keeps what you have. `Substituir tudo` replaces everything, after a confirm that says what you lose. A file with any damaged store changes nothing. The Apple Watch stores of a file from an older version are ignored.

## Dictation

Every note has a mic button: exercise, workout and after-workout notes. Speech is transcribed on the device with OpenAI's Whisper small model through Transformers.js, in a Web Worker. The first use downloads about 250 MB of model files (and the wasm runtime from jsdelivr), which the browser then caches. No audio leaves the device. `npm run e2e` caches the model under `e2e/.cache/` (gitignored) so only the first run downloads it.

## Checks

```sh
npm test                 # vitest: domain logic
npm run typecheck
npm run lint
npm run lint:boundaries  # dependency-cruiser: deep-module and layer rules (src/modules/README.md)
npm run lint:modules     # every src/modules/<name>/ has tests
npm run lint:e2e         # no e2e script or verify-treino session.mjs copies a flow e2e/_driver.mjs exports
npm run lint:docs        # ADR numbers are unique, the glossaries keep one sentence per line, no tracked file is over 5000 tokens
npm run e2e              # every e2e/*.mjs against its own dev server (a free port per run, or `E2E_PORT`); screenshots in e2e/shots/
npm run e2e -- workout   # one script
npm run perf:smoke       # one perf run on two weeks of history against dist/; writes nothing
npm run check            # all of the above plus vite build: run before every commit
```

`git config core.hooksPath .githooks` makes every `git commit` refuse a staged file over 5000 tokens, a boundary violation or an untested module, and every `git push` run `npm run check` first.

`GLOSSARY.md` holds the domain vocabulary.

## Software factory

Agents explore issues, build them, review the pull requests they open and fix what you ask for in a review, with Claude Code through [Sandcastle](https://www.npmjs.com/package/@ai-hero/sandcastle). Everything lives in `.sandcastle/`: one shared agent setup and the explore, implement, spec chain, review, Implement PR, merge and daily hunter prompts. The implement and review prompts also drive the local loop. A human decides every merge: by hand, or by adding `agent:merge`. [ADR-0009](docs/adr/0009-software-factory-security-model.md) explains the security model, and [ADR-0010](docs/adr/0010-factory-agents-verify-and-show-evidence.md) what the agents must show.

`Enviar feedback`, the round button floating in the bottom-right corner of every Treino tab under `npm run dev` and `npm run serve`, files a GitHub issue on this repo with `gh issue create`, as whoever ran `gh auth login` on the Mac, labelled `agent:explore`. It is hidden under `WORKOUT_TEST=1`.

The flow: the button files an issue with `agent:explore`. Explore hands an easy call to the implementer with `agent:implement`. The implementer opens a draft pull request and labels it `agent:review` for the reviewer. A spec with sub-issues is built one sub-issue per run onto one pull request, which goes to the reviewer once the last sub-issue is closed. You leave comments on the diff and comment "address the comments" on the pull request, the agent fixes every open thread, and you merge, by hand or with `agent:merge`.

Every agent job installs Matt Pocock's `pr`, `tdd`, `code-review` and `diagnosing-bugs` skills into `~/.claude/skills` on the runner, pinned, and checks that verify-treino can start the app on port 5190 and screenshot it before the agent starts. Every agent runs at most four subagents at once, none of which can spawn its own.

### Labels

- `agent:explore` on an issue: `.github/workflows/agent-explore.yml` explores every open `agent:explore` issue as one batch, read-only. It posts what it found on each, closes duplicates onto the oldest, and moves an easy call to `agent:implement` and any other issue to `needs-a-human`. The button adds it; add it by hand to explore an issue you wrote.
- `needs-a-human` on an issue: explore stopped there, the implementer changed no file, or a daily hunter found the cause only in `.github/` or `.sandcastle/`. Settle its open questions, then add `agent:implement` yourself, or make the change by hand.
- `agent:implement` on an issue: `.github/workflows/agent-implement.yml` builds it test-first, runs `npm run check` and opens a draft pull request. Add it again to retry, after closing any pull request the failed run opened. It refuses an issue that is closed or that an open or merged pull request already closes, and checks again before it pushes. When the agent changes no file, it opens no pull request: it posts the agent's notes on the issue and adds `needs-a-human`. When the ticket shows in the UI, the implementer saves a BEFORE screenshot before it changes any code and an AFTER once the change works. It writes the body with Matt Pocock's `pr` skill: `## Summary`, `## Evidence` and `## Merge Danger` with a `**Door:**` (one-way or two-way) and a `**Blast Radius:**`. A script checks the body and hands it back to the same session up to twice; a body that still fails blocks the run. A change to `src/ui/` or `src/styles/` without a screenshot gets a `⚠️ No screenshots` line on top, and the reviewer takes them.
- `agent:implement` on a spec, an issue with sub-issues: `.github/workflows/agent-implement-spec.yml` builds one sub-issue per run, the first open one in the spec's order that no open issue blocks, on the branch `spec/<n>-<slug>`. Each run merges `main` into the branch, builds the sub-issue as the implementer does, runs `npm run check`, pushes and closes the sub-issue. The first run opens the draft pull request, which closes the spec when merged; later runs post their body and screenshots on it as a comment. While sub-issues remain open the run adds `agent:implement` back to the spec to start the next one, and after the last it labels the pull request `agent:review`. It refuses a spec whose sub-issues have sub-issues of their own, are all closed, or are all blocked. Label the spec, never a sub-issue: `agent-implement.yml` refuses a sub-issue and names its spec.
- `agent:review` on a pull request: `.github/workflows/agent-review.yml` reviews it with Matt Pocock's `code-review` skill against `CODING_STANDARDS.md`, the rules table and the ticket, commits its fixes, checks the change in the browser with verify-treino, posts the verdict and inline comments as one review, and marks it ready. It never approves. The implementer adds it; add it by hand to review again. A missing verdict, one without a PASS or CHANGES REQUESTED line per axis, or one that embeds an image from `/tmp/evidence/`, goes back to the agent once. If it still fails, the run fails and labels the pull request `agent:blocked`. Uncommitted changes fail the run too.
- A comment from you on a pull request whose first line starts with "address the comments" or similar (address, fix, handle, apply, implement, resolve, tackle or do, then comments, review, feedback or threads within 40 characters), or `agent:implement` on a pull request: `.github/workflows/agent-implement-pr.yml` fixes every open thread, nothing else on the pull request. A thread is open when it is unresolved and its last comment is not the factory's answer, so the reviewer bot's threads count and an answered thread waits until you reply in it. The rest of your comment reaches the agent as part of the ask. It reacts 👀 to the comment, runs `npm run check`, pushes, and replies on each open thread; resolving them is yours. With no open thread it refuses with a comment. It never runs on a fork. GitHub never lets you request changes on your own pull request, and the factory opens them as you, so a comment is the way to ask.
- `agent:merge` on a pull request: `.github/workflows/agent-merge.yml` merges `main` into the branch and, when that conflicts, has the agent resolve the conflicts so both sides' changes survive. It runs `npm run check`, pushes, marks a draft ready and merges the pull request into `main`, then comments with how it resolved each conflict. Adding the label is your approval of the merge. When `main` moves during the run, it merges the new `main` in, runs `npm run check` again and pushes, up to three times. It stops with `agent:blocked` and merges nothing when a conflict needs your decision, `npm run check` fails, the new `main` conflicts, or the branch moved during the run; in the last two cases re-add the label. It never runs on a fork or on a pull request that does not target `main`.
- `agent:in-progress` and `agent:blocked` are set by the workflows. A blocked run's comment quotes why it failed and says how to retry.
- Each workflow first creates or updates the labels it adds, from `.github/actions/agent-labels`: `agent:in-progress`, `agent:blocked`, `agent:implement`, `agent:review`, `needs-a-human`, `agent:improvement:workaround` and `agent:improvement:pattern`. Change a colour or description there, because the next run undoes a change made in GitHub.
- `agent:local` on an issue: the local loop picks it up.
- `agent:improvement:workaround` or `agent:improvement:pattern` on an issue: a daily hunter filed it. It starts nothing.

### Daily hunters

Two read-only hunters run every day, from `.github/workflows/agent-hunt.yml`:

| Workflow | Time (UTC) | Finds | Label | Open cap |
|---|---|---|---|---|
| `agent-workarounds.yml` | 00:00 | workarounds: code that routes around a problem instead of fixing its cause | `agent:improvement:workaround` | 15 |
| `agent-patterns.yml` | 03:00 | conflicting patterns: one job, such as data fetching, error handling or logging, done several ways where one would serve | `agent:improvement:pattern` | 10 |

Each reads the whole repo with four subagents, groups what it finds into patterns and ranks them. A second job files up to ten new patterns as issues with the hunter's label, but never past its cap of open ones. At the cap, the run skips the hunt and says so on its summary page. The second job also writes the full ranking, known patterns included, to the run's summary page. A pattern that an issue with either label already describes is not filed again, whether that issue is open or closed as not planned. A hunter's prompt is its definitions in `.sandcastle/agent-workflows/hunt/<hunter>.md`, then the shared `steps.md`.

Run one by hand with `gh workflow run agent-patterns.yml` or `gh workflow run agent-workarounds.yml`, then `gh run watch` to follow it.

The issues only wait. Read each one, settle its open questions, and add `agent:explore` to have it checked first or `agent:implement` to have it built. To keep a workaround or a pattern on purpose, close its issue as **not planned**: the hunters leave it alone from then on. An issue closed as completed comes back if the code still has it.

### The local loop

```sh
cp .sandcastle/.env.example .sandcastle/.env   # CLAUDE_CODE_OAUTH_TOKEN from `claude setup-token`, GH_TOKEN with issue access
npm run sandcastle:build                       # builds the Docker image sandcastle:treino, once and after a change to the Dockerfile, .sandcastle/versions.env or Playwright's version
npm run sandcastle                             # planner, implementers, reviewer, merger, up to 10 rounds
```

A planner picks the unblocked open issues labelled `agent:local`. Up to three implementers build them at once, each on `sandcastle/issue-<n>-<slug>` in its own container, and the reviewer reads each branch. A merger merges them into `sandcastle/run-<time>`, which starts from the branch you ran it on, and the loop takes `agent:local` off each merged issue. Nothing is pushed: review `sandcastle/run-<time>` and merge it to `main` yourself, which closes the issues. Each implementer's and reviewer's screenshots are copied to `.sandcastle/logs/evidence/issue-<n>/`. Docker must be running. The worktrees and logs go to `.sandcastle/worktrees/` and `.sandcastle/logs/`, both gitignored.

### One-time setup

- A fine-grained PAT on this repo only, with Actions, Issues, Pull requests, Contents and Workflows, all read and write, saved as the repo secret `FACTORY_PAT`.
- `claude setup-token`, saved as the repo secret `CLAUDE_CODE_OAUTH_TOKEN`.
- Limit issue and pull request creation to collaborators: the repo is public.
- Create the starting labels: `gh label create agent:implement --color 5319E7`, `gh label create agent:review --color 5319E7`, `gh label create agent:local --color 5319E7`, `gh label create agent:explore --color 5319E7`, `gh label create agent:improvement:workaround --color C5DEF5`, `gh label create agent:improvement:pattern --color BFD4F2` and `gh label create needs-a-human --color D93F0B`. The button fails to file an issue while `agent:explore` is missing.
- The workflows run from `main`, so the first end-to-end test happens after they merge.

## Performance

`npm run perf` builds the app, serves it with `server/serve.ts` on a free port and a temp database, and seeds a year of history: about 200 sessions on a 4-day plan. It then times load and the main interactions in headless Chromium at phone size with 4× CPU slowdown, as the median of 7 runs. It writes `perf/STATUS.md` (baseline, previous run and now for each metric), `perf/latest.json` and `perf/history.jsonl`. Commit those three with the change they measure.

```sh
npm run perf -- --label "after X"      # record a run
npm run perf -- --no-write --weeks 156 # three years of history, nothing written
npm run perf -- --against ../other     # alternate runs with another worktree and compare; nothing written
npm run perf -- --profile              # top self-time functions of a reopen and of 20 kg keystrokes
```

## Licence

MIT, see `LICENSE`.
