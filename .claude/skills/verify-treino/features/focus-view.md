# Focus view

Below 900 px a Workout Session opens in a view of its own, and `Registo` lists one summary card for each session of its date. The view shows a top bar and the session, with a dock fixed at the bottom, and no `Secções` bar, Treino tabs, date stepper, `Definições`, theme toggle or `Enviar feedback`. A finish screen holds the rating, the After-effects and the note. From 900 px none of this exists: the session card and the Rest bar are as in [Workouts](./workouts.md). The code is `src/ui/FocusSession.tsx`, `FocusBar.tsx`, `SessionDock.tsx`, `FinishScreen.tsx` and `SessionSummaryCard.tsx`, with the next set and the Exercises that went up worked out in `src/modules/workout-session/` (`sessionFocus.ts`).

## Sub-features

- `workout-cards` below 900 px `Registo` shows one `section` for each session of the date, named by its title, after the date stepper: the title, `<done>/<total> séries feitas`, `Cardio feito: <n> min` when it counts, `no fim: <word>` when rated, and a button, the primary `Continuar o treino` when a set is pending, otherwise `Abrir`. The start picker or `Outro treino neste dia` and `Como está o corpo?` follow. `openSessionCard(page, title)` from `e2e/_driver.mjs` opens one below 900 px and does nothing from 900 px.
- `workout-focus` below 900 px a session opens in the focus view, hash `#treino/YYYY-MM-DD/<session id>`, a reload stays in it and the browser's back button leaves it. It shows the sync and alert lines, a top bar and the session (a `region` named by its title, with the same Exercise groups), and no `Secções` bar, Treino tabs, date stepper, `Definições`, theme toggle, `Enviar feedback` or `Dados`. The top bar has `Voltar` (back to `Registo` on the date, replacing the hash), the title, `<done>/<total>` (`.focus-count`), a thin `progress` named `Séries feitas`, and the button `Mais` (`aria-haspopup="menu"`), a `menu` of `menuitem`s: `Adicionar exercício`, `Adicionar cardio` (absent while the session has a Cardio), `Terminar treino` and `Eliminar treino` (asks first, deletes, then lands on `Registo`). In a read-only page every item but `Terminar treino` is disabled. The end of the list keeps the `<done>/<total> séries feitas` line and `Adicionar`. `leaveFocus(page)` from `e2e/_driver.mjs` taps `Voltar` until `Registo` shows, and `app.workoutTab` does it first.
- `workout-dock` the dock fixed at the bottom of the focus view (`.focus-dock`, above the iPhone's bottom safe area): the next set's button `Série <n> feita` over `<exercise> · 50 kg × 6` (`<exercise> · 6 reps` for bodyweight, `<exercise> · faltam as repetições` and disabled when the set has no reps), the Rest ([rest timer](./rest-timer.md)), or `Terminar treino` once every set is done, also while a Rest still runs from an earlier tick (the Rest is left alone, the dock just shows the button). A Rest belongs to the session whose set started it: another session's dock never shows it. The button does what the tick in the row does. The next set is the first pending set of the Exercise last ticked, else of the session.
- `workout-finish` `Terminar treino` (the dock's button, or `Mais`) opens the finish screen, a `region` titled `<title> feito` (the title alone while a set is pending), with `Voltar` (to the sets), three figures (`<done>/<total>` `séries`, `exercícios`, `subiram`), a list named `<n> exercícios que subiram` with each best set and its difference (`52,5 kg` `+2,5`, `12 reps` `+1`), `Cardio feito: <n> min` and `Músculos: …` when the session has them, the group `Como correu?` (the five words), `Depois do treino` when the session has After-effects, `Notas do treino` and the primary `Concluir`, which goes to `Início`. Nothing is stored for finishing. `openFinish(page)` opens it from the focus view and returns the `Como correu?` group.
- `workout-went-up` an Exercise went up when its best done set (most kg, then most reps) beats the best done set of the last earlier session that holds it, by kg or by reps at the same kg; none earlier means it did not. `e2e/focus-view.mjs` drives the figures, `src/modules/workout-session/tests/focus.test.ts` the rule.

## How to get to it (user POV)

- Below 900 px: `Começar <day>` or `Treino livre` on `Início` or `Registo`, `Continuar o treino` on `Início`, a card on `Registo`, or the hash `#treino/YYYY-MM-DD/<session id>`.

## Driving it with session.mjs

Preconditions: `{ mobile: true }` (390 px). The helpers `leaveFocus`, `openSessionCard`, `openFinish`, `openMenuItem` and `rateSession` are in `e2e/_driver.mjs`.

- **Drive it.** `{ mobile: true }`: `Começar Upper` lands in the focus view (`page.url()` ends `#treino/<date>/<id>`); fill reps, tap `getByRole('button', { name: /^Série 1 feita/ })`, and the row, `.focus-count` and the stored set follow, then `Descanso` shows in the dock. `leaveFocus(page)` and `Voltar` land on the card. `e2e/focus-view.mjs` drives it all at 390 px, and the 1280 px sidebar view of the same hash.
- **Finish.** Tick every set, then `getByRole('button', { name: 'Terminar treino', exact: true })` (or `Mais` → `Terminar treino` with a set pending). `getByRole('term')` and its following `dd` read the figures. Tap `Como correu?: Bem`, fill `Notas do treino`, `reloadApp(page)`: both are back after reopening the screen, and `Concluir` goes to `Início`.
- **Two sessions, delete.** Start a second session on the date: two cards named by their titles, each opening its own session. `Mais` → `Eliminar treino` asks first (`confirmNext`), then lands on `Registo`.
- **Hash.** `loadApp(page, URL + '#treino/<date>/not-a-session')` opens `Registo` on the date. At 1280 px the same focus hash shows the sidebar and the session card.
- **Proof.** `app.shot('focus')`, `app.shot('resting')` and `app.shot('finish')` at 390 px, `noHorizontalScroll(page, [])` on each, and every target 44 × 44 px or more. `e2e/focus-view.mjs` drives it.

## Gotchas

- The dock's button name starts `Série <n> feita`; a row's tick is `Série <n> de <exercise> feita`. Match the dock with `/^Série \d+ feita/`.
- `Voltar` exists on the top bar and on the finish screen: `leaveFocus` taps it until `Registo` shows.
- Which Exercise the dock follows is kept in the page, not stored, so a reload goes back to the first pending set of the session.
- After `setViewportSize` to 900 px or more, wait for the sidebar's `Secções` nav before asserting: the focus view goes away a moment later.
