# The app is cross-origin isolated

Every page and file the app serves, from `server/serve.ts` and from the Vite dev and preview servers, carries `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`. The page is then `crossOriginIsolated`, so the Whisper model of Dictation runs its WASM on several threads instead of one.

We chose this because Dictation was the slowest thing the app does. A 13-second clip took about 10 s to transcribe on one thread and takes about 3 s on several, on the same laptop. The app loads nothing from another origin except the model files, which it fetches with CORS, so the isolation blocks nothing it uses.

## Consequences

- Anything the app later loads from another origin, such as an image, a font, a script or an iframe, must be fetched with CORS or come with `Cross-Origin-Resource-Policy`. Otherwise the browser blocks it.
- A window the app opens to another origin cannot reach back to the app through `window.opener`.
- `e2e/dictation.mjs` checks the page is cross-origin isolated, and `server/static.test.ts` checks the headers.
