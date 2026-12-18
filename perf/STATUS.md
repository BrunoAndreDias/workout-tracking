# Performance status

Written by `npm run perf` (`scripts/perf.mjs`). Do not edit by hand; rerun it.

Last run 2026-12-18 14:31 UTC on `39b06a54`. Median of 7 runs, range in brackets, 0 errors.

**Workload.** The production build (`server/serve.ts`) at 390 × 844 with 4× CPU slowdown, holding a year of history: 208 sessions (4836 sets) on a 4-day plan of 6 blocks. "First visit" is an empty browser; "Reopen" is a reload with the stores and assets already cached. Interactions are the main-thread time from the event until the change is in the DOM and laid out.

| Metric | Baseline | Previous | Now | Unit | vs previous | vs baseline |
|---|---|---|---|---|---|---|
| First visit, until Registo | 139.8 | 142.4 | **167** (155.2–174.4) | ms | +17% | +19% |
| Reopen, until Registo | 41.5 | 60.7 | **69.8** (65.5–73) | ms | +15% | +68% |
| First visit, first paint | 148 | 147.5 | **172.8** (161.4–197.4) | ms | +17% | +17% |
| First visit, largest paint | 148 | 147.5 | **172.8** (161.4–197.4) | ms | +17% | +17% |
| Começar <day> | 31.5 | 24.1 | **27.8** (26.5–28.9) | ms | +15% | -12% |
| Tick a set ✓ | 4.9 | 6.5 | **7.4** (6.5–8.6) | ms | +14% | +51% |
| Type in a kg field | 3.2 | 2.2 | **2.7** (2.3–2.9) | ms | +23% | -16% |
| Open Plano de treino | 26.1 | 44.7 | **23.4** (21.7–26.4) | ms | -48% | -10% |
| Back to Registo | 12.2 | 4.5 | **6.5** (4.5–7.9) | ms | +44% | -47% |
| JS sent, first visit | 110.8 | 124.4 | **125.2** (125.2–125.2) | KB | +1% | +13% |
| CSS sent, first visit | 8.4 | 10.4 | **10.5** (10.5–10.5) | KB | +1% | +25% |
| Fonts sent, first visit | 96.9 | 96.9 | **96.9** (96.9–96.9) | KB | 0% | 0% |
| Stores sent, first visit | 17.5 | 13.3 | **13.4** (13.4–13.4) | KB | +1% | -23% |

Baseline is `7f33265` from 2026-12-02.

## Runs

| When (UTC) | Commit | Label | Reopen ms | Tick ms | Plano ms | JS KB | Errors |
|---|---|---|---|---|---|---|---|
| 2026-12-18 14:31 | `39b06a54` |  | 69.8 | 7.4 | 23.4 | 125.2 | 0 |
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
| 2026-12-14 17:51 | `019f7ea` | stores read together | 47.1 | 6.1 | 25.5 | 126.1 | 0 |
| 2026-12-14 17:39 | `f2e1e59` | baseline | 46.8 | 5.8 | 29.9 | 125.8 | 0 |
| 2026-12-14 14:02 | `af19485` |  | 47.3 | 6.3 | 26.2 | 125.8 | 0 |
| 2026-12-02 11:27 | `7f33265` | baseline, harness resets stores and stays out of the boot | 41.5 | 4.9 | 26.1 | 110.8 | 0 |
