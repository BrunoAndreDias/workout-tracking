# Whisper loads on the first dictation

The Whisper model is about 250 MB, so the app creates its worker only when the user first taps a mic: until then dictation costs nothing. The download starts as the recording starts, so it overlaps with the user talking, and the status line shows only the part still loading once they stop. A failed download is forgotten, so the next tap tries again. A note field closed mid-recording stops the recording and releases the microphone.

Progress arrives per file, so the worker keeps each file's latest figures and reports their sum.

`vite.config.ts` lists `@huggingface/transformers` in `optimizeDeps.include`. Only the worker imports it and Vite's dependency scan skips workers, so without the entry Vite finds it on the first mic tap and reloads the page mid-recording.

`e2e/dictation.mjs` fetches each model file once, keeps it on disk and replays it from a local server, because Chromium's DevTools pipe cannot carry the 92 MB encoder inside a fulfilled response. Transformers.js sizes each file with a one-byte Range request, so that server answers ranges.
