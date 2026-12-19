# Rest bar and dock

Ticking a set done in `Registo` starts a Rest: a bar fixed at the bottom of the screen, a region named `Descanso`, counts down from the length of the Exercise's Role (by default Principal 3:00, Secundário 2:00, Isolamento 1:30, Abs 1:00; changed in [Definições](settings.md)). It names the Exercise and has `−15`, `+15`, `Saltar` and a thin progress line. At zero it turns to the accent colour, says `Vai!`, beeps three times when Som is on, and hides itself 4 seconds later. The screen is kept awake while the bar is up. The rules live in the Rest Timer module, `src/modules/rest-timer/`: `restTimer.ts` decides when a Rest starts and what the bar shows, and `restSignals.ts` decides when to beep and to hold the wake lock. The bar is `src/ui/RestBar.tsx`. Below 900 px, inside a session's focus view, the same Rest shows in the dock instead (`src/ui/SessionDock.tsx`): the floating bar is not rendered there. From 900 px, and on `Registo`'s card list below it, the bar is as described. `src/ui/useRest.ts` holds the running Rest, saves it and wraps the Registo dispatch, and `src/ui/useRestSignals.ts` is the browser side of the beep and the wake lock.

## Sub-features

- `rest-dock` below 900 px, in the focus view, the dock (`.focus-dock`, a `region` named `Descanso`, class `rest-dock`) shows the label `Descanso`, the countdown in large tabular figures (`.rest-time`, 44 px), `Menos 15 segundos` (`−15`), `Mais 15 segundos` (`+15`), `Saltar` (all 48 px high), and the progress line; it has no `.rest-next` line, because the card above shows the next set under `A seguir · Série <n> de <total>` (`.focus-set-label`). At zero it reads `Vai!` with `rest-ended`, `Saltar` only. `rest-start`, `rest-nudge`, `rest-end`, `rest-reload` and the rest of this list hold for the dock too: only its look and the name line differ (there is no `.rest-name`).
- `dock-next` with no Rest, the dock is the button `Série <n> feita` of the current Exercise's first pending set (no second line; `Cardio feito` for a Cardio). Tapping it ticks that set, starts the Rest, and the dock turns into the countdown. `Saltar`, the end of the Rest, or `Descanso automático` off (no countdown at all) bring the button back. On a current Exercise with no pending set while another has one, it is `Continuar o treino`, which makes the first row of `A seguir` current. With every set done it is `Terminar treino`. See [workouts](./workouts.md), `workout-dock`.

- `rest-start` ticking a set starts a Rest for that set; ticking another set while one runs starts a new one.
- `rest-superset` in a superset a tick inside a round starts no Rest (a running one is kept); the round's last tick starts one as long as the longest Role among the Exercises ticked in the round. See [Superset](./superset.md).
- `rest-cancel` un-ticking the set that started the Rest hides the bar; un-ticking any other set leaves it running.
- `rest-none` no bar after the session's last pending set (Cardio does not count), for Cardio, in a session of an earlier date, or read-only.
- `rest-auto-off` with `Descanso automático` off in [Definições](settings.md), ticking a set starts no Rest: no bar, no beep, no wake lock. Un-ticking the set that started a running Rest still cancels it. Switching it off with a Rest running ends it at once and clears `workout-tracking:rest`, also when the change arrives from another device (after a reload).
- `rest-role` the length comes from the Role the session Exercise kept at its start (its `planned.role`, the Role the card shows), so changing the Planned Exercise's Role or deleting the day mid-session leaves this session's Rest as it was (ADR-0057). A session saved before version 7 (no `planned`) takes the Planned Exercise's Role when its Workout Day still exists and plans the Exercise. Otherwise it takes the starting Role, as does an Exercise added by hand to a later session even once the day plans it (Abs for catalog core, Secundário for a catalog compound, Isolamento otherwise).
- `rest-nudge` `+15` and `−15` move the end of this Rest only; `−15` with 15 s or less left ends it; `Saltar` dismisses it.
- `rest-end` at zero, `Vai!` on the accent colour, then gone after 4 s. The Rest goes at that time on any tab and on `Início`: on `Plano de treino`, `Material` or `Início` the wake lock is let go and the device value cleared then, not on the way back to `Registo`.
- `rest-gone-set` removing the session, or the Exercise the Rest times from it, takes the Rest away, here or on another device. A Rest restored after a reload whose session or Exercise is no longer there does not open.
- `rest-beep` at zero, a triple tone through Web Audio, once, only with Som on and the page in view. A timer that fires more than 1 s late plays nothing, since the page slept through the end, nor does a Rest ended with `Saltar` or cancelled. The audio is made and resumed in the tick tap, and `navigator.audioSession.type` is set to `playback` where it exists, so the silent switch does not mute it.
- `rest-awake` a screen wake lock is held while the bar is up and let go when it goes. When the page comes back into view during a Rest it is asked for again. No wake lock, or a refused one, shows nothing.
- `rest-reload` the running Rest is kept in the device value `workout-tracking:rest` (`{ version: 1, rest }`, `rest: null` once the bar goes), so a reload shows it with the time left. One that ended while the page was gone opens at `Vai!` with no beep, or not at all after its 4 s window. Saltar, a cancel, the end of the 4 s window or the set going clears it. A Rest restored after a reload has had no tick tap to allow audio, so the first tap anywhere while it shows readies it. The value is read in `src/modules/rest-timer/restRecord.ts`, opened by Page Data.
- `rest-a11y` the text holding the Exercise name and the time is `aria-live="polite"`; the digits are `aria-hidden` while counting, so it announces the start and `Vai!`, not every second. The buttons are 44 px.

## How to get to it (user POV)

- `Registo` → a session's set tick `Série <n> de <exercise> feita`. The bar shows only on the `Registo` tab; switching tabs or going to `Início` keeps the Rest running.
- Below 900 px, in the focus view, the dock's button `Série <n> feita` (name matches `/^Série \d+ feita$/`) starts a Rest shown in the dock; the rows of a finished Exercise opened from `Feitos` start and cancel one as the row tick did. Going back to `Registo` shows the floating bar for the same Rest.

## Driving it with session.mjs

Preconditions:

- Install Playwright's clock before the first load: `openApp` leaves the real clock running (`REAL_CLOCK`), so call `app.page.clock.install({ time })` and then `app.page.clock.pauseAt(...)` once the session is set up. Every assertion on the time needs `page.clock.runFor(20)` first, so a frame is drawn.
- A Workout Plan through `createWorkoutPlan(page, { name: 'Força', days: 3 })`, then `Começar Upper` in `Registo`. Flat Barbell Bench Press is Principal on Upper, though its starting Role is Secundário, so 3:00 proves the plan's Role was used. To see the kept Role win, change Bench's Role on Upper in `Plano de treino` after `Começar Upper`: the next tick still rests 3:00.

- **Start.** Fill `Repetições da série 1 de Flat Barbell Bench Press`, click `Série 1 de Flat Barbell Bench Press feita` (below 900 px the dock's `Série 1 feita`). `page.getByRole('region', { name: 'Descanso' }).locator('.rest-time')` reads `3:00`. The bar's `.rest-name` reads `Descanso · Flat Barbell Bench Press` (the `Descanso · ` part is screen-reader only). The dock has the label `.rest-dock-label` instead, and the card above reads `A seguir · Série 2 de 3`.
- **Count.** `page.clock.runFor(15_000)`: `2:45`.
- **Nudge.** Click `Mais 15 segundos`: `3:00`. Click `Menos 15 segundos`: `2:45`.
- **Skip.** Click `Saltar`: `.rest-time` is gone.
- **Cancel.** Tick set 2, then un-tick set 2: the bar goes. Un-ticking set 1 instead leaves it. Below 900 px a set is un-ticked from the rows the card shows once its Exercise is done (opened from `Feitos`), so `e2e/rest-timer.mjs` and `e2e/automatic-rest.mjs` cut Bench and Rows to one set each and toggle them.
- **End.** `page.clock.runFor(180_000)`: `Vai!`, and the region has the class `rest-ended`. `runFor(4_000)`: gone.
- **End on another tab.** Start a Rest, open `Material`, `runFor(184_000)`: `localStorage['workout-tracking:rest']` holds `rest: null` and the stubbed wake lock count is 0.
- **Set gone.** Start a Rest on Bench, then `Remover Flat Barbell Bench Press` (accept the confirm): the bar goes and the device value holds `rest: null`.
- **Earlier date.** `Dia anterior`, start a session and tick a set: no bar.
- **Beep and wake lock.** Headless Chromium has neither for real: `e2e/rest-timer.mjs` stubs `AudioContext`, `navigator.wakeLock` and `navigator.audioSession` in an init script that counts the tones, resumes and held locks, then reads the counts. It releases the locks and fires `visibilitychange` to see the lock asked for again.
- **Reload.** Mid-Rest, `reloadApp(page)`: the bar shows the same time left. A tap on the bar readies the audio. For a Rest that ended while the page was gone, `page.goto('about:blank')`, `page.clock.runFor(182_000)`, then `page.goto(APP_URL)`: `Vai!` and no tone; with `runFor(190_000)` no bar.
- **Descanso automático off.** In `Definições`, switch `Descanso automático` off, close, tick a set: no `.rest-time`, and `workout-tracking:rest` holds `rest: null`. `e2e/automatic-rest.mjs` drives it.
- **Som off.** In `Definições`, the switch `Som` off: the next Rest ends at `Vai!` with no tone.
- **Phone.** `e2e/rest-timer.mjs`, `e2e/automatic-rest.mjs` and `e2e/mobile.mjs` run at 390 px, so the ticks and the Rest are in the focus view: `Definições`, the tabs, `Início` and the date stepper need `leaveFocus(page)` first, and `openSessionCard(page, 'Upper')` brings the session back. `e2e/focus-view.mjs` and `e2e/focus-set.mjs` drive the dock's button, the countdown and the card's `A seguir` heading.
- **Proof.** `app.shot('rest-counting')` and `app.shot('rest-ended')`. `e2e/rest-timer.mjs` drives all of the above.

## Gotchas

- With an installed clock that is paused, nothing redraws until `runFor`; the bar reads the time from `Date.now()` on each animation frame.
- Without the feedback button (`WORKOUT_TEST=1`), the bar leaves an empty gap on its right where that button sits in `npm run show`. The focus view has no feedback button and the dock is edge to edge.
- The init script that stubs the audio and the wake lock runs again on each load, so its counts start at zero after a reload.

## iPhone hand checks

The beep and the wake lock depend on the device, so check them on the iPhone, in the home-screen app:

- With the silent switch on and Som on, tick a set and let the Rest end with the app open: three beeps.
- With Som off in `Definições`, let a Rest end: no beep, the bar still turns green.
- Start a 3:00 Rest and put the phone down with Auto-Lock at 30 s or 1 min: the screen stays on until the bar hides, then locks as usual.
- Lock the phone mid-Rest and unlock it after the end: the bar is green or gone, with no late beep.
- Start a Rest, swipe the home-screen app away and open it again before the end: the bar shows the time left. Tap anywhere, then let it end: three beeps. Without that tap iOS may keep it silent.
