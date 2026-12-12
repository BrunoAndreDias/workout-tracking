# Only the storage refusing is caught; an export bug reaches the crash page, except on it

A storage call that throws is the storage refusing only when it throws a `DOMException`: a full storage, a blocked one, a read the browser denies. `refusedByStorage`, an entry point of the storage module, rethrows anything else, and every `catch` in the storage, sync and `main.tsx` code around `getItem`, `setItem`, `removeItem`, reading `localStorage` and the copy kept before a save calls it. So a bug in a sync read is no longer reported as an unread store or a device record left as it is. Each `try` holds only the storage call, so the app's own code, such as the lookup of the copy a save still owes, runs outside it. Before, a save whose copy hit a bug said the storage was full, kept nothing, and said so again on every later save.

Exporting from `Dados` no longer catches the app's own code as it builds the Backup. A throw there is a bug, so it reaches the crash page the way a save's bug does: the handler goes through `useCrashOnThrow`, which rethrows it while rendering. Only the download, a browser call, still says `Não foi possível exportar os dados.`

The crash page's own `Exportar dados` keeps a catch around the whole export. It is the way out when the app has already failed, and nothing sits above it: a throw there would leave a blank page, or nothing at all from a click. So it logs the error and says `Não foi possível exportar os dados.`

## Considered options

- A `readStorage`/`writeStorage` wrapper returning a result, as the only code that touches the storage. It makes the rule impossible to forget, but touches every storage reader and the sync.
- A lint rule against a bare `catch` in the storage and sync modules. It stops new ones but fixes none.
- Keep the friendly message for an export bug in `Dados`. It hides a bug the user can do nothing about, and the crash page offers the same export.
