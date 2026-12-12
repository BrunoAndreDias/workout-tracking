# A merged Material of the same name is that Material

A merge added a Backup's own Material by id only. When the file and this device both had "Elásticos" under different ids, the merge kept both, and the next load renamed the second to "Elásticos (2)" (ADR-0026). The user saw a Material they never made, and the same real item had two ids across Locais and corrections.

No two Materials share a name, ignoring case, so a Material of the file named like one of the user's own is that Material. The merge keeps the user's id and drops the file's, and rewrites the file's Locais (`has`) and corrections (`needs`) to the user's id, without listing it twice. A Material the user already has by id stays as it is, as before.

This rewrites what a merge stores: once applied, the two ids cannot be told apart again. Only the user's own Material is matched: a Backup's parser has already renamed an own Material named like a built-in one, so it never reaches the merge under that name.

## Considered options

- Refuse the merge on a Material name clash, as for Exercises (`docs/glossary-storage.md`, Backup). It writes nothing new, but the user has to rename by hand before importing.
- Keep the rename, done in the merge and named to the user. It keeps two ids for what the owner treats as one item.
