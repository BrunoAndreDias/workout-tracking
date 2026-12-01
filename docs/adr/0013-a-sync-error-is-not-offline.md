# An error in the sync code is not offline

The sync layer used to read every exception as `offline`. Its request helper caught a throw from the reply parser along with network errors, and the catch around each send caught everything, including a storage read that threw and a bug in the bookkeeping. The user saw `Sem ligação ao servidor`, nothing was logged, and the send was retried every 15 s while the change never reached the server.

Now only a failure to reach the server or to read its answer counts as offline: a `fetch` that rejects, an abort or timeout, and a body that is not JSON. Anything else the sync code throws, as the app opens or while it sends, is logged with `console.error` and gives a new sync status, `failed`. Its line says `Um erro do Treino parou o envio das alterações para o servidor. Ficam guardadas neste navegador. Exporta os dados e recarrega.` with `Recarregar`.

`failed` behaves like `refused` ([ADR-0008](0008-refused-changes-and-the-crash-page.md)): it outranks `offline`, there is no retry timer, and only a reload leaves it. A later change, `online` or `visibilitychange` still sends every waiting store, because the error may have been a one-off and the user's changes should reach the server when they can. Retrying on a timer would repeat a bug every 15 s and fill the console. `conflict` outranks `failed`, since its `Recarregar` drops the conflicting changes and a plain reload would not. `failed` outranks `refused`, since it is not tied to one store.

## Considered options

- Keep `offline` and log the error. The console would show the bug, but the user would still be told the server is unreachable.
- Let the error reach the crash page. A bug in sending would stop the whole app, though the changes are safe in this browser and the rest of the app works.
