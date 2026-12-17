# Performance status

Written by `npm run perf` (`scripts/perf.mjs`). Do not edit by hand; rerun it.

Last run 2026-12-17 07:47 UTC on `2a6d861` (pain score per Exercise). Median of 7 runs, range in brackets, 0 errors.

**Workload.** The production build (`server/serve.ts`) at 390 × 844 with 4× CPU slowdown, holding a year of history: 208 sessions (4836 sets) on a 4-day plan of 6 blocks. "First visit" is an empty browser; "Reopen" is a reload with the stores and assets already cached. Interactions are the main-thread time from the event until the change is in the DOM and laid out.

| Metric | Baseline | Previous | Now | Unit | vs previous | vs baseline |
|---|---|---|---|---|---|---|
| First visit, until Registo | 139.8 | 131.2 | **133.7** (133–137) | ms | +2% | -4% |
| Reopen, until Registo | 41.5 | 50.4 | **56.2** (54.2–60.4) | ms | +12% | +35% |
| First visit, first paint | 148 | 136 | **138.3** (137.3–142) | ms | +2% | -7% |
| First visit, largest paint | 148 | 136 | **138.3** (137.3–142) | ms | +2% | -7% |
| Começar <day> | 31.5 | 30.8 | **34.6** (33.9–37.4) | ms | +12% | +10% |
| Tick a set ✓ | 4.9 | 6.3 | **7.1** (5.4–8.2) | ms | +13% | +45% |
| Type in a kg field | 3.2 | 2.7 | **3.4** (2.9–4.8) | ms | +26% | +6% |
| Open Plano de treino | 26.1 | 27.9 | **30.9** (28.3–36.6) | ms | +11% | +18% |
| Back to Registo | 12.2 | 15.3 | **15.8** (13–21.1) | ms | +3% | +30% |
| JS sent, first visit | 110.8 | 113.3 | **114.5** (114.5–114.5) | KB | +1% | +3% |
| CSS sent, first visit | 8.4 | 8.9 | **9.1** (9.1–9.1) | KB | +2% | +8% |
| Fonts sent, first visit | 96.9 | 96.9 | **96.9** (96.9–96.9) | KB | 0% | 0% |
| Stores sent, first visit | 17.5 | 13.3 | **13.3** (13.3–13.3) | KB | 0% | -24% |

Baseline is `7f33265` from 2026-12-02.

## Runs

| When (UTC) | Commit | Label | Reopen ms | Tick ms | Plano ms | JS KB | Errors |
|---|---|---|---|---|---|---|---|
| 2026-12-17 07:47 | `2a6d861` | pain score per Exercise | 56.2 | 7.1 | 30.9 | 114.5 | 0 |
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
| 2026-12-14 09:13 | `8341c2e` |  | 45 | 6.2 | 24.9 | 125.5 | 0 |
| 2026-12-14 07:50 | `f841f24+dirty` | pt-PT numbers and dates without Intl | 48.3 | 5.7 | 27.3 | 125.3 | 0 |
| 2026-12-14 07:33 | `f841f24` | baseline | 47.9 | 6.1 | 26.2 | 124.9 | 0 |
| 2026-12-12 13:11 | `2786c0c+dirty` |  | 46.5 | 5.8 | 27 | 123.9 | 0 |
| 2026-12-11 23:28 | `425ca9d` | rest review fixes | 44.6 | 5.8 | 26 | 122.3 | 0 |
| 2026-12-11 22:04 | `9360d54` |  | 45.8 | 6.3 | 26 | 121.8 | 0 |
| 2026-12-11 21:47 | `c3c362d+dirty` |  | 46.3 | 6.3 | 27.4 | 121.4 | 0 |
| 2026-12-02 11:27 | `7f33265` | baseline, harness resets stores and stays out of the boot | 41.5 | 4.9 | 26.1 | 110.8 | 0 |
