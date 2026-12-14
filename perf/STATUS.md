# Performance status

Written by `npm run perf` (`scripts/perf.mjs`). Do not edit by hand; rerun it.

Last run 2026-12-14 07:50 UTC on `f841f24+dirty` (pt-PT numbers and dates without Intl). Median of 7 runs, range in brackets, 0 errors.

**Workload.** The production build (`server/serve.ts`) at 390 × 844 with 4× CPU slowdown, holding a year of history: 208 sessions (4836 sets) on a 4-day plan of 6 blocks. "First visit" is an empty browser; "Reopen" is a reload with the stores and assets already cached. Interactions are the main-thread time from the event until the change is in the DOM and laid out.

| Metric | Baseline | Previous | Now | Unit | vs previous | vs baseline |
|---|---|---|---|---|---|---|
| First visit, until Registo | 139.8 | 149.2 | **136.6** (132.9–138.1) | ms | -8% | -2% |
| Reopen, until Registo | 41.5 | 47.9 | **48.3** (47.4–52.7) | ms | +1% | +16% |
| First visit, first paint | 148 | 154.9 | **141.6** (137.3–146.7) | ms | -9% | -4% |
| First visit, largest paint | 148 | 154.9 | **141.6** (137.3–146.7) | ms | -9% | -4% |
| Começar <day> | 31.5 | 28.4 | **29.1** (28.1–29.4) | ms | +2% | -8% |
| Tick a set ✓ | 4.9 | 6.1 | **5.7** (5.1–6.5) | ms | -7% | +16% |
| Type in a kg field | 3.2 | 2.3 | **2.2** (2–2.3) | ms | -4% | -31% |
| Open Plano de treino | 26.1 | 26.2 | **27.3** (25.4–28.7) | ms | +4% | +5% |
| Back to Registo | 12.2 | 16.7 | **16.5** (14.3–19.8) | ms | -1% | +35% |
| JS sent, first visit | 110.8 | 124.9 | **125.3** (125.3–125.3) | KB | +0% | +13% |
| CSS sent, first visit | 8.4 | 9.4 | **9.4** (9.4–9.4) | KB | 0% | +12% |
| Fonts sent, first visit | 96.9 | 96.9 | **96.9** (96.9–96.9) | KB | 0% | 0% |
| Stores sent, first visit | 17.5 | 21.2 | **21.2** (21.2–21.2) | KB | 0% | +21% |

Baseline is `7f33265` from 2026-12-02.

## Runs

| When (UTC) | Commit | Label | Reopen ms | Tick ms | Plano ms | JS KB | Errors |
|---|---|---|---|---|---|---|---|
| 2026-12-14 07:50 | `f841f24+dirty` | pt-PT numbers and dates without Intl | 48.3 | 5.7 | 27.3 | 125.3 | 0 |
| 2026-12-14 07:33 | `f841f24` | baseline | 47.9 | 6.1 | 26.2 | 124.9 | 0 |
| 2026-12-12 13:11 | `2786c0c+dirty` |  | 46.5 | 5.8 | 27 | 123.9 | 0 |
| 2026-12-11 23:28 | `425ca9d` | rest review fixes | 44.6 | 5.8 | 26 | 122.3 | 0 |
| 2026-12-11 22:04 | `9360d54` |  | 45.8 | 6.3 | 26 | 121.8 | 0 |
| 2026-12-11 21:47 | `c3c362d+dirty` |  | 46.3 | 6.3 | 27.4 | 121.4 | 0 |
| 2026-12-11 21:19 | `56ffcf8` | rest bar | 44.2 | 5.2 | 24.9 | 119.6 | 0 |
| 2026-12-09 21:02 | `75f0764+dirty` | preload fonts; role select inherits the font | 44.9 | 4.4 | 27 | 118.2 | 0 |
| 2026-12-09 14:05 | `a1c7a84+dirty` | pending check during the list request; repaired check without sorted stringify | 43.1 | 4.2 | 25 | 117.6 | 0 |
| 2026-12-09 12:30 | `13c0670` |  | 46.7 | 4.7 | 24.5 | 117.6 | 0 |
| 2026-12-09 12:00 | `daf2c8f+dirty` |  | 42.9 | 4.4 | 24.3 | 117.4 | 0 |
| 2026-12-08 19:28 | `ccecbfd+dirty` | save after the frame | 43.6 | 3.9 | 23.4 | 116.5 | 0 |
| 2026-12-08 16:46 | `a947f56+dirty` |  | 114.3 | 26.1 | 61.6 | 116.3 | 0 |
| 2026-12-08 16:41 | `4d0ffc1+dirty` |  | 109.1 | 26.1 | 59.4 | 116.4 | 0 |
| 2026-12-08 16:34 | `07b785d+dirty` |  | 135.9 | 28.9 | 72.7 | 116.3 | 0 |
| 2026-12-08 16:24 | `8bd4794+dirty` |  | 140.3 | 31 | 81.8 | 116.2 | 0 |
| 2026-12-08 08:35 | `bc7e2a8+dirty` |  | 47.3 | 8 | 25.4 | 115.8 | 0 |
| 2026-12-07 15:28 | `c6e8f4d+dirty` |  | 142.2 | 26.9 | 82 | 115.1 | 0 |
| 2026-12-07 07:31 | `b45a003` | sessions text built from toDoc | 42.9 | 6.9 | 28.1 | 114.7 | 0 |
| 2026-12-02 11:27 | `7f33265` | baseline, harness resets stores and stays out of the boot | 41.5 | 4.9 | 26.1 | 110.8 | 0 |
