# Start picker

One component starts a Workout Session from `Início`'s `Hoje` card and from `Treino` → `Registo` (`src/ui/StartPicker.tsx`). The selected day and each day's days since come from Block State (`src/modules/block-state/lib/selectedDay.ts`), the preview from `src/modules/start-picker/`.

## Sub-features

- `workout-start` is the start picker, on `Treino` → `Registo` on a date with no session (and through `Outro treino neste dia`) and on `Início`'s `Hoje` card, never on a future date. Above it, `.block-line` reads `<block> · semana <w> de <n>`, or just `<block>` before the cycle starts, plus ` · semana leve` in a Light Week or ` · próxima semana leve` the week before one ([Training Blocks](./blocks.md)). Then the group `Dia de treino`: every day of the current block (a new plan's cycle starts on creation; the first block in a plan stored with no start; on a date before the week of `Começar aqui`, the block the cycle starts on) as an equal button reading `<day> hoje`, `<day> ontem`, `<day> há <n> dias` or `<day> ainda não`, counted from the date shown by the day's place in the block (across the plan's blocks), by sessions with a done set only; sessions after the date, Treino livre and other plans' sessions don't count. The selected day (`aria-pressed`) is the one longest without such a session (never trained counts longest; a tie goes to the earlier day), and tapping another selects it. Under the days a preview lists the first 3 Planned Exercises with sets × reps, the Suggested Target the session will get (the same function as the started session, light weeks included) and the change since the last done set (`+2,5 kg`, `−2,5 kg`, `+1 rep`, `igual`; none for an Exercise never done), then `+ <n> exercícios · <n> séries no total` and a planned `Cardio <n> min`. Then `Começar <selected day>` (primary) and the link `Treino livre`. With no active plan: `Ainda não tens plano de treino…` and `Treino livre`. Read-only access shows every button disabled.
- `workout-start-in-progress` is `Início`'s card while today has an unfinished session: see [Início](./home.md), `home-in-progress`.

## How to get to it (user POV)

- `Início`, the `Hoje` card, while today has no unfinished session.
- `Treino` → `Registo` on a date with no session, or `Outro treino neste dia`.

## Driving it with session.mjs

Preconditions and helpers are those of [Workouts](./workouts.md). `dayPick(page, 'Upper')`, `dayPicks(page)` and `startDay(page, 'Upper')` from `e2e/_driver.mjs` find a day button, list the days with their `hoje` / `ontem` / `há N dias` / `ainda não` and start a day. Seed done sessions with `putSessions` to set the days since.

- **Past date.** `Dia anterior` three times: the days count from that date and ignore later sessions; `Começar <day>` stores the session on that date; `Outro treino neste dia` opens the picker under `Outro treino`, and any new session closes it again: a start from it, or one from `Início` while it was left open (back in `Registo`, the button shows, not the picker). Changing the date closes it too. A future date (`#treino/<tomorrow>`) shows `Dia futuro` and no picker.
- **Read-only.** With storage blocked every button of the picker is disabled and nothing is written.
- **Proof.** `app.shot('start-picker')` at 390 px with `{ mobile: true }`, light and dark, and at 1280 px; `noHorizontalScroll(page, [])`; every button at least 44 × 44. `e2e/start-picker.mjs` and `e2e/home.mjs` drive it.

## Gotchas

- A session with no done set does not count as training its day, so a day just started still reads `ainda não` until a set is done.
- Each day button's name is `<day> <since>`, so a plain `getByRole('button', { name: 'Upper', exact: true })` no longer finds it: use `dayPick`.
