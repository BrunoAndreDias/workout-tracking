# A merge refuses two Exercises of a Backup that would become one

**Deprecated** on 2026-12-03. The rule is in `docs/glossary-storage.md` (Backup), and only a file edited by hand reaches it. The record below is kept for its reasons and is not maintained.

A merge maps each Exercise of the file to one the user has, by id or else by name, ignoring case. A file can hold two Exercises that land on the same one of the user's: one by id, the other by name. A row of the file that names one of the user's Exercise ids, which the file's Exercises leave out, counts as that Exercise of the file. A Workout Day or Workout Session listing both would then list that Exercise twice, which no stored document allows. The merge used to keep the first row and drop the second with its sets, and said nothing.

Now the merge refuses the whole file. It names both Exercises and the one of the user's they would become, and ends `Não foi alterado nada.`, as the other refusals of a Backup do. The message shows inside the import panel, so `Substituir tudo` stays one tap away. Since Exercises cannot be renamed and their names are unique, only a file edited by hand or made outside this app reaches this today.

## Considered options

- Merging the two rows' sets into one row, in order. It keeps every set, but it writes a session the user never logged, and that cannot be undone once the import is applied.
- Mapping by id only. It contradicts the rule that a name the user already has, ignoring case, is that Exercise.
