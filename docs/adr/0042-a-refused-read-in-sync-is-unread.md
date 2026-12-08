# A storage read the browser refuses during sync names the Store unread

[ADR-0012](0012-a-failed-storage-read-is-a-refusal.md) treated a read that throws as the sync starts as a refusal, but a read that threw later, while the sync sent a change or asked the server for its copies, reached the sync's failed line: `Um erro do Treino parou o envio…`. That line says Treino has a bug, when the cause is the browser's storage, and it stopped every retry for the rest of the page.

Every read the sync makes of a Store now goes through one helper. When the browser refuses it, the helper names the Store in the unread line, the same one a refused read as the app opens shows, and the sync skips that Store for the rest of the page: it is neither sent nor replaced with the server's copy, and it is left out of the revisions the sync tells the server it holds. The change stays in this browser and still waits to be sent, so the next start sends it once the read works again. The other Stores keep syncing, and the sync status stays as it was. A read that is refused while the app records a change to a Store, to tell whether the text changed, counts the same.

The sync's own bookkeeping records keep their rule: a refused read leaves them as they are for the page, since nothing then writes over them. The refusal is now logged once with `console.error`.

The failed line stays for a throw that is not the storage's, a bug in the sync code ([ADR-0016](0016-a-sync-error-is-not-offline.md)).

## Considered options

- Map a `DOMException` to the unread line where the failed line is chosen. It is one line, but by then the sync no longer knows which Store was refused, so the line could not name it.
- Let the storage read return a refused case instead of throwing, for every reader in storage and sync. It removes the class of bug, but touches every reader in both modules.
- Retry a Store refused during a send later in the page. The read may work again, but ADR-0012's reason holds: the page may already hold a value from the refused read, so only a reload reads it safely.
