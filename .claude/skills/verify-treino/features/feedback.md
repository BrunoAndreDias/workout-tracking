# Feedback

`Enviar feedback`, a round icon button with a speech bubble floating 16 px above the bottom bar at the right (from 900 px, 16 px above the bottom of the window), on `Início` and every Treino tab, opens a side panel with a `Título` and an `O que aconteceu?` field. `Criar issue` files them as a GitHub issue on this repo, on the Mac that runs the server, with `gh issue create` as whoever ran `gh auth login`, labelled `agent:explore`, which starts the software factory's explore run. The panel closes and shows no notice. The button sits above the page and below the side panels. While it shows, the page keeps enough bottom padding that `Dados` scrolls clear of it, and the sync line floats above it. The button shows under `npm run dev` and `npm run serve` (and `serve:phone`), and never under `WORKOUT_TEST=1` unless the server was started with a fake `gh` (`WORKOUT_FAKE_GH`, set by `scripts/testServer.mjs --fake-gh`), so e2e runs, verify-treino and agent servers never file a real issue.

## Sub-features

- `feedback-hidden` under `WORKOUT_TEST=1` without `WORKOUT_FAKE_GH`: no `Enviar feedback` button, `GET /api/feedback` answers `{"enabled":false}` and `POST /api/feedback` answers 404.
- `feedback-file` posts `{ title, description, page }` to `/api/feedback`. The issue body starts with ``_Sent from the feedback button on `#treino`._`` (the page's hash), then the description, and the issue carries the label `agent:explore`.
- `feedback-invalid` answers 400 with `Dá um título ao feedback.` or `Diz o que aconteceu.`; the panel shows `Não foi possível criar a issue: <error>` (role `alert`) and stays open.
- `feedback-gh-failed` answers 502 when `gh` fails, with `O gh não criou a issue: <gh's stderr>` in the same alert, plus `Cria a etiqueta: \`gh label create agent:explore\`.` when the label is missing or `Corre \`gh auth status\` no Mac.` when gh is not logged in. A failing `git remote get-url origin` answers 500 with `O git não encontrou o origin: <stderr>`.
- `feedback-button` floats at the right, above the bottom bar or, from 900 px, the bottom of the window, on `Início`, `Registo`, `Plano de treino` and `Material`, with an icon and no text; scrolled to the end, `Dados` ends above it; a sync line sits above it. `e2e/feedback-button.mjs` drives it with `GET /api/feedback` stubbed to `{"enabled":true}` and the POST stubbed in the browser, so nothing reaches the server.
- `feedback-malformed`: a reply that is not JSON, or JSON without an `issueUrl` or an `error` (an empty `issueUrl` counts as none), shows `Não foi possível criar a issue: O servidor respondeu <status> com uma resposta inválida.` in the same alert. `Sem ligação ao servidor.` is only for a request that never reached the server. `e2e/feedback-button.mjs` drives it with a stubbed HTML 502. A failed reply that carries an `error` shows that error even beside an `issueUrl`; only a 2xx with an `issueUrl` closes the panel.
- `feedback-timeout`: a filing the server has not answered after 20 s, or whose 2xx body stops arriving, shows `Não foi possível criar a issue: O servidor não respondeu a tempo. Vê no GitHub se a issue foi criada antes de tentar de novo.` in the same alert, keeps what was typed, and `Criar issue` works again. `e2e/feedback-button.mjs` drives it on desktop with a POST stubbed to never answer. A `GET /api/feedback` that has not answered after 4 s leaves the button hidden.
- `feedback-refused` answers 415 to a POST whose `content-type` is not `application/json`, 403 to one without an `Origin` that matches its `Host`, and 413 to a body over 64 KiB, read to its end so the browser gets the answer: the panel shows `Não foi possível criar a issue: O feedback é demasiado longo.`, not `Sem ligação ao servidor.` The panel's own `fetch` passes all three.

## How to get to it (user POV)

- The round `Enviar feedback` button at the right above the bottom bar (or the bottom of the window from 900 px), on `Início` or any Treino tab, without scrolling.

## Driving it with session.mjs

Preconditions: `launch.sh` sets `WORKOUT_TEST=1`, so a verify run drives `feedback-hidden` as is (`e2e/feedback.mjs` drives it), `feedback-file` with `--fake-gh`, and `feedback-button` with `GET /api/feedback` stubbed in the browser (`e2e/feedback-button.mjs` drives it). It can never file a real issue.

- **Hidden.** After `openApp`, `page.getByRole('button', { name: 'Enviar feedback' }).count()` is 0 once the page is idle, and `page.request.post(APP_URL + 'api/feedback', { data: { title: 'x', description: 'y' } })` answers 404. Under `WORKOUT_TEST=1` the 404 comes before the content-type and `Origin` checks.
- **Filing.** Start the server with `launch.sh 5190 --fake-gh`. It keeps `WORKOUT_TEST=1` and the temp `WORKOUT_DB`, and sets `WORKOUT_FAKE_GH` to `$RUN_DIR/fake-gh`, a script the server runs in place of `gh`: it prints `https://github.com/example/treino/issues/1` and appends each argument, one per line, to `$RUN_DIR/gh-calls.log`. The button shows, and nothing reaches GitHub. Click `Enviar feedback`, fill `Título` and `O que aconteceu?`, click `Criar issue`: the dialog closes and nothing else changes; `gh-calls.log` holds `issue`, `create`, the title and `agent:explore`. `e2e/feedback-file.mjs` drives it.
- **Seeing the button under `launch.sh`.** Stub only the browser's `GET /api/feedback` before the app loads: `page.route('**/api/feedback', (r) => r.request().method() === 'GET' ? r.fulfill({ json: { enabled: true } }) : r.fulfill({ status: 201, json: { issueUrl: 'https://example.test/issues/1' } }))`, then `reloadApp(page)`. The server still answers 404 to any real POST.

## Gotchas

- Never drive the filing against the real `gh` (a server started by hand without `WORKOUT_FAKE_GH`): every click files a real issue on the public repo and starts an explore run.
- The button appears only after the app has read the answer to `GET /api/feedback`. Before counting it, wait for the app to read it and render again: `e2e/feedback.mjs` wraps the app's `fetch` to learn when `res.json()` resolves, then waits on a later render (a hash change to a day). Network idle does not prove React has rendered.
