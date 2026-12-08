# One check knows the real database

Tests and agents never write to the user's database, but each place that had to refuse it wrote its own check: `dbPath` refused only a missing `WORKOUT_DB` under `WORKOUT_TEST=1`, and the test reset and the analytics export each compared `resolve(path)` with the default path, which a symlink to the file or to its folder passes. The feedback feature told an agent to start vite by hand without `WORKOUT_TEST`, so a forgotten `WORKOUT_DB` or `--port` reached the real file or the user's port.

`isRealDatabase(path)` in `server/storeApi.ts` is now the one check. It resolves both paths through `realpath`, the longest part of each path that exists, so a link to the file or to `~/.workout-tracking` is the real database even before the file exists. `dbPath` refuses a `WORKOUT_DB` that is the real database under `WORKOUT_TEST=1`, which covers the test reset, and the analytics export calls it before it writes and, under `WORKOUT_TEST=1`, before it reads. `showApp` already took its source as a required argument; its CLI now passes `dbPath(process.env)` instead of `dbPath({})`, so `npm run show` copies a `WORKOUT_DB` the user set, and refuses to run under `WORKOUT_TEST=1` without one.

Feedback filing runs under `scripts/testServer.mjs --fake-gh` (and `launch.sh <port> --fake-gh`): the server keeps `WORKOUT_TEST=1` and its temp `WORKOUT_DB`, and `WORKOUT_FAKE_GH` names a script it runs in place of `gh`, which prints a fake issue URL and records its arguments. Without it, `WORKOUT_TEST=1` still hides feedback, and outside `WORKOUT_TEST=1` the server ignores `WORKOUT_FAKE_GH` and runs `gh`, so a stray variable never swaps the binary under `npm run dev` or `npm run serve`. Nothing that drives the app needs a server started by hand.

## Considered options

- Fix only `showApp` and the feedback doc, and keep the three comparisons. The symlink gap and the next hand-written copy remain.
- Point `HOME` at a temp folder for every test server, so the default can never be the real file. It also moves where git, npm and the Whisper cache look.
- Put a fake `gh` first on `PATH`. A server started without it would find the real `gh`; naming the script in `WORKOUT_FAKE_GH` makes the server run nothing else.
