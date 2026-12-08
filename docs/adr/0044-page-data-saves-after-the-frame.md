# Page Data saves after the frame is painted

Page Data saved every changed Store to localStorage inside the tap or keystroke that changed it, before React drew the change. With a year of history the sessions Store is about 550 KB, and the browser rewrites all of it on each save. `npm run perf` showed `localStorage.setItem` as the largest cost of typing a kg value. It took about half of each keystroke, at 4× CPU slowdown.

Page Data now updates what the screens show at once and saves after the next frame is painted. It schedules the save through `afterPaint`, which `main.tsx` gives it. `afterPaint` runs a `setTimeout` inside `requestAnimationFrame`, and a 1 s timer as well, for a page that draws no frames. Changes made before that save runs are written together, each changed Store once.

The save runs earlier when something needs the stored text:

- The page goes hidden or away, on `visibilitychange` or `pagehide`. Page Data listens before the sync adds its own `visibilitychange` listener, so the sync sends what was just written.
- A screen calls `stored`, `exportBackup` or `importBackup`. A pending save never lands on top of an import.

The save logic is unchanged. The same Stores are written with the same text, and a refused write raises the same warning, one frame later.

## Considered options

- Keep saving in the event. The write costs more as the history grows, and it sits between the tap and the screen.
- Split the sessions Store into one key per session, so a save writes a few KB. It cuts the cost itself, but changes the Store format, its migration and the sync protocol.
