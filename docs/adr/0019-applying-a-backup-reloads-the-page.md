# Applying a Backup reloads the page

After applying a Backup writes every Store, `BackupSection` reloads the page. The app reads every Store once, at start, into the workout and Material reducers, and saves from effects that run whenever a value changes. Without the reload, the reducers would still hold the data from before the import, and the next save would write that stale state over the imported data a moment later.

The reload also resets everything else the page keeps in memory about the Stores, all at once: the Storage Session `main.tsx` creates for the page, with its failed saves, unread Stores ([ADR-0012](0012-a-failed-storage-read-is-a-refusal.md)) and copy bookkeeping ([ADR-0022](0022-one-storage-session-per-page-load.md)), and everything the Sync instance from `startSync` in the sync module (`src/modules/sync/sync.ts`) keeps: its conflicts, refusals, status and timers. A fresh start reads the imported Stores the way it reads any others, so an import needs no path of its own.

An import is rare, and the reload is instant, on the iPhone too.

## Considered options

- A `replaceAll` action on the workout and Material reducers, fed from `loadAll()` after the import writes storage, with sync learning which Stores changed through its storage wrapper. It would keep the page, but it would have to reset each piece of in-memory bookkeeping above by hand, and a piece it missed would be silent data loss.
- Remounting the app: lift loading into a key on `<App>` and bump it after an import. It resets React state but not the Storage Session nor the Sync instance `main.tsx` creates once and passes to `<App>`, and while the app saves on mount a remount would save every Store again.

## Consequences

Any new in-memory state about the Stores is reset by the reload with no extra code. Code that runs after the Storage Session's `restore` in `BackupSection` must not expect the page to stay; `e2e/backup.mjs` checks the imported data after the reload.
