# An error in the sync code is not offline

The sync layer used to read every exception as `offline`. Its request helper caught a throw from the reply parser along with network errors, and the catch around each send caught everything, including a storage read that threw and a bug in the bookkeeping. The user saw `Sem ligação ao servidor`, nothing was logged, and the send was retried every 15 s while the change never reached the server.

Offline stays what ADR-0008 lists: no answer, an abort or timeout, a 5xx, or a reply that is not JSON or that the reply parser rejects. The request helper now catches only the request and the reading of the body as JSON, so a parser that throws is a bug, not offline. Anything the sync code throws while it sends, or while it pulls the server's copies as the app opens, is logged with `console.error` and gives a new sync status, `failed`. A throw elsewhere in the start, such as while taking the server's copies, still reaches the crash page, and so does a parser that throws on the read-only pull. Its line says `Um erro do Treino parou o envio das alterações para o servidor. Ficam guardadas neste navegador. Exporta os dados e recarrega.` with `Recarregar`.

`failed` behaves like `refused` ([ADR-0008](0008-refused-changes-and-the-crash-page.md)): it outranks `offline`, there is no retry timer, and only a reload leaves it. A later change, `online` or `visibilitychange` still sends every waiting store, because the error may have been a one-off and the user's changes should reach the server when they can. Retrying on a timer would repeat a bug every 15 s and fill the console. `conflict` outranks `failed`, since its `Recarregar` drops the conflicting changes and a plain reload would not. `failed` outranks `refused`, since it is not tied to one store.

[ADR-0041](0041-a-server-error-is-not-offline.md) takes a 5xx and a reply that is not the expected JSON out of offline: they are now `broken`.

[ADR-0042](0042-a-refused-read-in-sync-is-unread.md) takes a storage read the browser refuses out of `failed`: it names the Store in the unread line instead.

## Considered options

- Keep `offline` and log the error. The console would show the bug, but the user would still be told the server is unreachable.
- Let the error reach the crash page. A bug in sending would stop the whole app, though the changes are safe in this browser and the rest of the app works.
