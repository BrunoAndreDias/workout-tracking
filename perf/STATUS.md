# Performance status

Written by `npm run perf` (`scripts/perf.mjs`). Do not edit by hand; rerun it.

Last run 2026-12-17 14:57 UTC on `ed63395`. Median of 7 runs, range in brackets, 0 errors.

**Workload.** The production build (`server/serve.ts`) at 390 × 844 with 4× CPU slowdown, holding a year of history: 208 sessions (4836 sets) on a 4-day plan of 6 blocks. "First visit" is an empty browser; "Reopen" is a reload with the stores and assets already cached. Interactions are the main-thread time from the event until the change is in the DOM and laid out.

| Metric | Baseline | Previous | Now | Unit | vs previous | vs baseline |
|---|---|---|---|---|---|---|
| First visit, until Registo | 139.8 | 135.3 | **145.1** (143.2–146.9) | ms | +7% | +4% |
| Reopen, until Registo | 41.5 | 56.4 | **59.8** (58.7–60.8) | ms | +6% | +44% |
| First visit, first paint | 148 | 140.2 | **150.4** (148.4–151.6) | ms | +7% | +2% |
| First visit, largest paint | 148 | 140.2 | **150.4** (148.4–151.6) | ms | +7% | +2% |
| Começar <day> | 31.5 | 31.6 | **30.6** (29.2–31.6) | ms | -3% | -3% |
| Tick a set ✓ | 4.9 | 6.2 | **5.9** (4.9–6.4) | ms | -5% | +20% |
| Type in a kg field | 3.2 | 2.6 | **2.8** (2.3–3.1) | ms | +8% | -13% |
| Open Plano de treino | 26.1 | 28.8 | **29.7** (28.2–30.7) | ms | +3% | +14% |
| Back to Registo | 12.2 | 14.8 | **15.3** (14.7–19.7) | ms | +3% | +25% |
| JS sent, first visit | 110.8 | 115.2 | **116** (116–116) | KB | +1% | +5% |
| CSS sent, first visit | 8.4 | 9.1 | **9.2** (9.2–9.2) | KB | +1% | +10% |
| Fonts sent, first visit | 96.9 | 96.9 | **96.9** (96.9–96.9) | KB | 0% | 0% |
| Stores sent, first visit | 17.5 | 13.4 | **13.4** (13.4–13.4) | KB | 0% | -23% |

Baseline is `7f33265` from 2026-12-02.

## Runs

| When (UTC) | Commit | Label | Reopen ms | Tick ms | Plano ms | JS KB | Errors |
|---|---|---|---|---|---|---|---|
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
| 2026-12-14 09:13 | `8341c2e` |  | 45 | 6.2 | 24.9 | 125.5 | 0 |
| 2026-12-14 07:50 | `f841f24+dirty` | pt-PT numbers and dates without Intl | 48.3 | 5.7 | 27.3 | 125.3 | 0 |
| 2026-12-14 07:33 | `f841f24` | baseline | 47.9 | 6.1 | 26.2 | 124.9 | 0 |
| 2026-12-02 11:27 | `7f33265` | baseline, harness resets stores and stays out of the boot | 41.5 | 4.9 | 26.1 | 110.8 | 0 |
