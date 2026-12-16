# Início

`Início` is the home page: a bare URL, `#inicio` and any unknown hash open it, and so does the PWA's `start_url` `/`. Under the greeting `Olá` it shows a `Hoje` card with `Abrir o registo`, a tile `Esta semana` and a tile `Último treino`, and the active plan as a `Plano ativo` button. A bottom bar, a `nav` named `Secções`, switches between `Início` and `Treino` on every screen width. Its figures come from `homeFigures` in `src/modules/home/`; the page is `src/ui/HomeView.tsx` and the bar `src/ui/BottomNav.tsx`.

## Sub-features

- `home-today` the `Hoje` region's heading reads `Treino registado` when today has a session, else `Próximo: <day>` with the active plan's next Workout Day, else `Sem treino registado`. `Abrir o registo` opens `Treino` → `Registo` on today.
- `home-week` `Esta semana` counts the sessions from this week's Monday to today: `0 treinos`, `1 treino`, `2 treinos`.
- `home-last` `Último treino` is the latest session up to today, by its session title (`Upper`, `Treino livre`, `Dia de treino eliminado`) and date (`15 mar`), or `—`.
- `home-plan` `Plano ativo` names the active plan and opens `Treino` → `Plano de treino`. It is gone with no active plan.
- `home-read-only` read-only access shows the same page; nothing on it writes.
- `sections-bar` the `Secções` bar has `Início` (house) and `Treino` (dumbbell), the current one in the accent colour with `aria-current="page"`, 60 px tall plus `env(safe-area-inset-bottom)`. Going to `Início` and back keeps Treino's tab and Registo's date. Tapping `Treino` on `Treino` scrolls to the top. The feedback button, the rest bar and the sync lines sit above it.
- `sections-routes` `#inicio` for `Início`, `#treino[/YYYY-MM-DD]` for `Treino`; Treino's tab is not in the hash.

## How to get to it (user POV)

- Opening the app on a bare URL, or the home-screen icon.
- `Início` in the `Secções` bottom bar, from `Treino`.

## Driving it with session.mjs

Preconditions: `openApp` opens `#treino`; go to `Início` with `app.page.getByRole('navigation', { name: 'Secções' }).getByRole('button', { name: 'Início', exact: true }).click()` and wait for `getByRole('heading', { name: 'Olá' })`.

- **Empty.** On a fresh app, `getByRole('region', { name: 'Hoje' }).getByRole('heading')` reads `Sem treino registado`, `Esta semana` reads `0 treinos`, `Último treino` reads `—`, and there is no `Plano ativo` button.
- **Plan.** Create a plan with `createWorkoutPlan` on `Plano de treino`, go to `Início`: `Hoje` reads `Próximo: Upper`, and `Plano ativo` names the plan. Clicking it opens `Plano de treino`.
- **Session.** `Abrir o registo`, `Começar Upper`, back to `Início`: `Treino registado`, `1 treino`, and `Último treino` reads `Upper` and today's date.
- **Bar.** From `Treino` on `Material` with a dated hash, go to `Início` and back: `Material` is still current and `Registo` keeps the date. `e2e/navigation.mjs` drives the routes and the bar, `e2e/home.mjs` the figures, and `e2e/mobile.mjs` the pinned tab row and what sits above the bar.
- **Proof.** `app.shot('home')` at 390 px with `{ mobile: true }`, light and dark, and `noHorizontalScroll(page, [])`.

## Gotchas

- The figures are terms and definitions (`getByRole('term')` / `definition`), not regions.
- Treino stays mounted, hidden, while `Início` shows, so the rest keeps counting and beeping; `getByRole` skips the hidden Treino, but a CSS locator such as `.date-title` still finds it.
- Treino's tab is held in memory only: a reload on `Treino` opens `Registo`.
