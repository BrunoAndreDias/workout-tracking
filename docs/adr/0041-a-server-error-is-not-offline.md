# A server that answers with an error is not offline

ADR-0016 kept a 5xx and a reply the app cannot read under `offline`, with ADR-0008. So a corrupt row in `stores`, which makes the server answer 500, or a client one deploy apart from the server, whose parser refuses the list, told the user `Sem ligação ao servidor`, logged nothing, and retried every 15 s for ever. A browser that blocks its storage was told the server did not answer.

`requestJson` now has a `broken` outcome: a 5xx, or a 2xx whose body the check rejects. `offline` is only a request that never arrived or ran past its timeout. The sync turns `broken`, and any 4xx or 409 on the list fetch (the browser cannot have sent a `have` the server should refuse, so that is a mismatch, not a refused change), into a sync status `broken`. Its line says `O servidor respondeu com um erro. As alterações ficam neste navegador, e o Treino tenta outra vez a cada minuto.`, and the first answer of a run logs `Sync: the server answered with an error` with its status and body. At start, a browser without storage shows that the server answered with an error, instead of that it did not answer, and still opens read-only with no data, since it has no copy of its own.

`broken` outranks `offline` and ranks below `refused`, `failed` and `conflict`. Unlike them it is not sticky: a server error can be fixed by a deploy or a restart, so the sync asks again every 60 s, slower than the 15 s offline retry so that a server failing on every request is not asked four times a minute, and an `online`, `visibilitychange` or later change sends at once.

## Considered options

- Keep `offline` and log the status of an HTTP answer. The cause shows in the console, but the user is still told the server is unreachable.
- Have the server skip a corrupt row instead of answering 500. That fixes one cause, not a version mismatch, and hides the row from the client.
- Use `failed`. Its line blames the app's own code and has no retry, but a server error is outside the app and may pass.
