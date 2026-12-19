# Focus view terms

The `GLOSSARY.md` terms for a Workout Session below 900 px, where it opens in a view of its own and shows one set at a time.

## Language

**Focus view**:
Below 900 px a Workout Session opens in the focus view: a slim top bar (Voltar, the title, the sets done of the total, `Mais`), the session, and a dock at the bottom holding the button of the current set, the Rest, or `Terminar treino` once every set is done.
The view shows one set at a time.
The **Current Exercise** is in a card with its name, its target lines (`Última vez …`, the difference badge, the reason) and the kg and reps of its first pending set in large figures, with `−` and `+` under each: kg moves by the Passo de carga of the Faixa the load is in, reps by 1, and typing a figure works as before.
The Exercises with a pending set follow under `A seguir`, in session order, each with its Role and its sets (`3 séries`, or `1/3 · a meio`), and the Exercises with none under `Feitos`, each with its sets.
A tap on a row of `A seguir` makes that Exercise current, and the one left keeps its done sets and goes back to the list.
One `⋯` beside the current Exercise's name opens its **Exercise sheet**, a bottom sheet.
It holds the Exercise's Role and target line, `RIR` and `Dor` as rows of buttons (a tap picks, a tap on the picked one clears), its `Nota` with the mic, and its sets with kg, reps and done.
A done set can be un-ticked there: it is then pending and offered again.
`Adicionar série`, `Remover última série` and `Remover <Exercise>` ask first where they ask today.
A tap on an Exercise under `Feitos` opens the same sheet instead of making it current.
Ticking an Exercise's last pending set shows the **end card** above the current Exercise while the Rest runs.
It holds the finished Exercise's name with a check and `3 séries · como foi?`, a close button, and `RIR` and `Dor` as the sheet's rows of buttons (the same Exercise RIR and pain, so a value picked in the sheet shows there).
`+ Nota` opens the sheet on its note and reads `Nota ✓` once the Exercise has one.
The card never blocks: it goes away on its close button, at the next tick on another Exercise, or for good once its Exercise has a pending set again (`Adicionar série` or an un-tick).
Nothing is stored for an unanswered one, and only a tick that completes the Exercise brings it back, with the picked values.
Finishing the session's last Exercise shows it too, with `Terminar treino` in the dock.
**Superset** in the focus view ([ADR-0077](adr/0077-a-superset-is-stored-on-the-session.md)): `Fazer outro em conjunto`, one line at the foot of the current Exercise's card while it has a pending set, opens the sheet **Fazer em conjunto**.
It lists the Exercises with a pending set that are not in the current block, grouped by Role (`Principal`, `Secundário`, `Isolamento`, `Abs`, `Outros` for one with no Role), each with a checkbox, its pending sets and next kg × reps.
Shortcuts at the top tick a whole group in one tap, one for each Role present (`Isolamentos · 3`) and `Tudo o que falta · 5`, and a second tap clears it. `Juntar 3 exercícios` is off with nothing picked.
Joining adds the picked Exercises after the current one, in session order, and stays on the set the user was on. `3 exercícios juntos` with `Anular` shows until the next tick and puts the session back exactly.
A superset shows as one card headed `Superset · ronda 2 de 3`, with a segment for each round. The current Exercise is open with its figures; every other Exercise of the round is one row, a check when ticked in this round, else its place in the round, and its next kg × reps. A tap on a row makes it current, for when the order changes on the day. An Exercise with no pending set that was not ticked in the round drops out of the card and shows under `Feitos`.
In the dock a tick in a superset reads `Feito`, with `segue <Exercise>, sem descanso` under it while the round has another Exercise to go, and `Feito` alone at the round's last Exercise, where the Rest follows. The dock moves to the next Exercise still to tick in the round, going round from the one ticked, and to the first of the next round after the last.
A superset that is not the current block is one row under `A seguir`, `Superset · 2 exercícios`, picked with one tap: the first Exercise still to tick in it becomes current.
The Exercise sheet has `Tirar do superset` for an Exercise in one, and a superset left with one Exercise is no longer one.
At the superset's end, when its last pending set is ticked, the end card reads `Superset feito` and holds the `RIR`, `Dor` and `+ Nota` rows once for each Exercise, under its name. An Exercise that finishes while another still has a pending set asks nothing until then.
The dock ticks the current set and moves the card on: to the same Exercise while it has a pending set, else to the first row of `A seguir`.
A Cardio is a row too: as the current one it shows its minutes with `−` and `+` (5 min), and the dock says `Cardio feito`.
Which Exercise is current is kept in the page, not stored: a reload in the same tab keeps it, and a new tab starts at the first Exercise with a pending set.
Registo shows one summary card for each session instead, and the view has its own hash, `#treino/<date>/<session id>`.
The finish screen shows the sets done, the Exercises and how many went up, with the rating, the After-effects and the note.
Nothing is stored for finishing: it is a screen, not a state.
An Exercise **went up** when its best done set beats the best done set of the last earlier session that holds it: more kg, or more reps at the same kg. One with no earlier session did not go up.
_Avoid_: Wizard, player
