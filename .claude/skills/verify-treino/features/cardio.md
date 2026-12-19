# Cardio

A Workout Day can plan one Cardio and a Workout Session can hold one: whole minutes and nothing else. In `Plano de treino` it is a row of the day's card; on `Registo` it is a group of the session card, with a check button to mark it done.

## Sub-features

- `workout-day-add` is the day's `Adicionar` button (a plus icon, `aria-expanded`), which shows the buttons `Exercício` (the picker) and `Cardio` (`e2e/cardio-plan.mjs`). `Cardio` is absent while the day has one. A new plan's days have none.
- `workout-planned-cardio` is the day's one Cardio row (`.planned.planned-cardio`), one button `Editar cardio`: `.planned-name` `Cardio`, `.planned-figure` `<n> min` and a chevron. It opens a panel titled `Cardio` (the eyebrow the day's name) with the textbox `Minutos de cardio` (a whole number from 1; `0` or blank keeps the minutes it had) between `Menos minutos` and `Mais minutos`, and `Remover cardio de <day>`, which closes the panel (`openPlanned(day, 'Cardio')`, `closePlanned`). It is added at 30 minutes after the rows already there and keeps that place: an Exercise added later goes after it, and removing a row above it moves it up. `Novo bloco` copies it. It is stored in the day as `cardio: { minutes, at }`, `at` being the number of Planned Exercises before it (plans document version 6; a version 5 plan loads with no Cardio).
- `workout-session-cardio` is the session's one Cardio, the group `Cardio` (`.lift.lift-cardio`, `e2e/cardio-session.mjs`): `.lift-name` `Cardio`, `Remover cardio` (one tap with no minutes, else it confirms `Remover o cardio e os <n> min registados?`), the textbox `Minutos de cardio` (a whole number from 0, no decimals; empty is no minutes, placeholder `—`) with the unit `min`, and the check button `Cardio feito` (`aria-pressed`; disabled with no minutes; again un-marks; clearing the minutes un-marks it). A session started from a day with a Cardio gets it pending at the planned minutes, at the day's place; `Adicionar` then `Cardio` adds one with no minutes after the Exercises already there (the choice is absent while the session has one), and removing an Exercise above it moves it up. The session keeps its own copy: editing the plan's Cardio never changes it, and its minutes never change the plan. It counts only when done at 1 minute or more: the foot then reads `.sets-done.session-cardio` `Cardio feito: <n> min` (also in a session with no sets). Stored as the session's `cardio: { done, minutes, at }` (`minutes` `null` when empty, never with `done: true`; since sessions version 6, and a version 5 session loads with none).
- `cardio-calendar` is how Cardio reads in `workout-calendar` (`e2e/cardio-calendar.mjs`). A session whose only counted thing is a done Cardio of 1 minute or more marks its date with the `.calendar-mark` `Cardio` (whatever day it started from), and the date's name and the month's list read `Cardio`; a session with a done set and a Cardio reads as its Workout Day (`Upper`). A pending Cardio, or a done one at 0 minutes, marks nothing. Cardio never counts toward a Training Block's training weeks (a cardio-only week pauses the block), the muscle groups trained, the Reference Range or a Suggested Target.

## How to get to it (user POV)

- `Plano de treino`, a day's card, `Adicionar`, then `Cardio`.
- `Registo`, `Começar <day>` on a day that plans a Cardio.
- `Registo`, a started session (from a day or `Treino livre`), `Adicionar`, then `Cardio`.

## Driving it with session.mjs

Preconditions:

- Fresh context, which opens on `Treino`. Build state through the UI with `createWorkoutPlan(page, { name, days })`, `workoutDay(page, name)`, `addPlannedCardio(day, minutes)`, `logCardio(session, minutes)` (types the minutes and marks it done) and `openAddChoice(scope)` from `e2e/_driver.mjs`.

- **Plan.** `app.workoutTab('Plano de treino')`, `createWorkoutPlan(page, { name: 'Força', days: 3 })`, then `addPlannedCardio(await workoutDay(page, 'Upper'), 25)`: Upper's last `.planned-name` is `Cardio` and its `.planned-figure` reads `25 min` (`addPlannedCardio` types the minutes in the panel). `app.stored().workoutPlans` is at `WORKOUT_PLANS_SCHEMA_VERSION` (10) with the day's `cardio: { minutes: 25, at: 8 }`.
- **Start.** `app.workoutTab('Registo')`, `Começar Upper`: the region `Upper` ends with the group `Cardio`, `Minutos de cardio` `25`, `Cardio feito` not pressed.
- **Log.** Fill `Minutos de cardio` with `40`, then click `Cardio feito`: it is pressed and the foot reads `Cardio feito: 40 min`. `app.stored().workoutSessions` is version 9 with `cardio: { done: true, minutes: 40, at: 8 }` (the day's place), and the plan still says 25.
- **Calendar.** With `today: FIXED_TODAY` in `openPage`, log a mixed `Upper` (a done set and `logCardio(upper, 30)`) and on another date a `Treino livre` with `logCardio(livre, 20)`, then open the calendar from the date heading: the first date reads `Upper`, the second `Cardio`.
- **Blank.** `Outro treino neste dia`, `Treino livre`, `openAddChoice(livre)`, `Cardio`: `Minutos de cardio` is empty and `Cardio feito` disabled.

## Gotchas

- `Adicionar` toggles the choice: `openAddChoice(scope)` opens it only when it is closed.
- Both the plan panel and the session group use the textbox name `Minutos de cardio`: scope it to the panel (`openPlanned(day, 'Cardio')`) or to the group `Cardio`.
- A done Cardio of 0 minutes counts for nothing, so the foot shows no `Cardio feito:` line for it.
- The recipe above is at the default 1280 px. Below 900 px a session has no `Adicionar`: its focus view's `Mais` menu has `Adicionar cardio` (absent while the session has one), and the dock's `Cardio feito` marks it. `addSessionCardio(scope)` and `logCardio(session, minutes)` handle both widths.
