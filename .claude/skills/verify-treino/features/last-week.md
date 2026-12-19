# Semana passada

On `Treino` → `Registo`, a card compares the last finished training week with the weeks before it, lets the user start a light week for the Exercises they pick, and swaps an Exercise on every day.

## Sub-features

- `workout-last-week` is the card `Semana passada` (a region) at the top of `Registo`, above the date stepper, on every date, when the active plan has a finished training week (a past week with a done set). It compares each Exercise of the block that week belonged to (week 1 of a new block still reads the old block's Exercises) done that week with its previous Scored Week (an earlier week it was done and not light): a **Queda** is the week's best Estimated 1RM at least 5% below it (4.9% is `igual`), any increase is a rise; a bodyweight Exercise (a done set without load in either week) falls on a lower load or on the same load with reps plus RIR at least 5% and at least 1 rep lower, and its row reads `−2 reps` or `−5 kg`. A drop the plan caused (the week's session has `lowerLoad`, started from a lower target kg, or from another RIR Target than the week before) is not a fall: its row reads `carga baixada` and the count line adds `1 com carga baixada`. An Exercise with no previous Scored Week, or light that week, is left out; a week where every Exercise was light reads `Semana leve: sem comparação`. `.last-week-counts` reads `3 desceram · 1 subiu · 12 iguais` (zero parts left out), then `.start-row` rows `<exercise> −6 %` / `+3 %`, each with `Trocar <exercise> (semana passada)` (text `Trocar`, Principal included; absent when the current block no longer plans it): it swaps the Exercise on every day of the block that plans it with `Outro ângulo` first (so does `Em todos os dias` in the plan's `Trocar exercício`), a new Exercise Run from today. The panel never triggers or suggests anything. `Semana leve` (shown unless this week is already a Light Week or an early light week is already marked) opens the dialog `Semana leve` with one checkbox per Exercise of the block the week will land in (the ones that fell pre-ticked), `Começar semana leve` (disabled with none ticked) and a line saying the week lands on this week while it holds no done set, else on the next training week. It stores `earlyLight` on the plan (see [blocks](./blocks.md)). Until the week it lands on holds a done set the panel shows `Semana leve marcada para esta semana.` (or `… para a próxima semana de treino.`) and `Cancelar semana leve`, in place of `Semana leve`; a mark for next week keeps them after sets are done this week. `e2e/last-week.mjs` drives it; the numbers are unit tests (`src/modules/block-state/tests/lastWeek.test.ts`, `earlyLight.test.ts`).

## How to get to it (user POV)

- `Treino` → `Registo`, the card at the top of the page.

## Driving it with session.mjs

Preconditions and helpers are those of [Workouts](./workouts.md).

- **Numbers.** On a new 3-day plan, `putStore` the plans with `start.since` and every run's `since` 3 Mondays ago, and `putSessions` for the last 3 Mondays holding bench press, Pull-Ups, lateral raises and curls (`Flat Barbell Bench Press`, `Pull-Ups`, `Dumbbell Lateral Raises`, `Standing Barbell Curls`), 1 done set each: the 2 older weeks at 100, 20, 10 and 30 kg and the last at 94, 19, 9,3 and 30,9 kg (all 6 to 12 reps at RIR 2). Reload: `3 desceram · 1 subiu` and the rows `−6 %`, `−5 %`, `−7 %` and `+3 %`. `e2e/last-week.mjs` drives it.
- **Light week.** `Semana leve` opens the dialog with the three that fell ticked. Ticking every Exercise and `Começar semana leve`: the `.block-line` reads `semana leve`, `Começar Upper` starts every Exercise with two thirds of its sets and `light: true` on its target, and `Plano de treino` reads `Semanas leves: 4 e 10, …`. Ticking two: the block line reads `semana leve em alguns exercícios`, only those start reduced and the hint still names weeks 6 e 12, and adds `Semana 4 leve só em alguns exercícios.` (with `Nenhuma` it lists only that sentence; a mark naming no Exercise the block still plans lights nothing). With a done set this week the dialog says the week lands on the next training week and the block line reads `próxima semana leve` (the stored `earlyLight[0].from` is next Monday; moving the sessions and the start a week back puts it on the current week). `Cancelar semana leve` takes it off.
- **Swaps.** The curls are on `Upper` and `Full body`: `Trocar Standing Barbell Curls (semana passada)` lists `Outro ângulo` first and swaps both days. In `Plano de treino`, `Trocar exercício` on an Exercise of one day opens the picker at once; on the curls it asks in the group `Trocar em`.

## Gotchas

- The card is absent on a plan with no finished training week, and before the cycle starts `Semana leve` is not offered.
- Never drive port 5180.
