# Start picker

One component starts a Workout Session from `Início`'s `Hoje` card and from `Treino` → `Registo` (`src/ui/StartPicker.tsx`): the card and the `Outro dia` chips below it. The selected day and each day's days since come from Block State (`src/modules/block-state/lib/selectedDay.ts`), the preview from `src/modules/start-picker/`.

## Sub-features

- `workout-start` is the start picker, on `Treino` → `Registo` on a date with no session (and through `Outro treino neste dia`) and on `Início`'s `Hoje` card, never on a future date. The days are those of the current block (a new plan's cycle starts on creation; the first block in a plan stored with no start; on a date before the week of `Começar aqui`, the block the cycle starts on), each with when its place in the block (across the plan's blocks) was last trained, counted from the date shown, by sessions with a done set only: `hoje`, `ontem`, `há <n> dias` or `ainda não`; sessions after the date, Treino livre and other plans' sessions don't count. The selected day is the one longest without such a session (never trained counts longest; a tie goes to the earlier day). The card leads with it: `Hoje` (on today only), after the notices of a new block (`Novo bloco`) and of Exercises to review, which the card shows on both pages, its name as the title (`.start-day-name`), `.start-meta` `<since> · <n> exercícios · <n> séries` (the sets the session starts with, two thirds in a Light Week) plus ` · Cardio <n> min` when the day plans one, and `.block-line` `<block> · semana <w> de <n>` (just `<block>` before the cycle starts) plus ` · semana leve`, ` · semana leve em alguns exercícios` (an early light week for only some Exercises, [last-week](./last-week.md)) or ` · próxima semana leve` ([Training Blocks](./blocks.md)). Then the list `Alvos que mudam`: up to three Planned Exercises whose Suggested Target (the same function as the started session, light weeks included) differs from their last done set, each a `.start-row` with the name (cut with an ellipsis), the kg (`52,5 kg`) when the kg changed, else the load (`60 kg × 6`, or `12 reps` for bodyweight), and a badge with the change (`+2,5`, read `+2,5 kg`; `−1 rep`, `+2 reps`). An Exercise never done, or the same as last time, is not listed. Under them `.start-more` reads `+ <n> exercícios iguais à última vez` when every other Exercise is the same as last time, else `+ <n> exercícios` (more than three changed, or one was never done). Then `Começar <selected day>` (primary, full width). Below the card, the region `Outro dia`: the `group` `Dia de treino` of the block's other days as chips reading `<day> <since>`, from the one after the selected day round the block, then the chip `Treino livre`, which starts a blank session. Tapping a day chip moves that day into the card (it does not start it) and puts focus on `Começar <day>`. With no active plan: `Sem treino registado` (`Outro treino` once the date has a session), `Ainda não tens plano de treino. Cria um em Plano de treino, ou regista um treino livre.` and the button `Treino livre`, and no `Outro dia`. Registo's card for today reads exactly as Início's. Read-only access shows every button disabled.
- `workout-start-in-progress` is `Início`'s card while today has an unfinished session: see [Início](./home.md), `home-in-progress`.

## How to get to it (user POV)

- `Início`, the `Hoje` card, while today has no unfinished session.
- `Treino` → `Registo` on a date with no session, or `Outro treino neste dia`.

## Driving it with session.mjs

Preconditions and helpers are those of [Workouts](./workouts.md). `dayPick(page, 'Upper')`, `dayPicks(page)` and `startDay(page, 'Upper')` from `e2e/_driver.mjs` find a day chip, list the chips of the other days with their `hoje` / `ontem` / `há N dias` / `ainda não`, and start a day (tapping its chip first when it is not the selected one). Seed done sessions with `putSessions` to set the days since.

- **Past date.** `Dia anterior` three times: the days count from that date and ignore later sessions; `Começar <day>` stores the session on that date; `Outro treino neste dia` opens the picker under `Outro treino`, and any new session closes it again: a start from it, or one from `Início` while it was left open (back in `Registo`, the button shows, not the picker). Changing the date closes it too. A future date (`#treino/<tomorrow>`) shows `Dia futuro` and no picker.
- **Read-only.** With storage blocked every button of the picker is disabled and nothing is written.
- **Proof.** `app.shot('start-picker')` at 390 px with `{ mobile: true }`, light and dark, and at 1280 px; `noHorizontalScroll(page, [])`; every chip and `Começar` at least 44 × 44. `e2e/start-picker.mjs` and `e2e/home.mjs` drive it.

## Gotchas

- A session with no done set does not count as training its day, so a day just started still reads `ainda não` until a set is done.
- Each day chip's name is `<day> <since>`, so a plain `getByRole('button', { name: 'Upper', exact: true })` no longer finds it: use `dayPick`.
- The selected day has no chip: `dayPicks` lists the other days only, and the selected one is `.start-day-name` and `Começar <day>`.
