# Every URL from outside asks the server which database it holds

`npm run e2e` with `APP_URL`, and an e2e script run by hand, used to take the URL on trust. `scripts/e2e.mjs` refused port 5180 and nothing else, and `e2e/_driver.mjs` `appUrl()` checked only that `APP_URL` was set. The one net was indirect: a script's first write was a reset, which a server without `WORKOUT_TEST=1` refuses. A helper that writes before it resets, such as `putStore`, would have written to whatever `APP_URL` named, the user's `npm run serve` on 4173 included.

`scripts/testServerIdentity.mjs` holds the check ADR-0035 gave the starter. `assertTestServer(url, db)` refuses port 5180 without a request, then asks `GET /api/test-server` and passes only when the reply names the same file as `db`, by `sameFile`, so a path spelt through a link still matches. `scripts/e2e.mjs` calls it before any script runs, and `appUrl()` calls it once per script, so both need `WORKOUT_DB` beside `APP_URL`. `appUrl()` returns a promise and every script awaits it on its first line, so a script cannot reach the server before the check. Checking at the import of `_driver.mjs` was the other way, but `perf.mjs` and verify-treino's `session.mjs` import it with servers of their own.

`npm run show` starts its server through `scripts/testServer.mjs`, so it answers the route, and verify-treino's `e2e.sh` keeps working against it. Because a server that passes runs under `WORKOUT_TEST=1`, `scripts/e2e.mjs` still hands its scripts `WORKOUT_TEST=1`.

Making every write helper reset first would have left a forgotten helper open. Refusing `APP_URL` outright would have lost running e2e against a `launch.sh` or `show` instance.
