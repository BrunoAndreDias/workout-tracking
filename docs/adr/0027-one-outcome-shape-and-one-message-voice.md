# One Outcome shape for user-facing results, and one voice for messages

**Deprecated** on 2026-12-03. The rules are in `CODING_STANDARDS.md` (Results and messages). The record below is kept for its reasons and is not maintained.

A function that could fail returned one of seven shapes: `{ ok, data }` and a copy of it in `backup.ts`, `{ ok, skipped }` in `exportFile.ts`, a `string | null` where `null` meant success, a `T | string` where the string was the error, string sentinels and a symbol. A `string | null` that means success reads like the `T | null` parsers, where `null` means failure, so it is easy to read the wrong way round.

A result the user sees is now an `Outcome<T>` from `src/domain/outcome.ts`: `{ ok: true, value }` or `{ ok: false, error }`, with the error as the Portuguese text to show. `parseBackup`, the Storage Session's `restore`, `downloadBackup`, `postFeedback` and the feedback server's `parseFeedback` return it. A partial export is a failure: the file still downloads, and the error names the Stores left out of it. An internal result that carries no message for the user, such as the server's `PutResult`, keeps its own shape. A result with more than two cases that the code handles itself, such as a store read or a sync answer, stays a union keyed by `kind`. The `NEWER` symbol that the device-record parsers return is left as it is, as a third parse result beside a value and `null`.

A message the user can see is European Portuguese in the informal `tu` form ("Exporta", "Tenta outra vez"). That includes the error bodies of the feedback endpoint, which the feedback panel shows. A text that appears in more than one place is one constant, such as `STORAGE_UNAVAILABLE`. Console logs are English and start with a label that says what failed, followed by the error. Each failure is logged once.

## Considered options

- `{ kind }` unions everywhere. That gives one shape, but a pass-or-fail result becomes longer to write and to read.
- Formal `você`. Almost every message already uses `tu`, so this would mean rewriting nearly all of them.
