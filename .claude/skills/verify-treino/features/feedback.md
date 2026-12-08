# Feedback

`Enviar feedback`, a round icon button with a speech bubble floating 16 px from the bottom-right corner on every Treino tab, opens a side panel with a `Título` and an `O que aconteceu?` field. `Criar issue` files them as a GitHub issue on this repo, on the Mac that runs the server, with `gh issue create` as whoever ran `gh auth login`, labelled `agent:explore`, which starts the software factory's explore run. The panel closes and shows no notice. The button sits above the page and below the side panels. While it shows, the page keeps enough bottom padding that `Dados` scrolls clear of it, and the sync line floats above it. The button shows under `npm run dev` and `npm run serve` (and `serve:phone`), and never under `WORKOUT_TEST=1`, so e2e runs, verify-treino and agent servers never file a real issue.

## Sub-features

- `feedback-hidden` under `WORKOUT_TEST=1`: no `Enviar feedback` button (in its place a hidden `span[data-feedback]`, `checking` until the answer, then `off`), `GET /api/feedback` answers `{"enabled":false}` and `POST /api/feedback` answers 404.
- `feedback-file` posts `{ title, description, page }` to `/api/feedback`. The issue body starts with ``_Sent from the feedback button on `#treino`._`` (the page's hash), then the description, and the issue carries the label `agent:explore`.
- `feedback-invalid` answers 400 with `Dá um título ao feedback.` or `Diz o que aconteceu.`; the panel shows `Não foi possível criar a issue: <error>` (role `alert`) and stays open.
- `feedback-gh-failed` answers 502 when `gh` fails, with `O gh não criou a issue: <gh's stderr>` in the same alert, plus `Cria a etiqueta: \`gh label create agent:explore\`.` when the label is missing or `Corre \`gh auth status\` no Mac.` when gh is not logged in. A failing `git remote get-url origin` answers 500 with `O git não encontrou o origin: <stderr>`.
- `feedback-button` floats at the bottom-right of the viewport on `Registo`, `Plano de treino` and `Material`, with an icon and no text; scrolled to the end, `Dados` ends above it; a sync line sits above it. `e2e/feedback-button.mjs` drives it with `GET /api/feedback` stubbed to `{"enabled":true}` and the POST stubbed in the browser, so nothing reaches the server.
- `feedback-malformed`: a reply that is not JSON, or JSON without an `issueUrl` or an `error` (an empty `issueUrl` counts as none), shows `Não foi possível criar a issue: O servidor respondeu <status> com uma resposta inválida.` in the same alert. `Sem ligação ao servidor.` is only for a request that never reached the server. `e2e/feedback-button.mjs` drives it with a stubbed HTML 502. A failed reply that carries an `error` shows that error even beside an `issueUrl`; only a 2xx with an `issueUrl` closes the panel.
- `feedback-timeout`: a filing the server has not answered after 20 s, or whose 2xx body stops arriving, shows `Não foi possível criar a issue: O servidor não respondeu a tempo. Vê no GitHub se a issue foi criada antes de tentar de novo.` in the same alert, keeps what was typed, and `Criar issue` works again. `e2e/feedback-button.mjs` drives it on desktop with a POST stubbed to never answer. A `GET /api/feedback` that has not answered after 4 s leaves the button hidden.
- `feedback-refused` answers 415 to a POST whose `content-type` is not `application/json`, 403 to one without an `Origin` that matches its `Host`, and 413 to a body over 64 KiB, read to its end so the browser gets the answer: the panel shows `Não foi possível criar a issue: O feedback é demasiado longo.`, not `Sem ligação ao servidor.` The panel's own `fetch` passes all three.

## How to get to it (user POV)

- The round `Enviar feedback` button in the bottom-right corner, on any Treino tab, without scrolling.

## Driving it with session.mjs

Preconditions: `launch.sh` sets `WORKOUT_TEST=1`, so a verify run drives `feedback-hidden` as is (`e2e/feedback.mjs` drives it), and `feedback-button` only with `GET /api/feedback` stubbed in the browser (`e2e/feedback-button.mjs` drives it). It can never file a real issue.

- **Hidden.** After `openApp`, `page.getByRole('button', { name: 'Enviar feedback' }).count()` is 0 once `[data-feedback="off"]` is attached, and `page.request.post(APP_URL + 'api/feedback', { data: { title: 'x', description: 'y' } })` answers 404. Under `WORKOUT_TEST=1` the 404 comes before the content-type and `Origin` checks.
- **Filing.** Not drivable through `launch.sh`. To see the panel, start vite by hand on a free port with a temp `WORKOUT_DB`, no `WORKOUT_TEST`, and a fake `gh` first on `PATH` that prints an issue URL, so nothing reaches GitHub. Click `Enviar feedback`, fill `Título` and `O que aconteceu?`, click `Criar issue`: the dialog closes and nothing else changes.
- **Seeing the button under `launch.sh`.** Stub only the browser's `GET /api/feedback` before the app loads: `page.route('**/api/feedback', (r) => r.request().method() === 'GET' ? r.fulfill({ json: { enabled: true } }) : r.fulfill({ status: 201, json: { issueUrl: 'https://example.test/issues/1' } }))`, then `reloadApp(page)`. The server still answers 404 to any real POST.

## Gotchas

- Never drive the filing against the real `gh`: every click files a real issue on the public repo and starts an explore run.
- The button appears only after `GET /api/feedback` answers, so wait for the network to go idle before counting it.
