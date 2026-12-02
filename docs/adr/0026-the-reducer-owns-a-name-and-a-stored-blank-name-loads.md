# The reducer owns a name's rule, and a stored blank name loads as the default

Exercise and Material names were checked in the reducer and the storage parser: trimmed, never blank. Workout Plan and block names were checked only in the UI, and day names, which only the templates set, not at all. So any other caller of `createPlan`, `renamePlan` or `renameBlock` (an import, a test, a new editor) could store `''` or `'  x  '`, and the parser read it back as written.

The reducer now trims a Workout Plan or block name and refuses a blank one, returning the state unchanged, the same way it treats Exercise and Material names (`trimmedName` in `src/domain/names.ts`). The UI keeps its own blank checks, which disable a button or fill in a default before anything is dispatched. Where the reducer can refuse a name the field cannot see is taken, the field reads the reducer's result: the Material add field keeps a refused name and says it is taken.

The parser trims the plan, block and day names it reads, and reads a blank one as the default name: `Plano de treino <n>`, `Bloco <letter>` and `Dia <n>`, numbered by place and skipping a name another plan, block or day in the same list already has. It does not refuse the document, because no one should lose a Workout Plan over a cosmetic rule. The default reaches storage at the next save of the plans.

## Considered options

- Refuse a document that holds a blank name, as the parser does for an Exercise. That makes a whole Store unreadable for a name the UI never let through on purpose.
- Check names only in the UI. Every path that does not go through a field can still store a blank name.
