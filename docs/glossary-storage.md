# Storage terms

The `GLOSSARY.md` terms for how the app keeps, syncs and backs up the data.

## Language

**Store**:
One document the app keeps under its own key, such as the Workout Sessions or the Material, in the same versioned JSON in localStorage, in a Backup and on the server.
The server's database is the copy that counts: it keeps each Store as opaque text with a revision number and never reads its contents.
A browser opening the app names the revision of each copy it holds, and the server sends back only the Stores that changed since.
A change sent again because its answer was lost carries the same document on an old revision, and the server takes it as already written, not as a conflict.
The Store server module is the only code that knows the server's Store URLs and its rules for conflicts and listing.
A browser's localStorage is its working copy, refreshed from the server each time the app opens.
The app writes a Store only after the user changes it, or once as it opens to rewrite a document of an older version at the current one, so a fresh browser holds none and sends none, and its first change is sent like any other ([ADR-0014](adr/0014-a-store-default-is-never-written.md)).
Every stored document carries a version, and the app reads each older version forward instead of refusing it, keeping the old text under `:migrated:` first.
Workout Plans are the exception. A plans document older than version 5, from before one Exercise Run per Exercise per Training Block, is refused and kept under `:unreadable:`, and the app starts with no plan. The document stays in place until the user saves a plan ([ADR-0037](adr/0037-older-workout-plans-are-put-aside-not-converted.md)).
A plans document of version 5 or 6 is read forward, and its Push and Pull days become Upper and Lower. That conversion can add Exercises, so it runs once every Store is read, and the Exercises Store's old text is kept under `:migrated:` too ([ADR-0056](adr/0056-push-and-pull-plans-become-upper-and-lower.md)).
A Workout Plan that does not fit its split refuses the whole document.
A stored document is read whole or not at all: one item the app cannot read, or two items sharing an id, refuses it.
Every refusal names its rule, and the app logs it once per Store as it opens, except for a retired plans document, which is an expected migration. A Backup file the app refuses logs nothing, and neither does an export. Sync bookkeeping or a running Rest the app cannot read logs why the same way.
A Workout Plans or Workout Sessions document that names an Exercise the Exercises Store lacks is refused the same way, as the app opens, and so is a Backup that does ([ADR-0054](adr/0054-a-reference-to-a-missing-exercise-makes-its-store-unreadable.md)).
A name is read trimmed, a blank one as its default name, and an Exercise or Material named like an earlier one, ignoring case, with a suffix such as `Supino (2)`; the stored text is kept under `:repaired:` before a save writes over it ([ADR-0026](adr/0026-the-reducer-owns-a-name-and-a-stored-blank-name-loads.md)).
Every Store gets that check, whatever it repairs: a document the app reads differently from how it is stored, such as an empty `reason` a Workout Sessions document held, keeps its text under `:repaired:` too, while a document it reads as stored keeps none.
When the browser's storage is full, a change can be neither kept nor sent, and the app says so until a later save of that Store succeeds; it says so too when it cannot write its own bookkeeping or the theme chosen in Definições, or put a Store back after applying a Backup failed.
Only the storage itself refusing counts, which the browser signals with a `DOMException`: a save that fails in the app's own code, such as turning a Store into its text or a storage call that throws anything else, shows the crash page instead, and applying a Backup that hits one puts every Store back as it was.
When the browser refuses to read a Store as the app opens, the app treats it like a document it cannot read: it shows that Store empty, never saves it again until the page reloads, and names it in a line with `Recarregar`.
Every refused read of a Store is reported the same way and logged once per Store for the page with `console.error` (`Reading <address> failed`), including the read the app makes before each save: a refused read then names the Store unread, never as storage being full.
A read the sync makes counts the same, whether as it starts or later while it sends a change or asks the server for its copies: the sync neither sends that Store nor takes the server's copy of it in that page, and a change to it stays in this browser until the next start sends it ([ADR-0042](adr/0042-a-refused-read-in-sync-is-unread.md)).
A browser that blocks its storage altogether opens the app read-only, on the server's copy of every Store, with every control that would change it disabled; when the server does not answer either, the app holds no Store and says the server did not answer, without naming any Store as one the browser refused to read ([ADR-0012](adr/0012-a-failed-storage-read-is-a-refusal.md)).
Before the app replaces a Store's text in this browser, it keeps that text aside under `<key>:<reason>:<time>`, once per distinct text.
Only the two newest copies per key and reason stay; older ones are deleted as each new one is kept, and when the storage has no room for a new copy the app first deletes older ones to make room ([ADR-0025](adr/0025-only-the-two-newest-copies-kept-aside.md)).
It does so for an older version it converts, a document it cannot read, a copy the server's copy replaces that is not the text this browser last synced, and every Store a Backup replaces.
The copy is device-local and never a Store.
When the storage has no room for that copy, the old text stays in place and the Store is not saved: the app says the storage is full until a save or a later start finds room, or, for a Backup that replaces everything, refuses the replace.
A change waits to be sent while its text differs from the text last synced, so it still reaches the server when the browser could not record that it was waiting.
Sync bookkeeping or a running Rest the app cannot read is kept aside the same way, under `:unreadable:`, before the app writes its own, and the app never writes over one that a newer version of the app wrote ([ADR-0015](adr/0015-device-bookkeeping-follows-the-version-rule.md)).
A new structured device-local key is versioned JSON; the theme stays a plain `light`, `dark` or `floresta`, and `index.html` gets its key from the app's code at build time.
A stored theme the app doesn't know reads as `light`.
A bookkeeping parser that throws is a bug, not unreadable bookkeeping: the start stops on the crash page and leaves the bookkeeping as it was.
A Store or bookkeeping record saved as empty text counts as never saved, when the app loads it, exports it, syncs it or keeps a copy of it before a replace.
A change made in one browser that reaches the server after another device changed the same Store is a conflict, and so is a server copy the browser's full storage cannot take; the app then offers to reload the server's copy.
A page that opened while the server did not answer compares each Store with the server's copy once the server answers. It never writes that copy under the open page: a Store another device changed shows the same conflict line, and the reload takes the server's copy ([ADR-0063](adr/0063-a-page-that-opened-offline-asks-for-a-reload.md)).
A change the server refuses for any other reason, such as being too large, stays in this browser unsent until the next reload, and the app asks the user to export the data and reload ([ADR-0008](adr/0008-refused-changes-and-the-crash-page.md)).
A server that answers with an error (a 5xx, or a reply the app cannot read) is not taken for an unreachable one: the app says the server answered with an error, logs the status once and asks again every minute, keeping the changes in this browser.
An error in the app's own sync code is not taken for the server being unreachable: the app logs it, stops retrying on its own and asks the user to export the data and reload, while later changes are still sent ([ADR-0016](adr/0016-a-sync-error-is-not-offline.md)).
_Avoid_: Table, collection

**Backup**:
One JSON file holding every store the app keeps, and still the one portable copy of the data: Exercises, Workout Plans, Workout Sessions, Material (the Locais, the user's own Material and their corrections) and Settings, each in the form the app saves it.
Importing either merges it in or replaces everything.
A merge treats a Material of the file named like one of the user's own, ignoring case, as that Material: the file's Locais and corrections list the user's one, and no second Material comes in ([ADR-0047](adr/0047-a-merged-material-of-the-same-name-is-that-material.md)).
Restoring a Backup is one action of the Storage Session. It takes the file's data and merge or replace, and returns the outcome. The `Dados` section of Definições only asks before a replace, shows a refusal or reloads.
The Apple Watch values and workouts of a Backup from an older version of this app are ignored.
A Backup from the meal-planning app is rejected like any other file that is not this app's.
A file whose Workout Plans are older than version 5 is rejected like any other invalid file ([ADR-0037](adr/0037-older-workout-plans-are-put-aside-not-converted.md)).
A file whose Workout Plans are version 5 or 6 is converted as the app converts its own before it is applied.
A merge adds the Exercises, Workout Plans and Workout Sessions the user does not already have, by id (a session brings its end feel and After-effects with it).
Locais and the user's own Material are added by id, and a Material correction only for an Exercise the user has not corrected; the active Local stays, or becomes the file's when the user has none.
A merge keeps the user's Settings and a replace takes the file's. A file from before Settings is valid: a merge leaves them as they are, and a replace reads them as the defaults. The chart database ignores them.
An incoming Exercise named like one the user has, ignoring case, becomes that one, in its sets and its After-effects alike.
A merge refuses a file in which two Exercises would become the same one of the user's, names them and changes nothing.
A merge also refuses a file whose Workout Plans, added to the user's, would not read, such as a plan whose block or day reuses an id the user already has. It says so and changes nothing.
It refuses a file whose Workout Sessions, added to the user's, would break a session rule the same way.
A file that is invalid in any store the app keeps is rejected whole and changes nothing.
Replacing everything first keeps each Store's current text aside under `<key>:replaced:<time>`, and when the storage has no room for those copies it refuses the replace and changes no Store, keeping the copies already made.
Applying a Backup writes every Store or none: when one write fails, every key goes back to its old value, and a key that did not exist is removed.
After the writes the page reloads, so the app starts again from the imported data ([ADR-0019](adr/0019-applying-a-backup-reloads-the-page.md)).
An export leaves out each Store whose saved document the app can no longer read, corrupt JSON included, or that the browser refuses to read, and names it. It also leaves out and names a Workout Plans or Workout Sessions Store that names an Exercise the export leaves out or the Exercises Store lacks, so an exported Backup always imports.
A refused read is also logged, once per export and apart from the page's one line per Store, but the export does not name the Store unread.
Loading and export read a Store the same way. A parser that throws is a bug, not an unreadable document: loading and the export in `Dados` let it reach the crash page, and the crash page's own export, the way out, logs it and says the export failed.
A Store never saved is not left out.
A browser that blocks its storage altogether exports the server's copy it shows read-only, and refuses the export, downloading nothing, when the server did not answer.
A Backup cannot be applied in a page that failed to read a Store.
_Avoid_: Sync, export (as a noun)

**Storage address**:
Every place the app writes in the browser: one of the five Stores (Exercises, Workout Plans, Workout Sessions, Material and Settings), or one of the four device values (the theme, the sync bookkeeping, the synced texts and the running Rest).
The running Rest (`workout-tracking:rest`) keeps the Rest the bar shows, so a reload or iOS closing the home-screen app does not lose it. The app reads it as the page starts and clears it when the Rest goes, on whichever tab is open. It is never synced and never in a Backup ([ADR-0051](adr/0051-a-rest-takes-its-length-from-the-role-at-the-tick.md)).
The server and the browser tests know the app's data only by these names.
_Avoid_: Key, storage key

**Storage Session**:
What one page load knows about its Stores beyond their text: the text each Store was read from and the copies the storage had no room for yet, read together with the warning of which saves failed and which Stores the browser refused to read.
It holds the storage it was made with, so no call to it names a storage.
`main.tsx` makes the warning and hands it to Page Data, which hands it to the sync. Page Data then makes the session on the sync's storage, or on the server's copy when the browser blocks its storage, and opens and saves every Store through it. Only Page Data talks to the session.
A reload starts a new session with none of the old page's state.
_Avoid_: Storage health (for the whole), global storage state

**Page Data**:
The app's live data for one page load: the Exercises, Workout Plans, Workout Sessions, Material and Settings as they stand now, the mode the page opened in (synced, read-only on the server's copy, or holding nothing when the server did not answer) and what that mode allows.
Every change the screens make goes to it. It applies the change, and once the frame is painted asks the Storage Session to save each Store that changed. A Store whose save failed, at that save or as the page opened, is saved again at every later save, the one when the page is hidden or left included. In read-only mode it keeps only a switch of Workout Plan or Local, shown and never saved.
It also reads the running Rest as the page starts, and the bar saves it through Page Data.
It is not the Storage Session, which keeps how the Stores sit in the browser and knows the rules that link Stores (plans and sessions name Exercises, so the Exercises save first and the plans and sessions wait when that write is refused), and it is not a Store.
A reload starts new Page Data.
_Avoid_: App state, store (for the whole)

**Store server**:
What the app talks to for the server's copy of the Stores. It has two calls: list the Stores, naming the revision of each copy this browser holds, and save one Store on the revision it was read at.
Each call ends ok, conflict, refused, broken or offline. Sync and Page Data take one; the app builds the real one, which speaks HTTP, and tests use an in-memory one that applies the server's own rules.
_Avoid_: API client, backend
