# A reload after a raw write

This page is the one place that says what a reload does to a store written with a raw `localStorage.setItem` from the page, around the app. [sync.md](sync.md) names the sub-features it cites.

A raw `localStorage.setItem` from the page is sent on the next load, not when made, as text other than what the browser last synced at that rev. An unchanged server takes it, even `{ version: 99 }`. If another device changed the store, the send conflicts and `Recarregar` keeps it under `:unsynced:` (`sync-conflict`). With no synced text at that rev (no `workout-tracking:synced-text` entry at it) the load does not name the store in `have=`, so the server sends its full text: the load does not send the raw write, keeps it under `:unsynced:` and takes the server's (`src/modules/sync/tests/syncedText.test.ts`).
