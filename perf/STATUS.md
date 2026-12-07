# Performance status

Written by `npm run perf` (`scripts/perf.mjs`). Do not edit by hand; rerun it.

Last run 2026-12-07 15:28 UTC on `c6e8f4d+dirty`. Median of 7 runs, range in brackets, 0 errors.

**Workload.** The production build (`server/serve.ts`) at 390 × 844 with 4× CPU slowdown, holding a year of history: 208 sessions (4992 sets) on a 4-day plan of 6 blocks. "First visit" is an empty browser; "Reopen" is a reload with the stores and assets already cached. Interactions are the main-thread time from the event until the change is in the DOM and laid out.

| Metric | Baseline | Previous | Now | Unit | vs previous | vs baseline |
|---|---|---|---|---|---|---|
| First visit, until Registo | 139.8 | 156.3 | **438.5** (422.5–444.8) | ms | +181% | +214% |
| Reopen, until Registo | 41.5 | 42.9 | **142.2** (135.5–144.9) | ms | +231% | +243% |
| First visit, first paint | 148 | 163.4 | **458.2** (446.4–470.6) | ms | +180% | +210% |
| First visit, largest paint | 148 | 163.4 | **458.2** (446.4–470.6) | ms | +180% | +210% |
| Começar <day> | 31.5 | 32.4 | **128.2** (119.1–131.2) | ms | +296% | +307% |
| Tick a set ✓ | 4.9 | 6.9 | **26.9** (25.2–28.1) | ms | +290% | +449% |
| Type in a kg field | 3.2 | 5.2 | **22.7** (21.3–24.1) | ms | +337% | +609% |
| Open Plano de treino | 26.1 | 28.1 | **82** (76.9–85.8) | ms | +192% | +214% |
| Back to Registo | 12.2 | 16.4 | **47.5** (46.1–53.8) | ms | +190% | +289% |
| JS sent, first visit | 110.8 | 114.7 | **115.1** (115.1–115.1) | KB | +0% | +4% |
| CSS sent, first visit | 8.4 | 8.8 | **8.8** (8.8–8.8) | KB | 0% | +5% |
| Fonts sent, first visit | 96.9 | 96.9 | **96.9** (96.9–96.9) | KB | 0% | 0% |
| Stores sent, first visit | 17.5 | 17.6 | **17.6** (17.6–17.6) | KB | 0% | +1% |

Baseline is `7f33265` from 2026-12-02.

## Runs

| When (UTC) | Commit | Label | Reopen ms | Tick ms | Plano ms | JS KB | Errors |
|---|---|---|---|---|---|---|---|
| 2026-12-07 15:28 | `c6e8f4d+dirty` |  | 142.2 | 26.9 | 82 | 115.1 | 0 |
| 2026-12-07 07:31 | `b45a003` | sessions text built from toDoc | 42.9 | 6.9 | 28.1 | 114.7 | 0 |
| 2026-12-06 11:03 | `5b02f1a+dirty` | cross-origin isolated | 44.2 | 7.4 | 31.4 | 114.6 | 0 |
| 2026-12-06 07:55 | `7a1073a` |  | 42.7 | 6.3 | 29.6 | 113.1 | 0 |
| 2026-12-06 07:43 | `b457150` |  | 44.2 | 5.5 | 25.4 | 112.9 | 0 |
| 2026-12-02 11:27 | `5fd4990` | symbol glyphs as SVG icons | 40.5 | 4.9 | 22.7 | 111 | 0 |
| 2026-12-02 11:27 | `7f33265` | baseline, harness resets stores and stays out of the boot | 41.5 | 4.9 | 26.1 | 110.8 | 0 |
