# The test server owns the reset, and each server reads the feedback switch at its start

e2e and verify-treino empty the database between flows, many times in one script. That reset used to live on the real store API: `Stores.reset()` and a `DELETE /api/stores` route that `vite.config.ts` turned on under `WORKOUT_TEST=1`. `dbPath` takes `WORKOUT_DB` before it looks at `WORKOUT_TEST`, so a dev server started with `WORKOUT_TEST=1` on the real file emptied every store and every daily snapshot on one request.

The reset now lives only on servers started with `WORKOUT_TEST=1`, which `scripts/testServer.mjs` sets in both its modes. It is one middleware from `server/testReset.ts` that answers `DELETE /api/stores` by emptying `stores` and `snapshots` in its `WORKOUT_DB`. Vite and `server/serve.ts` mount the same `apiHandler` (`server/api.ts`), which adds the reset only under `WORKOUT_TEST=1`, so a flow that resets or seeds works against either mode. `scripts/testVite.config.ts` is `vite.config.ts` that refuses to load outside a test server. Each resolves the path once at its start, with `resetDbPath`, and refuses to load without `WORKOUT_TEST=1`, without a `WORKOUT_DB`, or when `WORKOUT_DB` is the default database in the home directory. `testServer.mjs` gives it a temp directory, or the `--dir` it is passed, such as verify-treino's run directory under `e2e/shots/verify/`. `npm run dev` and `npm run serve` answer the same request 405.

A temp database per flow was the other way. It does not fit: one e2e script empties the server several times, and a vite start per reset would slow `npm run check` by seconds each.

The feedback switch is read once, where each server starts (`vite.config.ts`, `server/serve.ts`), with `feedbackDeps(process.env)`, and `apiHandler` takes those deps, its `enabled` among them, as a required parameter. It stays off under `WORKOUT_TEST=1` and on otherwise, because the owner files feedback from `npm run dev` as well as `npm run serve`.

## Consequences

The reset hard-codes the two table names of `server/storeApi.ts`. A new table needs a line in `server/testReset.ts`. `server/testReset.test.ts` fails until it has one, because it checks that every table in the database is empty after a reset. The reset and `openStores` share `BUSY_TIMEOUT_PRAGMA` from `server/storeApi.ts`, so both wait the same for a lock. A server started by hand with `vite`, or `npm run serve` without `WORKOUT_TEST=1`, has no reset, so `resetServer` in `e2e/_driver.mjs` stops with a FlowError that says how to start one.
