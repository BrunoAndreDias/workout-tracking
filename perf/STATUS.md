# Performance status

Written by `npm run perf` (`scripts/perf.mjs`). Do not edit by hand; rerun it.

Last run 2026-12-08 16:46 UTC on `a947f56+dirty`. Median of 7 runs, range in brackets, 0 errors.

**Workload.** The production build (`server/serve.ts`) at 390 × 844 with 4× CPU slowdown, holding a year of history: 208 sessions (4992 sets) on a 4-day plan of 6 blocks. "First visit" is an empty browser; "Reopen" is a reload with the stores and assets already cached. Interactions are the main-thread time from the event until the change is in the DOM and laid out.

| Metric | Baseline | Previous | Now | Unit | vs previous | vs baseline |
|---|---|---|---|---|---|---|
| First visit, until Registo | 139.8 | 322.1 | **347.8** (319.9–373.2) | ms | +8% | +149% |
| Reopen, until Registo | 41.5 | 109.1 | **114.3** (107–133.7) | ms | +5% | +175% |
| First visit, first paint | 148 | 337.2 | **365.1** (336.2–389.5) | ms | +8% | +147% |
| First visit, largest paint | 148 | 337.2 | **365.1** (336.2–389.5) | ms | +8% | +147% |
| Começar <day> | 31.5 | 90 | **89.3** (85.9–131.8) | ms | -1% | +183% |
| Tick a set ✓ | 4.9 | 26.1 | **26.1** (24.2–28.4) | ms | 0% | +433% |
| Type in a kg field | 3.2 | 20 | **19.8** (19–24.5) | ms | -1% | +519% |
| Open Plano de treino | 26.1 | 59.4 | **61.6** (58.2–76.7) | ms | +4% | +136% |
| Back to Registo | 12.2 | 35 | **36.1** (34.4–43.8) | ms | +3% | +196% |
| JS sent, first visit | 110.8 | 116.4 | **116.3** (116.3–116.3) | KB | -0% | +5% |
| CSS sent, first visit | 8.4 | 8.8 | **8.8** (8.8–8.8) | KB | 0% | +5% |
| Fonts sent, first visit | 96.9 | 96.9 | **96.9** (96.9–96.9) | KB | 0% | 0% |
| Stores sent, first visit | 17.5 | 17.6 | **17.6** (17.6–17.6) | KB | 0% | +1% |

Baseline is `7f33265` from 2026-12-02.

## Runs

| When (UTC) | Commit | Label | Reopen ms | Tick ms | Plano ms | JS KB | Errors |
|---|---|---|---|---|---|---|---|
| 2026-12-08 16:46 | `a947f56+dirty` |  | 114.3 | 26.1 | 61.6 | 116.3 | 0 |
| 2026-12-08 16:41 | `4d0ffc1+dirty` |  | 109.1 | 26.1 | 59.4 | 116.4 | 0 |
| 2026-12-08 16:34 | `07b785d+dirty` |  | 135.9 | 28.9 | 72.7 | 116.3 | 0 |
| 2026-12-08 16:24 | `8bd4794+dirty` |  | 140.3 | 31 | 81.8 | 116.2 | 0 |
| 2026-12-08 08:35 | `bc7e2a8+dirty` |  | 47.3 | 8 | 25.4 | 115.8 | 0 |
| 2026-12-07 15:28 | `c6e8f4d+dirty` |  | 142.2 | 26.9 | 82 | 115.1 | 0 |
| 2026-12-07 07:31 | `b45a003` | sessions text built from toDoc | 42.9 | 6.9 | 28.1 | 114.7 | 0 |
| 2026-12-06 11:03 | `5b02f1a+dirty` | cross-origin isolated | 44.2 | 7.4 | 31.4 | 114.6 | 0 |
| 2026-12-06 07:55 | `7a1073a` |  | 42.7 | 6.3 | 29.6 | 113.1 | 0 |
| 2026-12-06 07:43 | `b457150` |  | 44.2 | 5.5 | 25.4 | 112.9 | 0 |
| 2026-12-02 11:27 | `5fd4990` | symbol glyphs as SVG icons | 40.5 | 4.9 | 22.7 | 111 | 0 |
| 2026-12-02 11:27 | `7f33265` | baseline, harness resets stores and stays out of the boot | 41.5 | 4.9 | 26.1 | 110.8 | 0 |
