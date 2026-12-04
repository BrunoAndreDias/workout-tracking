# Dictation (Ditado)

Every note field has a mic button in the textarea's top-right corner: an Exercise's note in a session (`Nota de <exercise>`, after `Nota`), `Notas do treino`, and the After-effects in `Treinos anteriores` (`Como está o corpo`, and `Nota de <exercise>` after `Nota`). The user taps it, speaks European Portuguese, taps again, and the transcription is appended to the note. Transcription runs on the device with Whisper small (Transformers.js in a Web Worker). Audio never leaves the device; only the model files (about 250 MB, once, then browser-cached) are downloaded, and only when the user first dictates. The button is absent where `MediaRecorder` or `getUserMedia` is missing.

## Sub-features

- `dictation-record` toggles `Ditar nota` and `Parar ditado` (`aria-pressed`). The status line under the field (`.dictate-status`, `role=status`) reads `A ouvir…`.
- `dictation-load` shows after every stop, while the audio decodes: `A descarregar o modelo de voz: <loaded> / <total> MB (só da primeira vez)` when the model reported download progress during that recording (also when the files came from the browser cache), or `A preparar o modelo de voz…` when it reported none (a brief flash when the model is already loaded). The button is disabled meanwhile. It starts loading when recording starts, so the wait overlaps with talking.
- `dictation-transcribe` shows `A transcrever…` with the button disabled, then appends the text: an empty note becomes the text, otherwise one space, or none after a newline. A blank transcription changes nothing.
- `dictation-error` shows `Sem acesso ao microfone.` when permission is refused, `Não foi possível carregar o modelo de voz. Vê a ligação e tenta outra vez.` when the voice model does not load, or `Não foi possível transcrever. Tenta outra vez.` when the recording cannot be decoded or the transcription fails, each logged once to the console with a label, as an `alert` in the error colour; every other status line is a muted `status`. A throw from the field that takes the text is a bug: it reaches the console and shows no message. So is a recorder that cannot start: it logs `Dictation failed`, and the microphone still closes (`e2e/dictation-failed.mjs`). A model that fails to load while the user is still recording shows its message only after the stop, and logs nothing before it.
- `dictation-unmount`: leaving the note (another `Treino` tab) while the microphone is being asked for, recording or transcribing closes the microphone, the recording and drops the work: the text is never appended, the note is unchanged when the user comes back, and nothing is logged. A failure in the dropped work is still logged with its label. The worker and the app each check every message they receive, and log one they do not know.

## How to get to it (user POV)

- `Treino` view, `Registo`, on a started session (`Começar <day>`, a day button or `Treino livre`): `Notas do treino`, and `Nota de <exercise>` after `Nota`.
- `Treino` view, `Treinos anteriores` (on a date one to three days after a session): `Como está o corpo`, and `Nota de <exercise>` after `Nota`.

## Driving it with session.mjs

Preconditions: `openApp({ feature, mic: true })` gives a fake microphone and the `fakeWhisper` worker from `e2e/_driver.mjs`, so it runs offline and fast: `app.say(text)` sets what the next recording transcribes to. The real model needs the clip and its own browser: launch chromium with `FAKE_MIC_ARGS` from `e2e/_driver.mjs` plus `--use-file-for-fake-audio-capture=<abs>/e2e/fixtures/nota.wav%noloop` and the `microphone` permission. `e2e/dictation.mjs` does this and caches the model under `e2e/.cache/whisper` (gitignored), so only the first run downloads it.

- **Dictate (fake model).** `openApp({ feature: 'dictation', mic: true })`, `app.say('supino com dor no ombro')`, click `Treino livre`, fill `Notas do treino` with `Bom treino.`, click the `Ditar nota` beside it: `.dictate-status` reads `A ouvir…` and `Parar ditado` is `aria-pressed="true"`. Click `Parar ditado`: the note is exactly `Bom treino. supino com dor no ombro`, also after `reloadApp(app.page)` from `e2e/_driver.mjs`, in `app.stored().workoutSessions.sessions[0].note.text`.
- **Dictate (real model).** Click `Treino livre`, fill `Notas do treino` with `Bom treino.`, click the `Ditar nota` beside it, wait 11 s with `recordPastTheClipsSpeech(page)` from `e2e/_driver.mjs` (the clip is 8 s of speech plus 5 s of silence), click `Parar ditado`. Within about 10 s the note starts with `Bom treino. ` and holds the clip's words (`supino`). `readStored(page).workoutSessions.sessions[0].note.text` (`readStored` from `e2e/_driver.mjs`) equals the field.
- **Leave mid-dictation.** `e2e/dictation-unmount.mjs`: record for 1 s (a shorter recording fails to decode), switch to `Material` and back; then stop, wait for `A transcrever…`, switch away while the fake transcription is held, and come back to the note unchanged; then hold `getUserMedia`, click `Ditar nota`, switch away, release it, and every microphone track has ended.
- **Mic on the other notes.** An opened Exercise note has one too (`e2e/workout.mjs`).
- **After-effect notes.** No e2e script drives these. Click `Dia anterior`, `Treino livre`, add an Exercise (`Planks`), fill `Repetições da série 1 de Planks` and tick it. The check stays disabled until the set has reps. Then click `Dia seguinte`. `Treinos anteriores` shows `Como está o corpo` with its own `Ditar nota`. `app.say('joelho dorido')`, dictate, and the textarea holds exactly `joelho dorido`, also after a reload. Open `Nota de Planks` there: its textarea has a `Ditar nota` too.
- **Proof.** Screenshots at 390 px and 1280 px, light and dark (switch the theme with the toggle on the `Treino` tab row, not `emulateMedia`).

## Gotchas

- The fake microphone track ends when the file ends, and that stops the recorder by itself. Stop before the file ends, which is why the fixture has 5 s of trailing silence.
- Transformers.js sizes each file with a one-byte `Range` request. A request cache must answer ranges, and a fulfilled response over about 90 MB crashes Chromium's devtools pipe, so serve cached files from a local HTTP server and redirect to it.
- The model runtime (onnxruntime wasm) comes from jsdelivr and the model from huggingface.co. Do not drive this over a network you do not want to hit.
- The status line is `display: none` while empty, so read it with `.dictate-status`, not by role.
- An Exercise or After-effect note's toggle button and its textarea share the name `Nota de <exercise>`. Reach the field with `getByRole('textbox', { name })`, as `e2e/workout.mjs` does.
