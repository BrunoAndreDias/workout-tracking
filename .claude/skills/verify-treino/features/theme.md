# Theme

A button at the end of the `Treino` tab row (`Registo`, `Plano de treino`, `Material`) cycles through three themes: light, dark and `floresta` (a forest-green base with an amber accent, a dark colour scheme). The choice is remembered in the browser. Without a stored choice, the app follows the system colour scheme.

## Sub-features

- `theme-toggle` moves `document.documentElement.dataset.theme` from `light` to `dark` to `floresta` and back to `light`. The button's name says the theme it will switch to: `Mudar para modo escuro` in light, `Mudar para modo floresta` in dark, `Mudar para modo claro` in floresta. A stored value the app doesn't know reads as `light`.
- `theme-persist` keeps the choice in `localStorage['workout-tracking:theme']` across reloads. `index.html` reads that key before the app loads, so the stored theme is on the first frame; the build puts `DEVICE_KEY.theme` in for its `%THEME_KEY%` ([ADR-0028](../../../../docs/adr/0028-device-keys-versioned-json-theme-plain-and-injected.md)).

## How to get to it (user POV)

- The icon button (the icon of the next theme: an SVG moon in light, a leaf in dark, a sun in floresta) at the end of the `Treino` tab row (there is no header). It sits beside the `nav`, not in it: find it with `page.getByRole('button', …)`.

## Driving it with session.mjs

Preconditions:

- Fresh context. Playwright's default colour scheme is light, so the button reads `Mudar para modo escuro`.

- **Toggle.** Click `Mudar para modo escuro`. `page.evaluate(() => document.documentElement.dataset.theme)` is `'dark'`, and a button `Mudar para modo floresta` exists.
- **Persist.** `page.evaluate(() => localStorage.getItem('workout-tracking:theme'))` is `'dark'`. After `reloadApp(page)`, the theme is still `dark`.
- **Floresta.** Click `Mudar para modo floresta`. The theme is `floresta`, `getComputedStyle(document.documentElement).colorScheme` is `dark`, and it survives a reload.
- **Back.** Click `Mudar para modo claro`. The theme is `light`.
- **Proof.** Capture `app.shot('dark')` in dark mode and `app.shot('floresta')` in floresta.

- **System scheme.** Remove the key, `page.emulateMedia({ colorScheme: 'dark' })` and `reloadApp(page)`: the theme is `dark`. The scheme is read once at load.

## Gotchas

- `app.stored()` reads only the four data stores, not the theme key. Read the key with `page.evaluate`.
- A layout or colour change should be checked in all three themes. Toggle through the button rather than setting `data-theme` by hand.
