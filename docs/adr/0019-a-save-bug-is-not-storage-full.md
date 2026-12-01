# A bug while saving a Store is not storage full

`saveStore` used to wrap its whole body in one `try`: the storage reads, the copy kept before a replace, the serialiser and the write. Its catch reported any throw as a failed save, so a serialiser bug showed `Não foi possível guardar neste navegador: o armazenamento está cheio.`, nothing was logged, and every later save of that Store failed the same way.

Only the calls that can fail for reasons outside the app now sit inside a `try`: the reads of the stored text with the copy kept before a replace, and the `setItem` of the new text. Turning the value into text runs outside them, so a throw there reaches the root error boundary and its crash page, which can export ([ADR-0008](0008-refused-changes-and-the-crash-page.md)). Applying a Backup saves from a click, where the boundary does not see a throw, so it puts every Store back as it was before rethrowing: a bug there changes nothing and reaches the console only. `preserveCopy` calls only storage, so any failure there is still storage full. This follows [ADR-0016](0016-a-sync-error-is-not-offline.md), which did the same for sync.

## Considered options

- Keep the one `try` and classify the error, rethrowing anything that is not a `DOMException`. Every new call inside the `try` would have to be checked against the list.
- Keep the one `try` and log the error. The console would show the bug, but the user would still be told the storage is full.
