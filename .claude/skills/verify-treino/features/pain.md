# Pain (Dor)

On a session card in `Registo`, each open Exercise has a `Dor` pill beside its RIR one, at its foot, that logs how much the Exercise hurts, 0 to 10. Above 5 the Exercise reads a stop line, the next Suggested Target holds the load, the plan's row reads `Dor`, and two such sessions in a row put the Exercise on `Exercícios a rever` at once, mid-block.

## Sub-features

- `pain-score` is the button `Dor de <exercise>` (`.pain-lift` in `.lift-foot`, text `Dor` with none, else `Dor <n>`, `.pain-alarm` and red above 5). Pressing it grows the same `.dial` as RIR, with 11 `.dial-item`s `0`–`10` clockwise from bottom-left, `6`–`10` `.dial-alarm`, and `— nenhuma` (`.dial-clear`) at the bottom centre, which clears the score. Held still with no score, its centre is empty and no item is chosen, since letting go stores nothing. The dial is wider than the RIR one, so every item stays apart, and it stays on a 390 px screen. It works before any set is done. 0 is stored. Arrow keys step it, Delete clears, and it is disabled read-only. Stored as the Exercise's `pain` (left out with none).
- `pain-stop` is the `.lift-stop` line `Dor acima de 5: pára este exercício.` (`role=status`) under the Exercise header while its score is above 5. A folded Exercise shows `Dor <n>` in its `.lift-check`, red above 5.
- `pain-hold` is the Suggested Target after a session whose latest score for the Exercise is above 5: no load rise, bodyweight's first kilo included, reps at most the top of the range, and `.lift-change` reading `Dor 6 no último treino: mantém 60 kg × 8`. Drops still happen, the reason naming the pain (`Dor 6 no último treino. Com este esforço ficarias abaixo de 6–8 pela segunda vez: desce para 77,5 kg`). A session with a score and no done set counts as the latest; its kg come from the session before.
- `pain-plan` is the `.pain-flag` `Dor` on a Planned Exercise's row of the current block while the Exercise's latest session has pain above 5.
- `pain-review` is the `.run-row` `<exercise> · Dor em 2 treinos seguidos` in `Exercícios a rever` when the last two sessions both have pain above 5, for an Exercise planned in the current block, Principal included, at any week of the block. `Trocar <exercise> pela dor` (text `Trocar`) swaps it as a due run does, its picker listing `Mesmo movimento` first ([picker](./picker.md), [blocks](./blocks.md)). It never offers `Manter`. An Exercise also stalled or past its length keeps its own run row above, with that row's actions, so a stalled Principal has `Manter` on its run row and `Trocar` only on its pain row. `Baixar carga de <exercise>`, offered only with a load, stores `lowerLoad: true` on the latest session's Exercise; the row goes, and the next start comes down one step, from 60 to 57,5 kg, with its reps worked out again (`Dor 7 no último treino e escolheste baixar a carga: desce para 57,5 kg e faz 8.`). The row also goes once a later session logs 5 or less, or no score. It is judged as of today, on today's block, so a past empty date between two painful sessions and a later low score shows no row, and one in an earlier block lists only Exercises the current block plans, whose `Trocar` swaps them in the current block.
- `pain-remove` is `Remover <exercise>` in the Exercise's ⋯ menu (`removeSessionExercise` from `e2e/_driver.mjs`) on an Exercise with a score: it confirms, naming `a dor registada (<n>)`.

## How to get to it (user POV)

- `Treino` → `Registo`, a session started from a day, the `Dor` button of an Exercise; the start card of a later date for `Exercícios a rever`; `Plano de treino` for the row flag.

## Driving it with session.mjs

Preconditions:

- Those of [Workouts](./workouts.md). `e2e/_dial.mjs` has `rollPain(page, button, <0–10 | 'clear'>)` and `pressRir(page, button, whileHeld)`, which presses any dial.

- **Score and stop.** At 390 px on a new 3-day plan, 3 days ago `Começar Upper`: `Flat Barbell Bench Press` stays on one line, its `Dor` pill in the foot. `rollPain` to 6 before any set: `Dor 6` and the stop line. Fill 60 × 8 on each set and tick them. After `reloadApp(page)` its folded line reads `Dor 6` in red, and opened, the score and the stop line are back, and `app.stored().workoutSessions` is version 9 with the Exercise's `pain: 6`.
- **Hold.** 2 days ago `Upper`: every set at 60 kg, not 62,5, the target line `Hoje 60 kg × 8` with the badge `Dor`, and its reason `Dor 6 no último treino: mantém 60 kg × 8`. Roll 7 and tick the sets. `Plano de treino` → `Upper`: the row reads `Dor`.
- **Review.** Today: `Exercícios a rever` lists `Flat Barbell Bench Press · Dor em 2 treinos seguidos` with `Trocar` and `Baixar carga`, and no `Manter`. `Baixar carga` removes the region; `Upper` starts at 57,5 kg. Rolling 3 there drops the stop line and, in the plan, the `Dor` flag; `Remover Flat Barbell Bench Press` from its ⋯ menu asks first, naming `a dor registada (3)`. Back on 2 days ago, clear the score and roll 7 again (the mark goes with the clear): yesterday, empty, shows no `Exercícios a rever`. `e2e/pain.mjs` drives all of this.

## Gotchas

- Only the latest session with a done set or a score counts, so a session opened with no tick and no score changes nothing.
- The lower-load mark needs a score above 5 on its Exercise: lowering that score to 5 or clearing it drops the mark. A stored mark on a lower score is refused as `a lower-load mark is true, on an Exercise with pain above 5`.
- A session already started keeps its saved target and reason; a score edited later changes only the next start.
- Never drive port 5180.
