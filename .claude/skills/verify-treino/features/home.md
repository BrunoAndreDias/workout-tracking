# Início

`Início` is the home page: a bare URL, `#inicio` and any unknown hash open it, and so does the PWA's `start_url` `/`. Under the greeting `Olá` it shows a `Hoje` card with the start picker, a tile `Esta semana`, and the active plan as a `Plano ativo` button. Below 900 px a bottom bar, a `nav` named `Secções`, switches between `Início` and `Treino`; from 900 px a sidebar replaces it. Its figures come from `homeFigures` in `src/modules/home/`; the page is `src/ui/HomeView.tsx`, the bar `src/ui/BottomNav.tsx` and the sidebar `src/ui/SideNav.tsx` with `src/styles/sidebar.css`.

## Sub-features

- `home-today` the `Hoje` card is the start picker ([workouts](./workouts.md), `workout-start`) while today has no unfinished session: `.block-line` (`Bloco A · semana 5 de 12 · próxima semana leve`, `… · semana leve`, or just `Bloco A · semana 1 de 12`), no visible title (a screen-reader-only heading `Sem treino registado`; a visible `Outro treino` once today has a session and all are finished), a `group` named `Dia de treino` of one button per day of the block (`Upper hoje`, `Lower há 3 dias`, `Full body ainda não`, the selected one `aria-pressed`), the preview, `Começar <day>` and `Treino livre`. One tap on `Começar <day>` starts the session and opens it: below 900 px in the focus view (`#treino/<today>/<session id>`, see [workouts](./workouts.md)), from 900 px `Treino` → `Registo` on today. With no active plan the card shows `Ainda não tens plano de treino…` and `Treino livre`.
- `home-in-progress` while a session today has a pending set, or no done set, the card shows its title (`Upper`), `<done>/<total> séries feitas`, a `progress` bar, `A seguir: <exercise> · <kg> kg × <reps>` and `Continuar o treino`, which opens the session in the focus view below 900 px, and `Registo` on today from 900 px. Once every set is done the picker returns.
- `home-week` `Esta semana` counts the sessions from this week's Monday to today: `0 treinos`, `1 treino`, `2 treinos`.
- `home-plan` `Plano ativo` names the active plan and opens `Treino` → `Plano de treino`. It is gone with no active plan.
- `home-read-only` read-only access shows the same page; nothing on it writes.
- `sections-bar` below 900 px the `Secções` bar has `Início` (house) and `Treino` (dumbbell), the current one in the accent colour with `aria-current="page"`, 60 px tall plus `env(safe-area-inset-bottom)`. Going to `Início` and back keeps Treino's tab and Registo's date. Tapping `Treino` on `Treino` scrolls to the top. The feedback button, the rest bar and the sync lines sit above it. The bar is hidden while a session is open in the focus view.
- `sections-sidebar` from 900 px a sidebar on the left replaces the bottom bar, and Treino's tab row goes. Its `nav`, also named `Secções`, lists `Início` (house), then a `TREINO` heading (a `group` named `Treino`) over `Registo` (clipboard), `Plano de treino` (calendar) and `Material` (dumbbell); each item is named by its full label, and only the current one has `aria-current="page"`. Treino's title is the current tab's name; `Início` keeps `Olá`. Clicking the current item scrolls to the top. `Definições` and the theme toggle sit stacked at its bottom-left. The feedback button, the rest bar and the sync lines sit beside it and centre on the content area.
- `sections-fold` the first button on the logo row, `Recolher a barra lateral` / `Expandir a barra lateral` with `aria-expanded`, folds the 232 px sidebar into an 88 px rail with short labels (`Início`, `Registo`, `Plano`, `Material`) and back, over 0.2 s (none with reduced motion). The logo and the word `Treino` hide, and the `TREINO` heading becomes a short line. The fold button, the four icons, `Definições` and the theme toggle keep their centres. The choice is stored in `localStorage['workout-tracking:sidebar']` (`folded` or `open`), and `index.html` sets `data-sidebar` on `<html>` from it before the app loads, so the first frame is right (the build puts `DEVICE_ADDRESS.sidebar` in for `%SIDEBAR_KEY%`). With no choice, or one it doesn't know, it is open from 1200 px and folded from 900 to 1199 px.
- `sections-routes` `#inicio` for `Início`, `#treino[/YYYY-MM-DD[/<session id>]]` for `Treino`, the session id naming the focus view below 900 px; Treino's tab is not in the hash.

## How to get to it (user POV)

- Opening the app on a bare URL, or the home-screen icon.
- `Início` in the `Secções` bottom bar, or in the sidebar from 900 px, from `Treino`.

## Driving it with session.mjs

Preconditions: `openApp` opens `#treino`; go to `Início` with `app.page.getByRole('navigation', { name: 'Secções' }).getByRole('button', { name: 'Início', exact: true }).click()` and wait for `getByRole('heading', { name: 'Olá' })`.

- **Empty.** On a fresh app, `getByRole('region', { name: 'Hoje' }).getByRole('heading')` reads `Sem treino registado`, `Esta semana` reads `0 treinos`, there is no `Último treino` tile, and there is no `Plano ativo` button.
- **Plan.** Create a plan with `createWorkoutPlan` on `Plano de treino`, go to `Início`: `Hoje` is the picker with `Começar Upper`, and `Plano ativo` names the plan. Clicking it opens `Plano de treino`.
- **Light week.** On a new 3-day plan, `putStore` the plans with `start.since` 4 Mondays ago and sessions with a done set on each of those Mondays, then reload: `Começar Lower` is selected and `.block-line` reads `Semana 5 de 12 · próxima semana leve`. With 5 Mondays, `Semana leve`. `e2e/home.mjs` drives both.
- **Session.** `Começar Upper` opens the session (below 900 px its focus view: `leaveFocus(page)` from `e2e/_driver.mjs` taps `Voltar`, and `Início` is reachable from `Registo`). Back on `Início`: `Continuar o treino`, `1 treino`. `startDay(page, 'Upper')` from `e2e/_driver.mjs` taps a day and its `Começar`. `e2e/start-picker.mjs` drives the past, future and read-only cases.
- **Bar.** From `Treino` on `Material` with a dated hash, go to `Início` and back: `Material` is still current and `Registo` keeps the date. `e2e/navigation.mjs` drives the routes and the bar, `e2e/home.mjs` the figures, and `e2e/mobile.mjs` the pinned tab row and what sits above the bar.
- **Sidebar.** At the default 1280 px, each sidebar item opens its screen with that title. `Recolher a barra lateral` folds it to an 88 px rail with the same icon centres, and a reload keeps it folded. At 899 px the bottom bar and tab row come back. `e2e/desktop-nav.mjs` drives it, and `app.shot('sidebar')` open and folded in light, dark and floresta is the proof.
- **Proof.** `app.shot('home')` at 390 px with `{ mobile: true }`, light and dark, and `noHorizontalScroll(page, [])`.

## Gotchas

- The figures are terms and definitions (`getByRole('term')` / `definition`), not regions.
- Treino stays mounted, hidden, while `Início` shows, so the rest keeps counting and beeping; `getByRole` skips the hidden Treino, but a CSS locator such as `.date-title` still finds it.
- Treino's tab is held in memory only: a reload on `Treino` opens `Registo`.
