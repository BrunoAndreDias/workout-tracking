# A test server is ready when it names its database

`scripts/testServer.mjs` starts vite or `server/serve.ts` as a child process, on a port it picks free and then hands over. It used to call the child ready when its stdout held a banner (`Local:`, `Treino on`), so a changed vite banner made every start wait 30 s and fail. A port that another process took between the pick and the bind failed the start with no retry. And each extra e2e server had its own Vite cache dir, through `E2E_VITE_CACHE_DIR`, because parallel servers raced to write one.

The test reset middleware (ADR-0017) now also answers `GET /api/test-server` with `{ db }`, the `WORKOUT_DB` it resolved. The starter polls that route and calls the child ready only when the reply names the database it gave the child. A reply from any other server on the port, or a banner alone, never counts. When the child exits before it answers and the port it was given is now held by someone else, the starter picks a new port and tries again, at most twice. A port the caller named is never swapped. `stop()` runs once, however often it is called, and ignores only `ESRCH`.

`npm run e2e` runs `vite optimize` once with the test config before it starts its servers, so all of them start on a warm `node_modules/.vite` and share it. `vite optimize` is deprecated in vite 8 but still runs the same optimiser the dev server does. When it goes, the first server can warm the cache instead.

Starting vite in-process with `createServer({ server: { port: 0 } })` would read the bound port directly, but verify-treino's `launch.sh` needs a detached server that outlives its script, so the child process stays and there is one code path.
