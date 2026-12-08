# Performance status

Written by `npm run perf` (`scripts/perf.mjs`). Do not edit by hand; rerun it.

Last run 2026-12-08 16:24 UTC on `8bd4794+dirty`. Median of 7 runs, range in brackets, 0 errors.

**Workload.** The production build (`server/serve.ts`) at 390 × 844 with 4× CPU slowdown, holding a year of history: 208 sessions (4992 sets) on a 4-day plan of 6 blocks. "First visit" is an empty browser; "Reopen" is a reload with the stores and assets already cached. Interactions are the main-thread time from the event until the change is in the DOM and laid out.

| Metric | Baseline | Previous | Now | Unit | vs previous | vs baseline |
|---|---|---|---|---|---|---|
| First visit, until Registo | 139.8 | 164.9 | **444.6** (428–479.6) | ms | +170% | +218% |
| Reopen, until Registo | 41.5 | 47.3 | **140.3** (137.8–164.2) | ms | +197% | +238% |
| First visit, first paint | 148 | 170 | **465.9** (444.3–503.4) | ms | +174% | +215% |
| First visit, largest paint | 148 | 170 | **465.9** (444.3–503.4) | ms | +174% | +215% |
| Começar <day> | 31.5 | 35.3 | **126.2** (120.7–133.1) | ms | +258% | +301% |
| Tick a set ✓ | 4.9 | 8 | **31** (30.5–35.3) | ms | +288% | +533% |
| Type in a kg field | 3.2 | 5.2 | **27.2** (25.1–28.1) | ms | +423% | +750% |
| Open Plano de treino | 26.1 | 25.4 | **81.8** (77.8–84) | ms | +222% | +213% |
| Back to Registo | 12.2 | 13.2 | **47.8** (44.6–49.7) | ms | +262% | +292% |
| JS sent, first visit | 110.8 | 115.8 | **116.2** (116.2–116.2) | KB | +0% | +5% |
| CSS sent, first visit | 8.4 | 8.8 | **8.8** (8.8–8.8) | KB | 0% | +5% |
| Fonts sent, first visit | 96.9 | 96.9 | **96.9** (96.9–96.9) | KB | 0% | 0% |
| Stores sent, first visit | 17.5 | 17.6 | **17.6** (17.6–17.6) | KB | 0% | +1% |

Baseline is `7f33265` from 2026-12-02.

## Runs

| When (UTC) | Commit | Label | Reopen ms | Tick ms | Plano ms | JS KB | Errors |
|---|---|---|---|---|---|---|---|
| 2026-12-08 16:24 | `8bd4794+dirty` |  | 140.3 | 31 | 81.8 | 116.2 | 0 |
| 2026-12-08 08:35 | `bc7e2a8+dirty` |  | 47.3 | 8 | 25.4 | 115.8 | 0 |
| 2026-12-07 15:28 | `c6e8f4d+dirty` |  | 142.2 | 26.9 | 82 | 115.1 | 0 |
| 2026-12-07 07:31 | `b45a003` | sessions text built from toDoc | 42.9 | 6.9 | 28.1 | 114.7 | 0 |
| 2026-12-06 11:03 | `5b02f1a+dirty` | cross-origin isolated | 44.2 | 7.4 | 31.4 | 114.6 | 0 |
| 2026-12-06 07:55 | `7a1073a` |  | 42.7 | 6.3 | 29.6 | 113.1 | 0 |
| 2026-12-06 07:43 | `b457150` |  | 44.2 | 5.5 | 25.4 | 112.9 | 0 |
| 2026-12-02 11:27 | `5fd4990` | symbol glyphs as SVG icons | 40.5 | 4.9 | 22.7 | 111 | 0 |
| 2026-12-02 11:27 | `7f33265` | baseline, harness resets stores and stays out of the boot | 41.5 | 4.9 | 26.1 | 110.8 | 0 |
