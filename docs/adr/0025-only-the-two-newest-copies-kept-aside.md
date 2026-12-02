# Only the two newest copies kept aside per key and reason stay

Before the app replaces a stored text it keeps it under `<key>:<reason>:<ISO time>` (`unreadable`, `unsynced`, `migrated`, `replaced`), and a copy it cannot keep refuses the save. Nothing used to delete those copies. Each `Substituir tudo` adds a copy of every Store, so a browser that imports often filled its storage. Every later copy then failed, every save was refused, and the app had no way to clear them.

`preserveCopy` now keeps only the two newest copies for each key and reason, and drops the older ones after each copy it writes. The order comes from the time in the key, and the `#n` that tells apart two copies made in the same millisecond. When the storage refuses a new copy, it first drops all but the newest copy of that key and reason, and the other groups down to two, then tries once more. A browser already full of copies from before this rule recovers at its next copy. When there is still no room, the save is refused as before ([ADR-0020](0020-a-save-bug-is-not-storage-full.md)), and the older copies dropped to make room stay dropped. A failure while dropping copies after the new one is written does not refuse the save. Only copies of the app's own Store and bookkeeping keys are dropped, never another key that happens to contain a reason.

The copies are for undoing a mistake by hand soon after it happens. Two per reason cover the last replace and the one before it. An `:unsynced:` copy can be the only record of a change the server's copy replaced, so a third such replace of the same Store loses the oldest one. That is the cost of a bound, accepted in #132.

## Considered options

- Delete copies older than some number of days. A burst of imports can still fill the storage before they age out.
- Delete a copy once the server holds a newer rev of its key. Copies of device bookkeeping never qualify, and a copy taken while offline lives until the next sync.
- Never delete. The storage eventually fills and every save is refused.
