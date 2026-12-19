# Treino verification map

This directory is the maintained source for verifying what a user can do in Treino. Read this index, then use the matching feature file as the recipe. The harness is `scripts/session.mjs`, described in `../SKILL.md`.

## Baseline preconditions

- Start an instance with `scripts/launch.sh`, and export the `RUN_DIR` and `APP_URL` it prints.
- `scripts/doctor.sh "$RUN_DIR"` prints `doctor: ok`.
- Every drive opens a fresh browser context through `openApp({ feature })`, on `Treino` (`#treino`), on its `Registo` tab for today. A bare URL opens `Início` instead. The app then has no Workout Plan, no session, and no Local.
- Never drive port 5180. It is the user's dev server, and its database holds the user's real data.

## Driving conventions

- Reach things by role and accessible name. Labels are in Portuguese and must match exactly, including accents and curly quotes.
- Panels are native modal `<dialog>`s (`Panel`, opened with `showModal()`): focus stays inside, Escape or a click on the dimmed area beside the panel closes it, and closing returns focus to the button that opened it. Wait for `dialog.waitFor({ state: 'detached' })` after a confirm before asserting on the plan.
- Name fields (the `<label>: <name>. Clica para renomear` buttons and the plan title) are a `<form>`: Enter (or the plan title's `Guardar`) saves, and Escape (or `Cancelar`) drops the draft. Leaving the field saves nothing: a `Clica para renomear` field closes and drops its draft, the plan title's form stays open with it. A blank or unchanged name saves nothing.
- Number fields (sets, reps, kg, weeks) save each value that parses as you type. `fill('5')` is enough, and you don't need Enter or blur. Escape puts back the value the field had when it took focus, and saves it (`e2e/number-escape.mjs`). `CODING_STANDARDS.md` (Fields and panels) lists which fields save how.
- Fields that add or pick something (`Nome do novo local`, `Novo material`, `Pesquisar exercício`, `Nome` in `Novo plano de treino`) sit in a form, so Enter submits them.
- A seed goes through the app's own reader first: `putStore`, `putSessions` and `seedStored` throw when the reader refuses the document, so a seed that would load as an unreadable Store fails at the call. To plant a refused document on purpose, call `seedRefused(url, name, doc, rule)`, which asserts that the reader refuses it with that rule (`STORED_RULES` has the shared ones).
- Destructive actions use `window.confirm`. The harness accepts it and records the message in `app.confirms`, so assert on that text.
- The app renders only after it has fetched the server's stores, after the page's `load` event. After a reload use `reloadApp(page)` from `e2e/_driver.mjs`, or a locator that waits, before `.count()`.
- Don't plant a document with a raw `localStorage.setItem` from the page: write it on the server with `putStore(page, APP_URL, '<store>', doc)` from `e2e/_driver.mjs` (`<store>` is a `STORE_ADDRESS` name such as `workoutPlans`), then reload. What a reload does to a raw write is in [sync-reload.md](sync-reload.md).
- Build the state under test through the UI (`createWorkoutPlan`, `addExercise` and the other flows in `e2e/_driver.mjs`), never by writing localStorage. Setup that is not under test may be planted with `seedStored(page, APP_URL, state)` before the first load.
- Switch Treino's tabs with `app.workoutTab('Registo' | 'Plano de treino' | 'Material')`, which below 900 px first taps `Treino` in the `Secções` bar when `Início` is showing, then the tab; from 900 px (the default 1280 px desktop) it clicks the item in the `Secções` sidebar. It waits until the tab is current. Treino's hash is `#treino[/YYYY-MM-DD[/<session id>]]`, the session id naming a session's focus view below 900 px, which hides the `Secções` bar and the tabs: `app.workoutTab` taps `Voltar` first (`leaveFocus` in `e2e/_driver.mjs`), and `openSessionCard(page, title)` opens a card of `Registo` from it; `#inicio`, a bare URL and any other hash, such as the old `#relogio`, open `Início`. The tab is not in the hash.
- `locator.count()` and `textContent()` on a locator that has not rendered yet do not wait: after a click that opens a panel or a notice, `await locator.waitFor()` first.
- Two `role=alert` lines can be up at once: the storage-full line and a sync or backup error. Scope an alert to its region or `.filter({ hasText })` it.
- Numbers group thousands with U+202F, a narrow no-break space. Compare text after `.replace(/\s/g, ' ')`, or strip whitespace.

## Proof and skip reporting

- **What a UI proof contains:** a screenshot plus `steps.log` assertions on exact rendered values: kg, reps, set counts.
- **What a change that persists needs on top:** a `reloadApp(page)` with the same assertions, and `saveStored()`.
- **Layout changes:** also drive `{ mobile: true }` and assert there's no horizontal scroll.
- **What to report for each run:** the feature IDs driven, the entry point used, and the artifact paths.
- **Paths you didn't drive:** a path not driven is reported as not verified. A different path to the same feature is no substitute.

## Feature entry contract

Each feature file starts with an H1 and one paragraph describing what the user sees. Then it has exactly four H2 sections, in this order:

1. `Sub-features` gives short IDs, one line each.
2. `How to get to it (user POV)` lists every entry point.
3. `Driving it with session.mjs` starts with `Preconditions:`. Then come labeled bullets, each pairing a user action with the exact call and the result you can observe.
4. `Gotchas` lists traps.

## Features

- [Início](./home.md): the home page a bare URL opens, headed by today's date, with `Hoje` (the start picker and `Outro dia`), the `Esta semana` strip, `Como está o corpo?` and `Plano ativo`, and the `Secções` bottom bar that switches between `Início` and `Treino`, or from 900 px the sidebar that folds into a rail.
- [Workouts](./workouts.md): the `Treino` view, with Workout Plans made of a Training Split and Training Blocks, the exercise catalog, the session logger per date with suggested sets ticked with a check button, below 900 px its focus view, the dock and the finish screen, `Registo`'s session cards, the end-of-session feel, and After-effects on the sessions of the last three days.
- [Focus view](./focus-view.md): below 900 px a session's own view with its top bar and `Mais` menu, the dock with the next set and the Rest, the finish screen with `Como correu?` and `Concluir`, `Registo`'s session cards, and the hash `#treino/<date>/<session id>`.
- [Start picker](./start-picker.md): a card leading with the selected day of the current block (when it was last trained, its Exercises and sets, the Exercises whose Suggested Target changed, the block's notices) and `Começar <day>`, then the other days as `Outro dia` chips and `Treino livre`, on `Início` and `Registo`.
- [Rest bar and dock](./rest-timer.md): the `Descanso` bar a ticked set starts at the bottom of `Registo`, and below 900 px the dock of the focus view that shows it with the next set, its length from the Exercise's Role, `−15`, `+15`, `Saltar`, and `Vai!` at zero.
- [Superset](./superset.md): below 900 px `Fazer outro em conjunto` and the sheet `Fazer em conjunto`, the block `Superset · ronda <n> de <total>`, the dock `Feito` with `segue <X>, sem descanso`, one Rest at the round's end, `Superset feito`, `Tirar do superset`, and from 900 px the `Superset` label on the session card.
- [Definições](./settings.md): the ⚙ button (top right of `Início`, right end of Treino's tabs row below 900 px, the sidebar from 900 px) and its panel: the Rest length of each Role, `Alterado` and `Repor`, kept in the Settings Store, then `Aparência` (the theme) and `Dados` (the Backup).
- [Cardio](./cardio.md): a Workout Day's planned Cardio and a session's logged one, whole minutes, added through `Adicionar`, with `Cardio feito`, and read as `Cardio` in the calendar when it is all a session counts.
- [Workout Plans](./plans.md): creating and renaming a plan (below 900 px from the Mais sheet, with the block and muscles rows and the day pills above the day), the 3-day and 4-day templates, the day tabs and each Planned Exercise's Role, sets, reps, run of weeks, swap, removal and the supersets of a day (`Juntar com o seguinte`, `Tirar do superset`).
- [Suggested Target](./suggested-target.md): the suggested sets of a started session and the text under each Exercise, one quiet `Última … · alvo … · RIR …` line with a stronger line above it when the app changes something.
- [Pain](./pain.md): the `Dor` button and dial on each Exercise of a session, the stop line above 5, the load it holds, the `Dor` flag on the plan, and the pain row in `Exercícios a rever` with `Trocar` and `Baixar carga`.
- [Training Blocks](./blocks.md): the blocks of a Workout Plan, with their weeks and Light Week Rhythm `Semanas leves`, `Começar aqui`, the week count, the new-block notice and the Exercise Runs to review.
- [Semana passada](./last-week.md): the card at the top of `Registo` comparing the last finished training week with the weeks before (falls, rises, `carga baixada`), its `Trocar` on every row, and the `Semana leve` dialog that starts a light week for the Exercises the user ticks.
- [Muscle volume](./muscles.md): the `Plano de treino` aside `Músculos de <day>` and the region `Músculos por semana` (below 900 px in a panel its muscles row opens), with the body heat map, the ranked list and its notes.
- [Exercise picker](./picker.md): `Adicionar exercício` and `Trocar exercício`, with the search, the muscle-group filter, `Criar`, and each catalog Exercise's body map of where it is felt (`Alvo`, `Apoio`).
- [Date and calendar](./calendar.md): the `Registo` date stepper and the month calendar its heading opens, with each date's sessions marked and listed.
- [Material](./equipment.md): `Treino` → `Material`, with the Locais and their material, the user's own material, each Exercise's material with `Alterado` and `Repor`, and the picker's `Falta:` flags and order.
- [Backup](./backup.md): export all data to a JSON file, import it with merge or replace, and reject corrupt files.
- [Server store](./sync.md): the stores on disk, a second browser on the same server, the offline line, the broken line, the conflict line with `Recarregar`, the refused line, the storage-full line, the unread line, the read-only app of a browser that blocks its storage, and the upload of a browser's data to an empty server. Its drives are in [sync-driving.md](./sync-driving.md), and what a reload does to a raw write is in [sync-reload.md](./sync-reload.md).
- [Dictation](./dictation.md): the mic button on the exercise, workout and After-effect notes, on-device Whisper small, with the status line and the appended text.
- [Feedback](./feedback.md): `Enviar feedback`, a round button floating bottom-right above the bottom bar (from 900 px, above the bottom of the window), on `Início` and every Treino tab but not in a session's focus view, which files a GitHub issue labelled `agent:explore` through `gh` under `npm run dev` and `npm run serve`, and is absent under `WORKOUT_TEST=1`.
- [Crash page](./crash.md): what shows instead of a blank page when the app fails to start or a render throws, with `Exportar dados` read straight from the browser and `Recarregar`.
- [Theme](./theme.md): the `Claro`, `Escuro` and `Floresta` choice in `Aparência`, in Definições.
- [Home screen app](./pwa.md): the manifest, the icons and the head tags that let the iPhone add the app to its home screen.
