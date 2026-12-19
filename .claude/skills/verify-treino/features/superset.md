# Superset

Two or more Exercises of one Workout Session done in rounds: one set of each, in order, then one Rest. It is stored on the session (ADR-0077) and a Workout Day can hold the same supersets (ADR-0078, `plans.md`), which starting the day copies to the session; the session keeps its own copy, so a change in one never changes the other. A superset never holds a Cardio, and an Exercise is in at most one (`docs/glossary-superset.md`). The code is `src/ui/FocusSuperset.tsx`, `JoinSheet.tsx`, `useJoin.ts` and `FocusCurrentCard.tsx`, with the rounds worked out in `src/modules/workout-session/lib/round.ts` and `superset.ts`, and the Rest in `src/modules/rest-timer/lib/after.ts`. `e2e/superset.mjs` drives it, with the flows in `e2e/_superset.mjs` (`joinInTurn`, `openJoinSheet`, `undoJoin`, `leaveSuperset`, `blockRows`, `blockCurrent`, `roundSegments`).

## Sub-features

- `superset-join` below 900 px the current Exercise's card ends with the line `Fazer outro em conjunto` (only while that Exercise has a pending set). It opens the sheet `Fazer em conjunto` (eyebrow `Superset`): shortcut buttons `Principais · n`, `Secundários · n`, `Isolamentos · n`, `Abs · n` and `Tudo o que falta · n` (a Role with no pending Exercise has none), the Exercises with a pending set in groups by Role, a checkbox row each with its pending sets, and the button `Juntar <n> exercício(s)` (`Juntar exercícios`, disabled, with nothing picked). A shortcut ticks its whole group. The picked Exercises join right after the current one.
- `superset-block` the card becomes the block: the heading `Superset · ronda <n> de <total>` (`.focus-set-label`) with a segment for each round (`.focus-segs`), the current Exercise's figures and fields, and a row for each other member (`.block-row`: a check once ticked in this round, else its place in the round, its name and figures). Tapping a row makes it current. The Exercise the user was on stays current, on its next set.
- `superset-notice` after joining, the dark line `<n> exercícios juntos` with `Anular`; `Anular` puts the session back exactly. It goes on the next tick.
- `superset-dock` the dock button reads `Feito` with `segue <X>, sem descanso` under it while an Exercise follows in the round, and `Feito` alone on the round's last one. Outside a superset it stays `Série <n> feita`.
- `superset-rest` no Rest inside a round. The last tick of a round starts one Rest, as long as the longest Role among the Exercises ticked in it (Principal 3:00, Isolamento 1:30). An Exercise with no pending set drops out of the rounds.
- `superset-offset` a joiner at round n is not asked in the rounds before it: joining mid-round keeps the round and adds rounds for the newcomers. Sets already done stay as they are.
- `superset-reload` the block, round and current Exercise are worked out from the stored sets, so a reload in the same tab shows the same ones.
- `superset-queue` a superset that is not the current one shows in `A seguir` as one group, `Superset · <n> exercícios`; tapping it makes its first Exercise current.
- `superset-end` when the last member has no pending set, the end card reads `Superset feito` with a section for each Exercise (named by it) holding its own `RIR`, `Dor` and `+ Nota`; each value is stored on its own Exercise. A member that finishes early gets no card until the whole superset ends.
- `superset-leave` the Exercise sheet's `Tirar do superset` (the first action) takes one member out; with one left the superset goes, and both are single Exercises with their done sets.
- `superset-desktop` from 900 px the session card groups the members under a `Superset` label (`.session-superset`, group `Superset`) in the superset's own order (the block's order), which can differ from session order; ticking the first starts no Rest, the last starts the round's Rest.
- `superset-from-plan` `Começar <day>` on a day with a superset opens a session whose members are that superset (offset 0, the round and Rest as above); `Tirar do superset` in the session leaves the plan's superset in place, so the next session starts with it.
- `superset-storage` `supersets` on the session (`[[{ exerciseId, offset }]]`, left out when none), Workout Sessions version 10. A session from an earlier version reads with no superset, and Backup export and import carry it. The day's own `supersets` are in `plans.md`.

## How to get to it (user POV)

- Below 900 px: `Começar <day>` or a free session, tick a set, then `Fazer outro em conjunto` under the current Exercise's card. From 900 px a superset exists only if the day's plan holds one, one was made on a phone or one was imported; the session card has no way to join or leave there.

## Driving it with session.mjs

- Free session: `Outro treino neste dia` → `Treino livre`, `addExercise` twice, `openLift` each and fill its kg and reps. A free-session Exercise has its starting Role (Isolamento 1:30 for Curls and Press-Downs).
- Plan session (`createWorkoutPlan`, `startDay(page, 'Upper')`): Bench and Rows are Principal, so a round holding one rests 3:00.
- `joinInTurn(page, 'Isolamentos · 2')` joins and returns the button's text. Read the heading with `supersetHeading`, the current Exercise with `blockCurrent`, the rows with `blockRows`.
- Tick the block's current Exercise with the dock (`.dock-next`), after filling its reps. `skipRest(page)` before the next tick when a Rest shows.
- Seed from 900 px with `seedStored` (a session with `supersets`), as `e2e/superset.mjs` does.

## Gotchas

- The Rest region is named `Descanso` below 900 px and from 900 px alike, but from 900 px assert on `.rest-time` (the bar's region is always in the page).
- Only the current member has fields; the other members are rows, so `openLift` or tap the row before typing into one.
- The checkbox of the sheet is a 44 px control with a 28 px box drawn inside; measure the input, not the box.
