# Theme

In `Definições`, the section `Aparência` holds one segmented choice of three themes: `Claro`, `Escuro` and `Floresta` (a forest-green base with an amber accent, a dark colour scheme). A pick applies at once and is remembered in the browser. Without a stored choice, the app follows the system colour scheme. There is no theme button in the top bar, the tabs row or the sidebar: Definições is the one way to change it.

## Sub-features

- `theme-choice` the group `Aparência` (a `radiogroup`) holds the radios `Claro`, `Escuro` and `Floresta`, each at least 44 px tall. Picking one sets `document.documentElement.dataset.theme` to `light`, `dark` or `floresta` with the panel still open. A stored value the app doesn't know reads as `light`: `Claro` is checked. The choice stays free to change in a read-only page.
- `theme-persist` keeps the choice in `localStorage['workout-tracking:theme']` across reloads. `index.html` reads that key before the app loads, so the stored theme is on the first frame; the build puts `DEVICE_ADDRESS.theme` in for its `%THEME_KEY%`.
- `theme-no-toggle` no button named `Mudar para modo …` exists anywhere, below or from 900 px.

## How to get to it (user POV)

- `Definições` (see [settings.md](settings.md)) → the section `Aparência`, after `Descanso entre séries` and `Progressão` and before `Dados`: the radios `Claro`, `Escuro`, `Floresta`.

## Driving it with session.mjs

Preconditions:

- Fresh context. Playwright's default colour scheme is light, so `Claro` is checked.

- **Pick.** `const panel = await openSettings(page)`, then `panel.getByRole('radio', { name: 'Escuro' }).check()`. `page.evaluate(() => document.documentElement.dataset.theme)` is `'dark'` and `Escuro` is checked. `setTheme(page, 'Escuro')` from `e2e/_settings.mjs` does open, pick and close in one call.
- **Persist.** `page.evaluate(() => localStorage.getItem('workout-tracking:theme'))` is `'dark'`. After `reloadApp(page)`, the theme is still `dark`.
- **Floresta.** Pick `Floresta`. The theme is `floresta`, `getComputedStyle(document.documentElement).colorScheme` is `dark`, and it survives a reload.
- **Back.** Pick `Claro`. The theme is `light`.
- **Proof.** Capture `app.shot('dark')` in dark mode and `app.shot('floresta')` in floresta.

- **System scheme.** Remove the key, `page.emulateMedia({ colorScheme: 'dark' })` and `reloadApp(page)`: the theme is `dark`. The scheme is read once at load.

## Gotchas

- `app.stored()` reads only the five data stores (`exercises`, `workoutPlans`, `workoutSessions`, `equipment`, `settings`), not the theme key. Read the key with `page.evaluate`.
- A layout or colour change should be checked in all three themes. Pick through `Aparência` rather than setting `data-theme` by hand.
