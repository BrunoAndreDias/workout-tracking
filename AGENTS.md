# Treino

A single-user workout log in European Portuguese: Workout Plans, the sets of each session, and Material. `GLOSSARY.md` holds the domain vocabulary. Use its terms in code. `README.md` covers running the app and reaching it from the iPhone.

Land work from a local session with `npm run ship -- -m "message"` (or `-F <file>`). It commits everything, merges `origin/main`, runs `npm run check` once, pushes, and opens the PR or prints the open one. Without `-m` it ships work already committed. `--title` and `--body-file` set the PR, which otherwise takes the last commit's. On a conflict or a failed check it stops before pushing: fix, then run it again.

`npm run check` is the full check, 2 to 3 minutes; `package.json` lists its steps. The hooks, which `npm install` turns on: `.githooks/pre-commit` runs only the file size, boundary, module test and dead code checks, then refuses a branch missing commits from `origin/main`. `.githooks/pre-push` runs `npm run check` unless it already passed on the same clean tree. There is no CI: the only GitHub Actions are the agent factory and `warm-whisper-cache.yml`.

`npm run perf` measures load and interaction times on a year of history and rewrites `perf/STATUS.md`. Run it after a change that could affect speed, and commit `perf/` with the change (README, Performance).

Factory work (`.sandcastle/`, `.github/workflows/agent-*.yml`, `.github/actions/`): read `docs/software-factory.md` first. Those files render from the template in home-repo (`~/Desktop/home-repo/factory/README.md`), so change the factory there and sync it, or the next sync undoes the change. An agent building an issue leaves `.github/` and `.sandcastle/` alone.

Code lives in deep modules: read [src/modules/README.md](src/modules/README.md) before adding or importing one.

Before merging, review the diff against `CODING_STANDARDS.md`.

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues, through the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Only `ready-for-agent` and `ready-for-human` are labels. The other three roles get no label. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. The storage terms (Store, Backup) live in `docs/glossary-storage.md`, which `GLOSSARY.md` links to. See `docs/agents/domain.md`.

## Rules

Each rule names what enforces it. When the user corrects a mistake, fix it and add a row here. If the row already exists and only "docs" enforces it, that's a repeat, so move it up to architecture, a type, a lint or a test in the same change. Drop a row once the mistake can no longer happen.

| Rule | Enforced by |
|---|---|
| A browser flow, page opener, fault injection or seed shared by several scripts lives once, in `e2e/_driver.mjs`. Import it from e2e scripts and the verify-treino `session.mjs`. `openPage` fails the run on any dialog nobody expected, so answer a `window.confirm` with `confirmNext(page, message, { accept })` just before the click that asks it. | `npm run lint:e2e` (`scripts/check-e2e-copies.mjs`, run by `npm run check`) names each driver export that an e2e script, `session.mjs` or `scripts/perf.mjs` defines again. |
| A change must build, not just typecheck. Dev mode drops CSS syntax errors that `vite build` rejects. | `npm run check` runs `vite build`, and the pre-push hook runs `npm run check`. |
| A behaviour change updates the browser checks in the same commit. | `npm run check` runs every `e2e/*.mjs`, found by directory listing, not a hand-kept list. |
| A behaviour change updates the verify-treino feature map (`.claude/skills/verify-treino/features/`, edited by hand) and any `GLOSSARY.md` line that describes it. | Docs, and the factory reviewer checks it. The owner runs `/pstack:maintain-verification-skill` now and then to catch drift; agents can't run it (ADR-0010). |
| In a new worktree, run `scripts/link-node-modules.sh` before any npm script; it links the shared checkout's `node_modules`. | The hooks and `npm run ship` run it themselves. |
| Don't change settled product decisions without asking: Treino as home, with its `Registo`, `Plano de treino` and `Material` tabs; no Apple Watch or Health data; Portuguese UI. | Docs (judgment). |
| Tests and agents never write to the user's database; every dev server they start gets a temp `WORKOUT_DB`. `npm run show` is its only reader, and it reads only to copy. | `scripts/testServer.mjs` sets a temp `WORKOUT_DB` (or one in `--dir`) with `WORKOUT_TEST=1`; `npm run check` imports it, and verify-treino `launch.sh` runs its CLI. `dbPath` refuses the real database under `WORKOUT_TEST=1`, given or by default, through `isRealDatabase`, which follows symlinks (`server/storeApi.test.ts`). Only `server/storeApi.ts` knows the real database's path: the `treino-db/one-real-database-check` oxlint rule (`lint/real-database.mjs`, tested in `lint/real-database.test.ts`) refuses `dbPath({})` and `.workout-tracking` anywhere else outside tests. |
| A test that runs git works only in its own temp repo, never in this one, even when a git hook runs the tests. | `scripts/testSetup.ts`, a vitest setup file, deletes every `GIT_*` variable a hook sets, so git in a test and in the code it runs finds the repo from its `cwd`. |
| Port 5180 is the user's own dev server. Agents never use it; e2e picks a free port (or `E2E_PORT`), verify-treino uses 5190. | `scripts/testServer.mjs` picks a free port per run (or takes `E2E_PORT` or `--port`), uses `--strictPort` and refuses `USER_DEV_PORT` (`server/userDevPort.ts`, which `vite.config.ts` also reads). verify-treino `launch.sh` starts its server only through it. |
| To show the user a change, run `npm run show` in the worktree. It copies the user's database read-only into `e2e/shots/show/<time>/`, starts the app on the copy on a free port and opens it in their browser; edits there touch only the copy. Stop it with verify-treino's `cleanup.sh <RUN_DIR>`. | `scripts/show.mjs` opens the user's database read-only to copy it, and its server is a `scripts/testServer.mjs` one on the copy (`scripts/show.test.ts`). |
| Code has no comments. A decision goes into an ADR in `docs/adr/`, a hack into an issue (a factory agent, which holds no GitHub token, lists it as a follow-up instead), and anything else is deleted (`/delete-comment`). | `treino/no-comments` oxlint rule (`lint/no-comments.mjs`). A file listed in `lint/comment-baseline.json` may keep that many, and the count only goes down: `npm run comments:ratchet`. |
| A function parameter or option is required: no `?` and no default value. Pass `null` where none is meant, and update the callers (CODING_STANDARDS, Function signatures). Tests, `tests/` folders, fixture files and `.sandcastle/` are exempt. | `treino/required-params` oxlint rule (`lint/required-params.mjs`, tested in `lint/required-params.test.ts`), which also reads function types, method signatures and array patterns, and the optional keys of an inline options type and of a file's own unexported `Props`-style type, through a union, an `extends`, an alias or `Partial`. A file listed in `lint/params-baseline.json` may keep that many, and the count only goes down: `npm run params:ratchet`. |
| Nothing casts to a branded type (`as ExerciseId`, `as IsoDate`). App code uses the brand's guard with `mint`, or its parser; tests use `date`, `at` and `ids` from `src/domain/workoutFixtures.ts`, which throw on a value the app could never hold (ADR-0021). | `treino-brands/no-brand-casts` oxlint rule (`lint/no-brand-casts.mjs`, tested in `lint/no-brand-casts.test.ts`), which also catches a brand inside an array, generic or object type. |
| A server endpoint is an `endpoint(failureBody, handle)` from `server/json.ts`, mounted in `apiHandler` (`server/api.ts`): it gets the parsed URL, reads bodies with `readBody`, replies with `send`, and its throws become a JSON 500 (ADR-0023). | `treino-server/replies-through-json` oxlint rule (`lint/server-replies.mjs`) refuses a hand-written reply and a handler that reads `req.url`; `sendFailure` is private to `server/json.ts`. |
| No dead code: no file outside the app's reach, no export nothing imports, no unused dependency. A file run by path or found by directory listing goes in `entry` in `.fallowrc.json`. | fallow (`npm run lint:dead-code`), run by `.githooks/pre-commit` and `npm run check`. |
| Import a module in `src/modules/` only through its entry points (its root files); its tests do the same, and every module has tests. `src/domain` imports no UI or React, and `src/` never imports `server/`. | dependency-cruiser (`.dependency-cruiser.cjs`, `npm run lint:boundaries`) and `scripts/check-module-tests.mjs` (`npm run lint:modules`, which also wants a `.test.ts` beside each `server/` file), run by `.githooks/pre-commit` and `npm run check`. |
| No file is over 5000 tokens (bytes / 4), so an agent can read and edit it in one pass. Editing a large file means splitting it in the same change. Lockfiles are exempt. | `.githooks/pre-commit` runs `scripts/check-file-tokens.ts` on staged files. |
