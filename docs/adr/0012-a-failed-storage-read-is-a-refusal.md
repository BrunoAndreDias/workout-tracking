# A failed storage read is a refusal, and a browser without storage is read-only

A Store whose read throws loads as empty, like a document the app cannot read, but the app cannot keep a copy of text it could not read. So nothing saves that Store again until the page reloads, even when a later read in the same page works: the app's state may still hold the empty value from the failed read, and React's StrictMode runs the first load twice. The app names the Store in a line with `Recarregar`, an export lists it as left out, and applying a Backup in that page changes nothing.

The same rule holds for the reads the sync makes as it starts, before the app loads, and for the read of every Store's current text that applying a Backup makes before it writes. A Store whose read throws there is named in the same line, and nothing saves it until the page reloads. The sync skips it for the rest of the page: it does not send it, and it does not replace it with the server's copy, because it cannot tell whether the local text holds changes that were never sent. A read that throws later, while the sync sends a change or asks the server for its copies, shows the sync's failed line instead ([ADR-0016](0016-a-sync-error-is-not-offline.md)). The app has read that Store by then, and the change stays in this browser.

A browser that blocks localStorage altogether, such as Safari with storage blocked, opens Treino read-only. The app reads the server's Stores once into memory, shows them, and ignores every change; it never sends anything to the server and offers no import. `Exportar dados` exports that copy. When the server does not answer, that read failed too, so every Store is a failed read: the app says the server did not answer instead of showing an empty Treino as the server's, and an export leaves every Store out instead of saving defaults that look like a complete Backup.

## Considered options

- A crash page when there is no storage. It is smaller, but it shows the user nothing, and it does not cover a read that throws once in a browser that has storage.
- Reporting only, with no write block. A read that throws once would still let the next save write the empty Store over the user's data and send it to the server: the save every Store had as the app started, before [ADR-0014](0014-a-store-default-is-never-written.md), and any change to it today.
- A banner on an app that works in memory. Every change would look saved until the next reload.
