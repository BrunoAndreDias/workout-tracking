# One Storage Session per page load

What the page knows about its Stores beyond their text lives in one Storage Session object, made by `createStorageSession()` in the storage module (`src/modules/storage/session.ts`): the saves that failed and the Stores the browser refused to read (the storage health that `SyncLine` and `ReadOnlyLine` show), the text each Store was read from ([ADR-0011](0011-a-save-reuses-the-text-it-was-read-from.md)), and the copies the storage had no room for yet. `main.tsx` creates one as the page starts and passes it to `startSync`, which reports its own failed saves to it, and to `<App>`, which loads and saves every Store through it and hands it to the tree through `StorageSessionContext`. Code that writes device bookkeeping (`saveItem`, `openDeviceRecord`) and applying a Backup (`writeAll`) take it as an argument.

This state used to sit at module scope in `stores.ts` and `storageHealth.ts`. It lasted for the page, as [ADR-0012](0012-a-failed-storage-read-is-a-refusal.md) wants, but nothing could make a second one: tests reset the module registry to fake a reload, and others asserted the storage health that earlier tests had left. Now a reload is a new session, and each test makes its own.

## Considered options

- A reset export for tests. The real interface would carry a test-only property.
- Isolating each test file and resetting in `beforeEach`. It only formalises the workaround.
- `createStorageSession(storage)`, holding the storage too. The storage the app writes through is the one `startSync` returns, and `startSync` already needs the session to report its failed saves while it starts, so the session takes the storage per call, as the store functions did before.
- Props instead of context for the health lines. `SyncLine`, `ReadOnlyLine`, `BackupSection` and `ThemeToggle` sit at different depths, and the theme toggle deep inside `WorkoutView`.

## Consequences

A new piece of page-lifetime state about the Stores goes on the session, not in a module variable. Nothing about Stores is reset within a page: a reload is still the only way to start over ([ADR-0019](0019-applying-a-backup-reloads-the-page.md)).
