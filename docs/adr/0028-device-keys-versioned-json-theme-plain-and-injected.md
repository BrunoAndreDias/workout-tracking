# Device keys: versioned JSON for records, the theme a plain string injected into index.html

The app keeps three device-local keys in `DEVICE_KEY` (`src/domain/storeKeys.ts`), in three formats. The synced texts are JSON with a `version` field, the sync bookkeeping is JSON without one ([ADR-0015](0015-device-bookkeeping-follows-the-version-rule.md) applies the version rule to it all the same), and the theme is a plain `light`, `dark` or `floresta`. `index.html` read the theme before the app loads, to paint the right colours on the first frame, with the key typed by hand, so the key lived in two places and only a unit test matching the literal kept them together.

A new structured device key is JSON with a `version` field, so its record can change later without guessing which shape a browser holds. The theme stays a plain string: one word needs no version, and the inline script in `index.html` reads it with no parsing.

`index.html` names the theme key as `%THEME_KEY%`, and a Vite plugin (`server/themeKeyHtml.ts`) puts in `DEVICE_KEY.theme` in dev and in the build. The plugin fails the build when the placeholder is missing, its test fails when `index.html` types the key by hand, and `e2e/theme.mjs` checks the stored theme is on the page before the app script runs.

## Considered options

- A check that `index.html` holds the same literal as `DEVICE_KEY.theme`. It catches a rename, but the key still lives in two places.
- Leave it. A rename breaks dark mode on load and nothing fails.
