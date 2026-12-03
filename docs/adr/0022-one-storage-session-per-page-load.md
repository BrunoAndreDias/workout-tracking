# One Storage Session per page load

What the page knows about its Stores beyond their text lives in one Storage Session object, made by `createStorageSession(storage, warning)` in the storage module (`src/modules/storage/session.ts`): the text each Store was read from ([ADR-0011](0011-a-save-reuses-the-text-it-was-read-from.md)) and the copies the storage had no room for yet. The saves that failed and the Stores the browser refused to read live in the warning, made by `createStorageWarning()`. `SyncLine` and `ReadOnlyLine` read the warning through the session. `main.tsx` makes the warning first and passes it to `startSync`, which reports its own failed saves to it as it starts. It then makes the session on the storage `startSync` returns, or on the server's copy in memory when the browser blocks its storage, and passes it to `<App>`, which loads and saves every Store through it and hands it to the tree through `StorageSessionContext`. Sync's device bookkeeping (`saveItem`, `openDeviceRecord`) takes the warning as an argument.

This state used to sit at module scope in `stores.ts` and `storageHealth.ts`. It lasted for the page, as [ADR-0012](0012-a-failed-storage-read-is-a-refusal.md) wants, but nothing could make a second one: tests reset the module registry to fake a reload, and others asserted the storage health that earlier tests had left. Now a reload is a new session, and each test makes its own.

The session holds the storage it was made with, so no session call takes a storage and nothing looks storage up at call time.

## Considered options

- A reset export for tests. The real interface would carry a test-only property.
- Isolating each test file and resetting in `beforeEach`. It only formalises the workaround.
- The session taking the storage per call, as the store functions did before, with a global current storage that start-up swapped once Sync started. Every caller had to fetch that global. With the warning split out of the session, Sync reports to the warning before the session exists, so the session can hold its storage.
- Props instead of context for the health lines. `SyncLine`, `ReadOnlyLine`, `BackupSection` and `ThemeToggle` sit at different depths, and the theme toggle deep inside `WorkoutView`.

## Consequences

A new piece of page-lifetime state about the Stores goes on the session, not in a module variable. Nothing about Stores is reset within a page: a reload is still the only way to start over ([ADR-0019](0019-applying-a-backup-reloads-the-page.md)).
