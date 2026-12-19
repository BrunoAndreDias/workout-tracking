---
name: verify-treino
description: Drive the Treino workout app (React + Vite, data in a local SQLite store with localStorage as the working copy) in headless Chromium the way a user does, and capture screenshots, ARIA snapshots and stored state as proof. Use to verify any UI or behavior change in this repo — Workout Plans, Training Blocks, sessions and sets, After-effects, Material, backup, sync, theme — before calling it done.
---

# Verify Treino

The app is one page at `/` with two sections. Below 900 px a bottom bar, a `nav` named `Secções` with `Início` and `Treino`, switches between them; from 900 px a sidebar on the left replaces it, its `nav` also named `Secções`, with `Início`, `Registo`, `Plano de treino` and `Material` (see `features/home.md`). `Início` (`#inicio`, also a bare URL and any unknown hash) is the home page. `Treino` (`#treino`) holds the Workout Plans, the sessions of a date and the Material, on three tabs, `Registo`, `Plano de treino` and `Material`, in a `nav` named `Treino` below 900 px and in the sidebar from 900 px; `#treino/YYYY-MM-DD` opens `Registo` on that date. Below 900 px `Registo` lists one summary card for each session of the date, and a session opens in its own focus view, `#treino/YYYY-MM-DD/<session id>`: a top bar with `Voltar` and `Mais`, the session, and a dock at the bottom with the next set's button, the Rest or `Terminar treino`, and a finish screen with `Como correu?` and `Notas do treino`. The focus view hides the `Secções` bar, the tabs, the date stepper, `Definições` and `Enviar feedback` (see `features/workouts.md`). `openApp` and the shared driver flows reach a session through it: `Começar <day>` lands in the focus view, `leaveFocus`, `openSessionCard`, `openFinish` and `rateSession` in `e2e/_driver.mjs` move between it and `Registo`, and `app.workoutTab` leaves it first. Below 900 px Treino has no big title (a screen-reader `h1` stays): its tabs are the top of the page, with the `Definições` button at the right end of the tabs row, and `Início` keeps the button in a small bar at its top right; from 900 px the button sits at the bottom of the sidebar. `Definições` also holds the theme (`Aparência`: `Claro`, `Escuro`, `Floresta`) and the Backup (`Dados`: `Exportar dados`, `Importar dados`), and there is no theme toggle: `openSettings`, `closeSettings` and `setTheme` in `e2e/_settings.mjs` reach them. The sync line floats above the bottom bar, or near the bottom of the window beside the sidebar. The UI is in European Portuguese. Each store (`workout-tracking:exercises`, `:workout-plans`, `:workout-sessions`, `:equipment`, `:settings`) lives in a SQLite file served by the dev server at `/api/stores`, and the browser keeps a working copy in localStorage under the same keys. `launch.sh` gives its server a database of its own in `$RUN_DIR/workout.sqlite`, and `openApp` empties it, so a drive starts with no data. `openApp` opens `#treino`.

Read [`features/README.md`](features/README.md) before driving, then the feature file that matches the change.

## Launch

Run from the repo root. Never use or stop port 5180: that is the user's own `npm run dev`, often already running.

```sh
.claude/skills/verify-treino/scripts/launch.sh          # port 5190; pass another port if busy; add --fake-gh to file feedback
```

It starts a test server on its own database, leaves it running, and prints:

```
RUN_DIR=<repo>/e2e/shots/verify/<timestamp>-<port>
APP_URL=http://127.0.0.1:<port>/
```

Export both for every later command. If `node_modules/.bin/vite` is missing, run `npm install` first. Vite hot-reloads source edits, so one instance serves a whole fix-and-reverify loop.

## Doctor

```sh
.claude/skills/verify-treino/scripts/doctor.sh "$RUN_DIR"
```

Run it before the first drive and again after any drive that failed unexpectedly. A failing doctor means relaunch on a fresh port, not "drive anyway". Compile errors show up in `$RUN_DIR/vite.log` and as console errors in the page.

## Drive

Write a scenario script with Playwright through the session helper, then run it with `node`. Save scenario scripts in `$RUN_DIR` so they stay with the evidence. Import with an absolute path, because a relative import resolves from the scenario file:

```js
// $RUN_DIR/workouts.mjs
import { createWorkoutPlan } from '<repo>/e2e/_driver.mjs'
import { openApp } from '<repo>/.claude/skills/verify-treino/scripts/session.mjs'
const app = await openApp({ feature: 'workouts' })            // { mobile: true } for a 390 px phone
await app.workoutTab('Plano de treino')
await createWorkoutPlan(app.page, { name: 'Força', days: 3 })
app.check(await app.region('Upper').count() === 1, 'the plan opens on its Upper day')
await app.shot('plan')
await app.close()                                              // fails on any console error
```

```sh
APP_URL=$APP_URL RUN_DIR=$RUN_DIR node "$RUN_DIR/workouts.mjs"
```

`openApp`'s options and the helpers it returns are in `scripts/session.mjs`; it accepts every `window.confirm` and records it in `confirms`. `expectErrors` lists the console errors an injected fault should log: any other error fails `close()`, and so does an expected one that never appeared. The shared flows, seeds and fault injections are the exports of `e2e/_driver.mjs`: import them, never copy them. On a number field (`inputmode` numeric or decimal), `fill` selects the text and types the value key by key, as a user does, so each keystroke's commit runs; `fill('')` still clears in one go.

Handles. Use accessible names, not CSS position:

- A Workout Day card or a session card: `page.getByRole('region', { name: 'Upper', exact: true })`.
- An Exercise in a session: `getByRole('group', { name: '<exercise>' })`, its fields `Kg da série <n>` and `Repetições da série <n>`, and its tick `Série <n> de <exercise> feita`. Only one Exercise opens with the session: `openLift(session, '<exercise>')` from `e2e/_driver.mjs` opens a folded one (below 900 px it makes the Exercise the current one from `A seguir`; one under `Feitos` has no card to make current, so it opens its sheet and returns that dialog). Below 900 px `openSheet(session, '<exercise>')` opens the Exercise sheet (the `dialog` named by the Exercise, from its `Mais opções de <exercise>` or a tap on its row under `Feitos`) and `closeSheet` presses Escape; `removeLastSet` and `removeSessionExercise` use the sheet there and the ⋯ menu from 900 px. Below 900 px only the current Exercise has fields, for its first pending set, and no row tick: the set is ticked by the dock's `Série <n> feita` (`skipRest(page)` clears the Rest first).
- Panels (exercise picker, backup import, `Definições`): `page.getByRole('dialog')`, or by name when two are open (the import panel nests in `Definições`). Close one with `Fechar` or Escape.
- The exercise search box: `getByLabel('Pesquisar exercício')`. Result rows are `.result` buttons.

Each feature file lists the exact names its flow uses.

Full regressions already exist. Run them against your instance with `e2e.sh`, never by hand. It hands each script your instance's `APP_URL` and database. Each script starts by emptying your instance's database.

```sh
.claude/skills/verify-treino/scripts/e2e.sh "$RUN_DIR"                    # every e2e/*.mjs
.claude/skills/verify-treino/scripts/e2e.sh "$RUN_DIR" backup crash       # only these
```

Run them on an instance launched without `--fake-gh`: `e2e/feedback.mjs` checks that the feedback button is off, so it fails on a `--fake-gh` instance. `e2e/feedback-file.mjs` starts its own fake-`gh` server either way. `e2e.sh` saves the whole output in `$RUN_DIR/e2e.log`. `dictation` downloads the real Whisper model once, about 250 MB.

Two `openApp` calls in one drive share the server: the second one empties it unless you pass `{ fresh: false }`, which opens a second device on the same data.

## Evidence

Everything goes to `$RUN_DIR/<feature>/`, which is gitignored under `e2e/shots/`. Each folder holds a `steps.log` with every check, plus PNG screenshots, `.aria.yml` snapshots and `storage.json`. A proof:

- **Real user path.** Click the real buttons and type into the real fields. The behaviour under test goes through the UI: never dispatch reducer actions, never use `page.evaluate` to change state. The one exception is setup, and only through `seedStored` or `putStore` (the app boots from the server), never by writing localStorage yourself. `page.evaluate` is only for reading, through `stored()`.
- **Action and result.** Capture the state before and after: the sets before and after a tick, a screenshot of the open panel and of the view after confirming.
- **Settled screenshots.** Switches and other controls animate for about 0.15 s, so a screenshot taken straight after a click can show the old state. Wait 300 ms (`page.waitForTimeout(300)`) after a click before `shot()`, and look at the PNG to confirm it shows the state your checks assert.
- **Side effects.** A change that persists is proven by `reloadApp(page)` from `e2e/_driver.mjs` (a reload that waits for the app to render, which happens after it fetches the stores) followed by the same assertions, plus `saveStored()` showing the stored value. A status line on screen alone is not proof. To show what reached the server's database, run `scripts/stores.sh "$RUN_DIR"`. It prints one line per store with its rev, last write and size. `scripts/stores.sh "$RUN_DIR" workout-plans` prints that store's document, and `--snapshots` prints the daily copies instead. It opens only `$RUN_DIR/workout.sqlite`, read-only; save its output in the feature folder.
- **Numbers.** Assert exact rendered values: kg, reps, set counts. "Something changed" is not an assertion. Numbers use pt-PT formatting: a decimal comma, and a narrow no-break space as the thousands separator.
- **Phone layout.** A layout change also needs `{ mobile: true }`, a screenshot, and the driver's `noHorizontalScroll(page, [])` (pass selectors such as `['dialog .panel-body']` to check inner panels too).
- **Console.** `close()` must pass, which means no console errors beyond the `expectErrors` you passed, and each of those appeared.

Report which feature IDs and entry points you drove, with the artifact paths. A path you didn't drive is unverified, even if a sibling path works.

## Cleanup

```sh
.claude/skills/verify-treino/scripts/cleanup.sh "$RUN_DIR"
```

It stops only the server `launch.sh` started and keeps the evidence. Run it after every failed attempt too. Never `pkill node` or `pkill vite`: the user's dev server is a node process too. Delete old `e2e/shots/verify/*` folders only when the user asks.
