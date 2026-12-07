# The reducer owns a name's rule, and a stored blank name loads as the default

Exercise and Material names were checked in the reducer and the storage parser: trimmed, never blank. Workout Plan and block names were checked only in the UI, and day names, which only the templates set, not at all. So any other caller of `createPlan`, `renamePlan` or `renameBlock` (an import, a test, a new editor) could store `''` or `'  x  '`, and the parser read it back as written.

The reducer now trims a Workout Plan or block name and refuses a blank one, returning the state unchanged, the same way it treats Exercise and Material names (`trimmedName` in `src/domain/names.ts`). The UI keeps its own blank checks, which disable a button or fill in a default before anything is dispatched. Where the reducer can refuse a name the field cannot see is taken, the field reads the reducer's result: the Material add field keeps a refused name and says it is taken.

The parser trims the plan, block and day names it reads, and reads a blank one as the default name: `Plano de treino <n>`, `Bloco <letter>` and `Dia <n>`, numbered by place and skipping a name another plan, block or day in the same list already has. It does not refuse the document, because no one should lose a Workout Plan over a cosmetic rule. The default reaches storage at the next save of the plans.

The same holds for an Exercise, a Material of the user's own and a Local. The parser trims their names and reads a blank one as `Exercício <n>`, `Material <n>` or `Local <n>`, numbered and skipping names the same way. An Exercise or Material whose name another one already has, ignoring case, is not refused either: the later one reads with the first free suffix, such as `Supino (2)`, and a Material named like a built-in one, such as `barra`, is the later one. The reducer refuses such a clash, so only an older build or a hand-edited document stores one. An Exercise's name is part of what the app matches it by (the catalog, its Material corrections, a merged Backup), so a renamed Exercise can lose its catalog details and its corrections. That is still better than losing every Exercise in the Store. Two Locals may share a name, as the reducer allows.

A document the parser read differently from how it is stored, whatever the order of its keys, keeps its stored text under `:repaired:` before anything is saved over it, so the original names are never lost. No version bump is needed (ADR-0006): the repaired document has no new key, and an older build reads it as it is.

## Considered options

- Refuse a document that holds a blank name, as the parser used to for an Exercise, a Material and a Local. That makes a whole Store unreadable for a name the UI never let through on purpose.
- Trim an Exercise or Material name but keep refusing a blank one, since the name is how the catalog finds it. The Store would still go unreadable over one name.
- Check names only in the UI. Every path that does not go through a field can still store a blank name.
