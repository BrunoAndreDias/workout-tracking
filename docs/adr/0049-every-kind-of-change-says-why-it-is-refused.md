# Every kind of change says why it is refused, and a refused rename keeps its draft

A plan change, a session change and a Material or Local change each return the same shape: `accepted` with the new state, `unchanged`, or `refused` with the change and the rule it broke (`changePlans`, `changeSession`, `changeEquipment`). Before, the session and Material reducers returned the same state for a refusal, so a caller could not tell "refused" from "nothing to do", and `resolveExercise` returned `null` both for a blank name and for a new id already taken. It now says which.

Page Data logs each refusal once, with `console.error`, and keeps the state as it was. A refused session change does not reach the crash page: the session is the user's live workout, and a refusal there is one change the app would not take, not state it cannot read.

The UI turns only a rule the user can act on into a message. A Material named like another, built in or own, ignoring case, reads `Esse nome já existe.`; a blank name never reaches the reducer, and a taken id is a bug, so it is only logged. Locais may share a name, so adding or renaming one never shows that message. A rename refused this way keeps what the user typed in the field with the message under it, so the typing is not lost; Escape or leaving the field drops the draft, as ADR-0036 has it.

Test fixtures built from changes (`plansAfter`, the `logged` session fixture, `material`) throw on a refusal, so a fixture that asks for a refused change fails its test instead of quietly staying as it was.

## Considered options

- A pure check `checkEquipmentChange(state, action): Outcome<void>` beside the reducers. A smaller diff, but every other caller of the reducer stays unable to tell a refusal, and sessions are untouched.
- Fix only the renames and the `addGym` message. The two meanings of `null` and the silent session change stay.
- Revert a refused rename and show the message. The user would retype the whole name to fix one letter.

## A change to something not there is refused too

A change whose target is gone (an unknown session, Exercise, set, Cardio, Local or own Material) or whose value is out of range is refused with a rule of its own, logged the same way. Removing something already gone, such as a second tap on `Eliminar treino`, is one of them: the UI never sends it, so the log points at a stale id. `accepted` means something changed, so `Marcar tudo` or `Limpar` on a Local that already reads that way is `unchanged`. `startSession` and `deleteSession` stay in Page Data, which holds the sessions, with a rule each. The logged-set ranges have their own rules, not the plan's, since a logged set takes 0 reps and 0 Cardio minutes where a plan does not.

Considered: counting a removal of something already gone as `unchanged`, quiet by design. A double tap would log nothing, but neither would a screen sending a stale id.
