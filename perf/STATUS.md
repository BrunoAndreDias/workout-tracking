# Performance status

Written by `npm run perf` (`scripts/perf.mjs`). Do not edit by hand; rerun it.

Last run 2026-12-16 16:34 UTC on `16785f5` (perf round merged with desktop sidebar). Median of 7 runs, range in brackets, 0 errors.

**Workload.** The production build (`server/serve.ts`) at 390 × 844 with 4× CPU slowdown, holding a year of history: 208 sessions (4836 sets) on a 4-day plan of 6 blocks. "First visit" is an empty browser; "Reopen" is a reload with the stores and assets already cached. Interactions are the main-thread time from the event until the change is in the DOM and laid out.

| Metric | Baseline | Previous | Now | Unit | vs previous | vs baseline |
|---|---|---|---|---|---|---|
| First visit, until Registo | 139.8 | 140.8 | **131.6** (129.6–134.6) | ms | -7% | -6% |
| Reopen, until Registo | 41.5 | 54.4 | **50.2** (49–53.8) | ms | -8% | +21% |
| First visit, first paint | 148 | 146 | **136.1** (134.3–139.5) | ms | -7% | -8% |
| First visit, largest paint | 148 | 146 | **136.1** (134.3–139.5) | ms | -7% | -8% |
| Começar <day> | 31.5 | 33.5 | **30.4** (29.8–33.3) | ms | -9% | -3% |
| Tick a set ✓ | 4.9 | 6.5 | **6.6** (5.9–7.6) | ms | +2% | +35% |
| Type in a kg field | 3.2 | 3 | **2.8** (2.3–3.2) | ms | -7% | -13% |
| Open Plano de treino | 26.1 | 29.1 | **27.2** (25.2–29.5) | ms | -7% | +4% |
| Back to Registo | 12.2 | 15.6 | **16.9** (13.9–18.4) | ms | +8% | +39% |
| JS sent, first visit | 110.8 | 110.5 | **111.2** (111.2–111.2) | KB | +1% | +0% |
| CSS sent, first visit | 8.4 | 8.4 | **8.9** (8.9–8.9) | KB | +6% | +6% |
| Fonts sent, first visit | 96.9 | 96.9 | **96.9** (96.9–96.9) | KB | 0% | 0% |
| Stores sent, first visit | 17.5 | 13.4 | **13.4** (13.4–13.4) | KB | 0% | -23% |

Baseline is `7f33265` from 2026-12-02.

## Runs

| When (UTC) | Commit | Label | Reopen ms | Tick ms | Plano ms | JS KB | Errors |
|---|---|---|---|---|---|---|---|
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
| 2026-12-11 21:19 | `56ffcf8` | rest bar | 44.2 | 5.2 | 24.9 | 119.6 | 0 |
| 2026-12-09 21:02 | `75f0764+dirty` | preload fonts; role select inherits the font | 44.9 | 4.4 | 27 | 118.2 | 0 |
| 2026-12-02 11:27 | `7f33265` | baseline, harness resets stores and stays out of the boot | 41.5 | 4.9 | 26.1 | 110.8 | 0 |
