# Feedback

At the bottom of `Treino`, under `Dados`, `Enviar feedback` opens a side panel with a `Título` and an `O que aconteceu?` field. `Criar issue` files them as a GitHub issue on this repo, on the Mac that runs the server, with `gh issue create` as whoever ran `gh auth login`, labelled `agent:explore`, which starts the software factory's explore run. The panel closes and `Issue criada: <url>` links to the new issue. The section shows under `npm run dev` and `npm run serve` (and `serve:phone`), and never under `WORKOUT_TEST=1`, so e2e runs, verify-treino and agent servers never file a real issue.

## Sub-features

- `feedback-hidden` under `WORKOUT_TEST=1`: no region `Feedback`, `GET /api/feedback` answers `{"enabled":false}` and `POST /api/feedback` answers 404.
- `feedback-file` posts `{ title, description, page }` to `/api/feedback`. The issue body starts with ``_Sent from the feedback button on `#treino`._`` (the page's hash), then the description, and the issue carries the label `agent:explore`.
- `feedback-invalid` answers 400 with `Dá um título ao feedback.` or `Diz o que aconteceu.`; the panel shows `Não foi possível criar a issue: <error>` (role `alert`) and stays open.
- `feedback-gh-failed` answers 502 when `gh` fails, with `O gh não conseguiu criar a issue. Corre \`gh auth status\` no Mac.` in the same alert.

## How to get to it (user POV)

- The `Enviar feedback` button in the region `Feedback`, below `Exportar dados` and `Importar dados`.

## Driving it with session.mjs

Preconditions: `launch.sh` sets `WORKOUT_TEST=1`, so a verify run can only drive `feedback-hidden`. `e2e/feedback.mjs` drives it.

- **Hidden.** After `openApp`, `page.getByRole('region', { name: 'Feedback' }).count()` is 0 once the page is idle, and `page.request.post(APP_URL + 'api/feedback', { data: { title: 'x', description: 'y' } })` answers 404.
- **Filing.** Not drivable through `launch.sh`. To see the panel, start vite by hand on a free port with a temp `WORKOUT_DB`, no `WORKOUT_TEST`, and a fake `gh` first on `PATH` that prints an issue URL, so nothing reaches GitHub. Click `Enviar feedback`, fill `Título` and `O que aconteceu?`, click `Criar issue`: the dialog closes and `Issue criada:` shows the fake URL.

## Gotchas

- Never drive the filing against the real `gh`: every click files a real issue on the public repo and starts an explore run.
- The section appears only after `GET /api/feedback` answers, so wait for the network to go idle before counting it.
