# Treino

A private, single-user workout log in European Portuguese, for the gym.

The app opens on `Treino`, which has three tabs.

`Plano de treino` holds your workout plan. The plan is a 3-day split of Upper, Lower and Full body, or a 4-day split of Upper and Lower twice. It starts filled with exercises from a catalog, and you swap and add to them. Each exercise has its sets and a rep range. The plan names the muscle groups each day trains and adds up each muscle group's sets per week in the block, so a group left untrained shows. A set counts in full for the muscle an exercise is for and half for each other group it works, and the front, side and rear of the shoulder count apart. The plan is written as training blocks. Each block has a length, 12 weeks for a new plan, and its light weeks for a deload: none, every few weeks (every 6th for a new plan) or every week. Each set aims at about 80% effort, which is 2 reps in reserve on compound lifts, 0 to 3 on isolation work (the last set may go to failure) and 1 to 3 on core work. A light week adds 2 more and starts each exercise with two thirds of its sets. The app counts the weeks you trained and starts the next day of the rotation from the current block. On the week a new block starts, it says which exercises come in and which go.

`Registo` logs the sets of one date. Each set comes with a suggested weight and reps worked out from the last time, and one tap marks it done. The session names the muscle groups its done sets trained. `Registo` also keeps how the session felt at its end and how it still feels on the following days, for the whole session or one exercise. An injury that shows a day or two late can be followed this way.

`Material` says what each exercise needs and what each place you train has. The exercise picker lists first the exercises you can do at the current place.

## Run

```sh
npm install            # also turns on the git hooks in .githooks/
npm run dev            # http://localhost:5180
```

Port 5180 belongs to your own dev server. Tests and agents never start a server on it.

To look at a branch with your real data and no risk to it, run `npm run show` in its worktree. It copies your database read-only into `e2e/shots/show/<time>/`, starts the app on the copy on a free port and opens it in the browser. Edits there change only the copy.

## Where the data lives

Exercises, workout plans, sessions and material live in a SQLite file on this machine, `~/.workout-tracking/workout.sqlite`. Set `WORKOUT_DB` to use another file. The file sits outside the repo, so `git clean` and worktrees never touch it and it is never committed. `npm run dev`, `vite preview` and `npm run serve` all read and write it through `/api/stores`.

The browser keeps a working copy in localStorage, under `workout-tracking:` keys. When the page opens, the browser takes the server's copy of each store. It then sends any change the server never got, and uploads any store the server does not have yet. After that, the browser sends each change 300 ms after it is made.

If the server does not answer, the app runs from the browser's copy and shows `Sem ligação ao servidor. As alterações ficam neste navegador até voltar.` It sends the changes when the server answers again. It retries every 15 seconds, when the browser comes back online, and when the page is shown or hidden.

If another device changed the same store first, the app shows `Os dados mudaram noutro dispositivo.` and stops sending that store until you press `Recarregar`. `Recarregar` takes the server's copy and keeps this browser's unsent change aside in the browser, unsent. [`sync.md`](.claude/skills/verify-treino/features/sync.md) (`sync-conflict`) says where it is kept.

The first time a browser opens the app against an empty database, it uploads what it has in localStorage. It skips a store it holds only as the app's untouched starting copy. If a browser replaces a store it never sent, it keeps its own copy, unsent, under `workout-tracking:<store>:unsynced:<ISO time>`. The browser keeps the two newest such copies of each store and drops older ones ([ADR-0025](docs/adr/0025-only-the-two-newest-copies-kept-aside.md)).

Each store's first change of a day keeps the version from before it in the `snapshots` table, so you can undo a bad day from the file. This lists the newest snapshots:

```sh
node -e 'const db = new (require("node:sqlite").DatabaseSync)(process.argv[1]); console.log(db.prepare("SELECT day, key, length(doc) FROM snapshots ORDER BY day DESC LIMIT 20").all())' "$WORKOUT_DB"
```

To run the built app on its own Node server:

```sh
npm run serve          # builds, then serves dist/ and /api/stores on http://127.0.0.1:4173
npm run serve:phone    # the same on all interfaces, printing the addresses for the iPhone on the Wi-Fi
PORT=8080 WORKOUT_DB=/path/to/workout.sqlite npm run serve
```

The server listens on this machine only. `HOST=0.0.0.0` opens it to your network, and it has no login, so anyone who can reach it reads and changes everything. Put it behind authentication before you do that.

Tests never open your database. `isRealDatabase` (`server/storeApi.ts`) is the one check for it, and follows symlinks: `dbPath` refuses it under `WORKOUT_TEST=1`, and the analytics export never writes over it. `npm run e2e` and the verify-treino skill start each dev server through `scripts/testServer.mjs`, which gives it a temp `WORKOUT_DB` and `WORKOUT_TEST=1`. Under `WORKOUT_TEST=1` the API has two more routes. `DELETE /api/stores` empties the temp database between flows. `GET /api/test-server` names the database, so the starter knows the server on the port is its own. `npm run dev` and `npm run serve` have neither route.

## On the iPhone

The app installs on the iPhone home screen as a web app, with its own icon and no browser bars. There is no App Store step.

1. Open the app in Safari on the iPhone. The two ways to reach it are below.
2. Tap `Partilhar`, then `Adicionar ao ecrã principal`.

`npm run dev` and `npm run serve` listen on this machine only, so the phone needs one of these:

- **Same Wi-Fi.** `npm run serve:phone` runs `HOST=0.0.0.0 npm run serve`. It builds, serves on port 4173 and prints the addresses to open on the iPhone. Open the `http://<Mac name>.local:4173/` address, which stays the same when the Mac gets a new IP. The printed IPs skip VPN tunnels such as `utun`, which the phone cannot reach. The API has no login, so everyone on that Wi-Fi can read and change everything. Use a network you trust.
- **Tailscale.** Install it on the Mac and the iPhone. `npm run serve:tailscale` runs `tailscale serve --bg 4173`, which prints an HTTPS address on your tailnet. It then runs `npm run serve` under `caffeinate -is` to keep the Mac awake. `caffeinate -s` holds off system sleep only on power, so closing the lid on battery still sleeps the Mac. The server still listens on `127.0.0.1` only. `tailscale serve --https=443 off` stops the forwarding.

`npm run serve` answers only requests addressed to an IP address, a name with no dot, a `.local` name or a `.ts.net` name. It refuses any other host name with a 403, so a web page that points its own domain at `127.0.0.1` cannot read or change the data. Every reply carries the security headers in `server/securityHeaders.ts`. The Content-Security-Policy allows the inline theme script in `index.html` by its hash, and it allows only jsdelivr and Hugging Face as outside sources, for dictation. A new outside download needs its host added there. `npm run dev` sends none of these headers, because Vite injects inline scripts of its own.

The microphone needs HTTPS, so dictation works on the phone only through the Tailscale address. Over plain `http://` on the Wi-Fi, the rest of the app works and the mic button does not.

There is no service worker. The app needs the Mac's server for its data, so it does not launch offline. The manifest and icons are static files in `public/`. `node scripts/build-icons.mjs` redraws the icons from `public/favicon.svg` on the light `--bg` in `src/design-system/plano/tokens.css`. The manifest colours, the light `theme-color` meta in `index.html` and the icons copy that `--bg`, and `npm run lint:docs` fails when one differs from it.

**Untested on a device.** `e2e/pwa.mjs` checks the manifest, the icons and the head tags. Nobody has added the app to an iPhone home screen yet.

## On goku

goku, an always-on laptop at home, runs the app for the iPhone. It listens on `127.0.0.1:4173` as the system service `treino`, and Tailscale serves it at `https://goku.tailf7cd1f.ts.net`. The database is `~/data/treino.sqlite` on goku.

goku deploys itself. Every 5 minutes the user timer `treino-deploy.timer` runs `deploy/goku-deploy.sh`, which fetches `main` and stops if goku already runs that commit. Otherwise it builds the commit in `~/apps/treino.next` and copies the database to `~/backups/treino-predeploy-<time>.sqlite`, keeping the five newest. It then swaps the build in and restarts the app. If the app does not answer after the restart, on the `PORT` the `treino` unit sets or else 4173, it puts the old copy back. A failed build changes nothing. A commit that failed either way is written to `~/apps/treino.failed` and skipped until a new one lands on `main`, so a broken `main` does not restart the app and push out the good snapshots every 5 minutes; delete the file to try it again. The previous copy stays in `~/apps/treino.old`, and `~/apps/treino/REVISION` names the running commit.

`npm run deploy` runs the same script on goku now instead of waiting for the timer, and it installs the timer the first time. It deploys `main` from GitHub, not your working tree. `journalctl --user -u treino-deploy` on goku shows each run.

## Backup

`Exportar dados`, in the `Dados` section of `Definições`, downloads every store as one `treino-<date>.json`. `Importar dados` reads such a file and offers two choices:

- `Juntar aos meus dados` adds what you do not have yet, by id, and keeps what you have. An imported exercise named like one of yours becomes yours.
- `Substituir tudo` replaces everything, after a confirm that lists what you lose.

A file with any damaged store changes nothing. The app ignores the Apple Watch stores in a file from an older version.

## Dictation

Every note has a mic button, on exercises, workouts and after-workout notes. The device transcribes speech with OpenAI's Whisper small model through Transformers.js, in a Web Worker. The first dictation downloads about 250 MB of model files and the wasm runtime from jsdelivr, and the browser caches them. No audio leaves the device. `npm run e2e` caches the model under `e2e/.cache/`, which git ignores, so only the first run downloads it.

## Feedback

Under `npm run dev` and `npm run serve`, a round `Enviar feedback` button floats in the bottom-right corner of every tab. It files a GitHub issue on this repo with no label, so the software factory does not run on it and the issue waits for you to read it. With `WORKOUT_GITHUB_TOKEN` (a fine-grained token with Issues read and write on this repo only) and `WORKOUT_GITHUB_REPO` (`owner/repo`) set, as on goku, it files the issue through the GitHub API; without them it runs `gh issue create`, as whoever ran `gh auth login` on the Mac. The button is hidden under `WORKOUT_TEST=1`, unless the test server was started with `--fake-gh`, which runs a script that prints a fake issue URL in place of `gh`. `npm run dev` and `npm run serve` ignore `WORKOUT_FAKE_GH` and always use the token or `gh`.

## Checks

```sh
npm test                 # vitest
npm run typecheck
npm run lint             # oxlint, with the repo's own rules in lint/
npm run lint:boundaries  # dependency-cruiser: deep-module and layer rules (.dependency-cruiser.cjs)
npm run lint:modules     # every src/modules/<name>/ and server/ file has tests
npm run lint:e2e         # no e2e script or verify-treino session.mjs copies a flow e2e/_driver.mjs exports
npm run lint:docs        # ADR numbers are unique, glossaries keep one sentence per line, icons match --bg, no tracked file is over 5000 tokens
npm run lint:dead-code   # fallow: no unreachable file, unused export or unused dependency
npm run e2e              # every e2e/*.mjs against its own dev servers; screenshots in e2e/shots/
npm run e2e -- workout   # one script
npm run perf:smoke       # one perf run on two weeks of history against dist/; writes nothing
npm run check            # all of the above plus vite build; pre-push runs it unless it passed on the same tree
npm run ship -- -m ".."  # commit, merge origin/main, check once, push and open the PR
```

`npm run e2e` spreads the scripts over up to 6 dev servers, one for every two CPU cores. The servers start together, each with its own temp database, and they share one Vite cache, prebundled before they start. The slowest scripts of the last run go first, so the real dictation check is not left for the end; `e2e/.cache/durations.json` keeps the times, and a script with no time yet goes first. These variables change it:

- `E2E_JOBS` sets the number of servers, a whole number of 1 or more; anything else stops the run.
- `E2E_PORT` runs one server on that port, from 1 to 65535; anything else stops the run.
- `APP_URL` with `WORKOUT_DB` runs every script on that server, once it answers `GET /api/test-server` with that database. A script run by hand needs both too.
- `SHOTS` moves the screenshots.
- `E2E_VERBOSE=1` prints the output of every script. Without it, only a failed script's output shows, so a passing run stays a few lines long for the agents that read it.

`npm install` sets `core.hooksPath` to `.githooks`. The pre-commit hook refuses a staged file over 5000 tokens, a boundary violation, an untested module or dead code. It also refuses a commit on a branch that is missing commits from `origin/main`. The pre-push hook refuses a branch whose open pull request targets anything but `main`, then runs `npm run check`. It skips the check when the tree is clean and `npm run check` already passed on the same commits.

`GLOSSARY.md` holds the domain vocabulary.

## Charts on goku

A Grafana on goku shows the dashboard "Treino — evolução": Estimated 1RM per Exercise, weekly sets and kg by Workout Day, weekly sets per muscle group against the Reference Range, training days, done against planned sets, logged RIR against the RIR Target, and the best set of each Exercise. Grafana reads only a chart database, never Treino's ([ADR-0040](docs/adr/0040-charts-read-a-chart-database-never-treinos.md)):

```sh
node scripts/analytics-export.ts ~/data/treino.sqlite ~/data/treino-analytics.sqlite
```

The export rebuilds the chart database when a store changed, a new week began or the file has no stamp table, and otherwise does nothing. A chart database it cannot read, such as a corrupt file, stops the export with the error instead of a silent rebuild. It never writes to the Treino database, and it refuses the same file as input and output. It also writes what the dashboard would otherwise copy from the app: each set's `role_order`, in the order of `ROLES`, and the `exercise_picks` table behind the dashboard's `exercicio` variable, where the main lifts are `principais` and each Exercise is `exercise:<id>` with its name as the label, so no Exercise stands for the main lifts. The `pains` table has one row per session Exercise with a pain score, so a score logged before any set still reaches the charts. No panel reads it yet. `grafana/` holds the data connection, the dashboard and goku's unit files. Grafana listens on 127.0.0.1:4210, and `tailscale serve` publishes it on the tailnet at port 9445. Anyone on the tailnet views the dashboard without logging in; editing needs the admin login.

To install it on goku, run these from `~/apps/treino`. None of them needs sudo:

```sh
curl -fsSL https://dl.grafana.com/oss/release/grafana-<version>.linux-amd64.tar.gz | tar -xz -C ~/apps
mv ~/apps/grafana-v<version> ~/apps/grafana
mkdir -p ~/data/grafana/plugins
~/apps/grafana/bin/grafana cli --homepath ~/apps/grafana --pluginsDir ~/data/grafana/plugins plugins install frser-sqlite-datasource
cp grafana/goku/grafana.service grafana/goku/treino-analytics.service grafana/goku/treino-analytics.timer ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now treino-analytics.timer grafana
~/apps/grafana/bin/grafana cli --homepath ~/apps/grafana --config grafana/goku/grafana.ini admin reset-admin-password '<password>'
tailscale serve --bg --https=9445 http://127.0.0.1:4210
```

Keep the admin password out of the repo. `journalctl --user -u treino-analytics` shows each export. The chart database needs no backup: delete it and the next run builds it again.

## Software factory

[docs/software-factory.md](docs/software-factory.md) describes the agents that explore, build, review and merge issues.

## Performance

`npm run perf` builds the app and serves it with `server/serve.ts` on a free port and a temp database. It seeds a year of history, about 200 sessions on a 4-day plan. It then times load and the main interactions in headless Chromium at phone size with a 4× CPU slowdown, and keeps the median of 7 runs. It writes `perf/STATUS.md` with the baseline, previous run and current run for each metric, plus `perf/latest.json` and `perf/history.jsonl`. A run with a page error writes none of them and exits 1. Commit those three files with the change they measure.

```sh
npm run perf -- --label "after X"      # record a run
npm run perf -- --no-write --weeks 156 # three years of history, nothing written
npm run perf -- --against ../other     # alternate runs with another worktree and compare; nothing written
npm run perf -- --profile              # per step (first visit, reopen, Começar, 20 kg keystrokes, Plano de treino, back to Registo): script, style and layout time, DOM size, top self-time functions
```

## Licence

MIT, see `LICENSE`.
