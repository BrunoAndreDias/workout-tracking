# Performance status

Written by `npm run perf` (`scripts/perf.mjs`). Do not edit by hand; rerun it.

Last run 2026-12-09 12:30 UTC on `13c0670`. Median of 7 runs, range in brackets, 0 errors.

**Workload.** The production build (`server/serve.ts`) at 390 × 844 with 4× CPU slowdown, holding a year of history: 208 sessions (4992 sets) on a 4-day plan of 6 blocks. "First visit" is an empty browser; "Reopen" is a reload with the stores and assets already cached. Interactions are the main-thread time from the event until the change is in the DOM and laid out.

| Metric | Baseline | Previous | Now | Unit | vs previous | vs baseline |
|---|---|---|---|---|---|---|
| First visit, until Registo | 139.8 | 155.4 | **160.4** (157.7–161.6) | ms | +3% | +15% |
| Reopen, until Registo | 41.5 | 42.9 | **46.7** (44.8–48.2) | ms | +9% | +13% |
| First visit, first paint | 148 | 160.9 | **165.9** (163.5–166.7) | ms | +3% | +12% |
| First visit, largest paint | 148 | 160.9 | **165.9** (163.5–166.7) | ms | +3% | +12% |
| Começar <day> | 31.5 | 28.2 | **29.5** (28.3–32.2) | ms | +5% | -6% |
| Tick a set ✓ | 4.9 | 4.4 | **4.7** (3.1–5.8) | ms | +7% | -4% |
| Type in a kg field | 3.2 | 1.9 | **2.1** (1.9–2.8) | ms | +11% | -34% |
| Open Plano de treino | 26.1 | 24.3 | **24.5** (24.3–25.6) | ms | +1% | -6% |
| Back to Registo | 12.2 | 12.9 | **13.2** (13–16) | ms | +2% | +8% |
| JS sent, first visit | 110.8 | 117.4 | **117.6** (117.6–117.6) | KB | +0% | +6% |
| CSS sent, first visit | 8.4 | 8.8 | **8.8** (8.8–8.8) | KB | 0% | +5% |
| Fonts sent, first visit | 96.9 | 96.9 | **96.9** (96.9–96.9) | KB | 0% | 0% |
| Stores sent, first visit | 17.5 | 17.6 | **17.6** (17.6–17.6) | KB | 0% | +1% |

Baseline is `7f33265` from 2026-12-02.

## Runs

| When (UTC) | Commit | Label | Reopen ms | Tick ms | Plano ms | JS KB | Errors |
|---|---|---|---|---|---|---|---|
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
| 2026-12-06 11:03 | `5b02f1a+dirty` | cross-origin isolated | 44.2 | 7.4 | 31.4 | 114.6 | 0 |
| 2026-12-06 07:55 | `7a1073a` |  | 42.7 | 6.3 | 29.6 | 113.1 | 0 |
| 2026-12-06 07:43 | `b457150` |  | 44.2 | 5.5 | 25.4 | 112.9 | 0 |
| 2026-12-02 11:27 | `5fd4990` | symbol glyphs as SVG icons | 40.5 | 4.9 | 22.7 | 111 | 0 |
| 2026-12-02 11:27 | `7f33265` | baseline, harness resets stores and stays out of the boot | 41.5 | 4.9 | 26.1 | 110.8 | 0 |
