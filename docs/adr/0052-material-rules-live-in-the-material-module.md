# Material rules live in the Material module, and one check decides a refused change, a refused document and a refused merge

The rules for Material and Locais were written in more than one place. The Material change refused a blank name and a Material name already taken. The reader of the stored Material document separately refused repeated ids, a Local or a correction listing unknown Material and a missing active Local. Nothing kept the two in step, so the app could save Material that its own reader refused. The next load then refused the whole Material document, and the user lost their Locais and corrections until someone repaired it. [ADR-0045](0045-plan-rules-live-in-the-workout-plan-module.md) closed the same gap for Workout Plans.

Everything about Material lives in a deep module, `src/modules/equipment/`: the built-in list, the app's guess of what each catalog Exercise needs, the change, the stored document, the Backup merge and the read-only questions the screens ask. The domain keeps no Material code.

The module has one check that decides whether a Material state would read:

- own Material ids are unique and start with `mat:`;
- Local ids are unique;
- own Material and Local names are not blank;
- no two Materials, built in or own, share a name, ignoring case; Locais may;
- every Local and every correction lists only Material that is built in or the user's own, each at most once;
- the active Local exists, or is none.

Reading the Material document parses the shape of each value, repairs blank and repeated names ([ADR-0026](0026-the-reducer-owns-a-name-and-a-stored-blank-name-loads.md)), and then runs the check. A document that fails it is refused, as a failed read is ([ADR-0012](0012-a-failed-storage-read-is-a-refusal.md)). Applying a Material change runs the same check on the result, and a change whose result would not read is refused with its type and the rule it broke, in the shape [ADR-0049](0049-every-kind-of-change-says-why-it-is-refused.md) set. The checks left inside a change are the ones the whole check cannot see: a new id already taken, and a change whose Local or own Material is not there, which ADR-0049 refuses with a rule of its own.

A Backup merge adds the file's Material through the module's merge entry point. It keeps [ADR-0047](0047-a-merged-material-of-the-same-name-is-that-material.md): an own Material of the file named like one of the user's, ignoring case, is that Material, in the file's Locais and corrections too. It then runs the same check on the merged state. When the merged Material would not read, the merge refuses the whole file and writes no Store, and the import panel shows `Não foi possível juntar: o material do ficheiro entra em conflito com o teu. Não foi alterado nada.`, next to the refusals for two Exercises that would become one ([ADR-0013](0013-a-merge-refuses-two-exercises-that-become-one.md)) and for plans that clash (ADR-0045). The merge of two states that each read cannot make one that fails, as far as the code shows, so this guards against a later merge bug saving Material the next load refuses.

Sending a Material change returns this outcome to the screen, through Page Data and the Material context, so the Material screen no longer runs the change itself to guess a refusal on the state it last rendered. The screen turns a refused `uniqueMaterial` into `Esse nome já existe.` and keeps the draft. Page Data logs every other refusal once with `console.error`. It does not log a taken Material name: the user typed it and can fix it, so it is not a bug, and a browser check that fails on any console error still catches a screen that sends a refused change. Plan and session changes still return nothing to the screen.

No stored format changes, so the schema version stays. Every document the reader took before still reads: the check holds the rules the reader already enforced.

## Considered options

- Keep the rules in the change and in the reader, and add a test that they agree. The test finds a disagreement only for the changes and fixtures it tries, and a new rule still has to be written twice.
- Page Data logs every refusal, the taken name included. A browser check that types a taken name would then fail on its console error, or have to expect it, and the log would read as a bug where the user only typed a name already in use.
- Drop the refusals for a Local or own Material that is not there, as the plan change did, since the whole check cannot see them. ADR-0049 chose to log a stale id, and the verify-treino map reads those logs as bugs, so they stay.
