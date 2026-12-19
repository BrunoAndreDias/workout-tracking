# Performance status

Written by `npm run perf` (`scripts/perf.mjs`). Do not edit by hand; rerun it.

Last run 2026-12-19 08:02 UTC on `56d33614`. Median of 7 runs, range in brackets, 0 errors.

**Workload.** The production build (`server/serve.ts`) at 390 × 844 with 4× CPU slowdown, holding a year of history: 208 sessions (4836 sets) on a 4-day plan of 6 blocks. "First visit" is an empty browser; "Reopen" is a reload with the stores and assets already cached. Interactions are the main-thread time from the event until the change is in the DOM and laid out.

| Metric | Baseline | Previous | Now | Unit | vs previous | vs baseline |
|---|---|---|---|---|---|---|
| First visit, until Registo | 139.8 | 162.3 | **154.6** (152.5–171.5) | ms | -5% | +11% |
| Reopen, until Registo | 41.5 | 65.1 | **68.8** (64.7–77.3) | ms | +6% | +66% |
| First visit, first paint | 148 | 168.2 | **160.7** (158.3–177.9) | ms | -4% | +9% |
| First visit, largest paint | 148 | 168.2 | **160.7** (158.3–177.9) | ms | -4% | +9% |
| Começar <day> | 31.5 | 26.9 | **27.4** (25.8–28.1) | ms | +2% | -13% |
| Tick a set ✓ | 4.9 | 6.8 | **7.1** (5.4–9) | ms | +4% | +45% |
| Type in a kg field | 3.2 | 2.2 | **2.6** (2–3.1) | ms | +18% | -19% |
| Open Plano de treino | 26.1 | 12.7 | **12.2** (11–13.6) | ms | -4% | -53% |
| Back to Registo | 12.2 | 6.1 | **5.6** (4.8–6.9) | ms | -8% | -54% |
| JS sent, first visit | 110.8 | 131.8 | **132.2** (132.2–132.2) | KB | +0% | +19% |
| CSS sent, first visit | 8.4 | 11.3 | **11.3** (11.3–11.3) | KB | 0% | +35% |
| Fonts sent, first visit | 96.9 | 96.9 | **96.9** (96.9–96.9) | KB | 0% | 0% |
| Stores sent, first visit | 17.5 | 13.3 | **13.3** (13.3–13.3) | KB | 0% | -24% |

Baseline is `7f33265` from 2026-12-02.

## Runs

| When (UTC) | Commit | Label | Reopen ms | Tick ms | Plano ms | JS KB | Errors |
|---|---|---|---|---|---|---|---|
| 2026-12-19 08:02 | `56d33614` |  | 68.8 | 7.1 | 12.2 | 132.2 | 0 |
| 2026-12-19 07:23 | `332bbbfa` |  | 65.1 | 6.8 | 12.7 | 131.8 | 0 |
| 2026-12-19 07:22 | `b75e18fc` |  | 72.6 | 6.8 | 13.5 | 131.8 | 0 |
| 2026-12-18 14:02 | `ae8eead0` |  | 58.5 | 6 | 44 | 125 | 0 |
| 2026-12-18 13:13 | `7311191b` |  | 60.7 | 6.5 | 44.7 | 124.4 | 0 |
| 2026-12-18 11:53 | `a7f87ace` |  | 59.9 | 6.4 | 33 | 123.7 | 0 |
| 2026-12-17 14:57 | `ed63395` |  | 59.8 | 5.9 | 29.7 | 116 | 0 |
| 2026-12-17 08:30 | `f1fc3fd` |  | 56.4 | 6.2 | 28.8 | 115.2 | 0 |
| 2026-12-17 08:09 | `620d2bb+dirty` |  | 58.9 | 7 | 31.1 | 115.1 | 0 |
| 2026-12-17 07:56 | `54ee225` |  | 58.6 | 7.6 | 31.5 | 115.1 | 0 |
| 2026-12-17 07:21 | `2872fbb` |  | 54.5 | 6 | 28.6 | 114 | 0 |
| 2026-12-16 18:46 | `ac59274` |  | 50.4 | 6.3 | 27.9 | 113.3 | 0 |
| 2026-12-16 16:34 | `16785f5` | perf round merged with desktop sidebar | 50.2 | 6.6 | 27.2 | 111.2 | 0 |
| 2026-12-16 11:48 | `634dd87` | one-pass suggestions, build-time brotli, App modulepreload, repair-check loops | 54.4 | 6.5 | 29.1 | 110.5 | 0 |
| 2026-12-16 11:17 | `2c44d9e` |  | 51 | 6.2 | 26.9 | 129.6 | 0 |
| 2026-12-16 08:51 | `482b39b` |  | 50.1 | 5.5 | 26.2 | 128.8 | 0 |
| 2026-12-15 21:10 | `92a0f7d` |  | 51.2 | 5.6 | 27.9 | 127.7 | 0 |
| 2026-12-15 07:43 | `9331556+dirty` |  | 50.5 | 4.9 | 27.1 | 126 | 0 |
| 2026-12-15 07:43 | `9331556+dirty` |  | 49.5 | 5.5 | 25.5 | 126 | 0 |
| 2026-12-02 11:27 | `7f33265` | baseline, harness resets stores and stays out of the boot | 41.5 | 4.9 | 26.1 | 110.8 | 0 |
