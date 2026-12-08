# Device bookkeeping follows the version rule, and a record the app cannot read is kept aside

The sync bookkeeping (`workout-tracking:sync`) and the synced-text record (`workout-tracking:synced-text`) are device-local, but an older build must not save them back without a newer build's keys any more than a Store. So [ADR-0006](0006-a-new-stored-key-bumps-the-version.md) covers them.

- `workout-tracking:synced-text` carries `version`. A record at a higher version than this build knows is never written by this build.
- `workout-tracking:sync` carries `version` too. Builds before it wrote the record with none, so a record with no `version` still reads as version 1. Writing `version: 1` is not a new key under ADR-0006: every build already reads a record at version 1 as its own. The build that adds a key to it gives it `version: 2`, so this build treats a sync record whose `version` is a number above 1 as written by a newer build and never writes it. Any other `version` makes the record one this build cannot read.
- A record that is present but this build cannot read (not JSON, not the expected shape, or an older version) is kept under `<key>:unreadable:<ISO time>` before the start writes its own. When the storage has no room for that copy, the record stays in place, nothing writes it, and the storage-full line shows until a later save of it finds room for the copy.
- A record whose read threw is not written again in that page, as with a Store ([ADR-0012](0012-a-failed-storage-read-is-a-refusal.md)).

Without bookkeeping it can read, the browser syncs as one that never synced. It takes the server's copy of each Store the server has, first keeping its own text under `:unsynced:` when it differs, and uploads a Store the server lacks. A newer build's record is read again at that build's next start, and an entry in it at a rev the bookkeeping no longer holds is ignored.

The user sees no new line. Nothing is lost, and the user cannot do anything about it.

## Considered options

- Mark every local Store pending when the bookkeeping cannot be read. Each send then carries no base rev, so every Store another device changed becomes a conflict the user has to resolve. Taking the server's copy keeps both texts without asking anything.
- Declare the bookkeeping disposable. An older build would then keep overwriting a newer build's record, which is the loss ADR-0006 exists to prevent.
