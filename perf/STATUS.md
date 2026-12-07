# Performance status

Written by `npm run perf` (`scripts/perf.mjs`). Do not edit by hand; rerun it.

Last run 2026-12-07 07:31 UTC on `b45a003` (sessions text built from toDoc). Median of 7 runs, range in brackets, 0 errors.

**Workload.** The production build (`server/serve.ts`) at 390 × 844 with 4× CPU slowdown, holding a year of history: 208 sessions (4992 sets) on a 4-day plan of 6 blocks. "First visit" is an empty browser; "Reopen" is a reload with the stores and assets already cached. Interactions are the main-thread time from the event until the change is in the DOM and laid out.

| Metric | Baseline | Previous | Now | Unit | vs previous | vs baseline |
|---|---|---|---|---|---|---|
| First visit, until Registo | 139.8 | 162.7 | **156.3** (154.3–158.5) | ms | -4% | +12% |
| Reopen, until Registo | 41.5 | 44.2 | **42.9** (40.8–49.1) | ms | -3% | +3% |
| First visit, first paint | 148 | 168 | **163.4** (162–164.8) | ms | -3% | +10% |
| First visit, largest paint | 148 | 168 | **163.4** (162–164.8) | ms | -3% | +10% |
| Começar <day> | 31.5 | 34.6 | **32.4** (31.7–33.1) | ms | -6% | +3% |
| Tick a set ✓ | 4.9 | 7.4 | **6.9** (5.9–7.7) | ms | -7% | +41% |
| Type in a kg field | 3.2 | 5.9 | **5.2** (4.6–6.5) | ms | -12% | +63% |
| Open Plano de treino | 26.1 | 31.4 | **28.1** (23.7–32.2) | ms | -11% | +8% |
| Back to Registo | 12.2 | 13.8 | **16.4** (9.6–21.3) | ms | +19% | +34% |
| JS sent, first visit | 110.8 | 114.6 | **114.7** (114.7–114.7) | KB | +0% | +4% |
| CSS sent, first visit | 8.4 | 8.8 | **8.8** (8.8–8.8) | KB | 0% | +5% |
| Fonts sent, first visit | 96.9 | 96.9 | **96.9** (96.9–96.9) | KB | 0% | 0% |
| Stores sent, first visit | 17.5 | 17.7 | **17.6** (17.6–17.6) | KB | -1% | +1% |

Baseline is `7f33265` from 2026-12-02.

## Runs

| When (UTC) | Commit | Label | Reopen ms | Tick ms | Plano ms | JS KB | Errors |
|---|---|---|---|---|---|---|---|
| 2026-12-07 07:31 | `b45a003` | sessions text built from toDoc | 42.9 | 6.9 | 28.1 | 114.7 | 0 |
| 2026-12-06 11:03 | `5b02f1a+dirty` | cross-origin isolated | 44.2 | 7.4 | 31.4 | 114.6 | 0 |
| 2026-12-06 07:55 | `7a1073a` |  | 42.7 | 6.3 | 29.6 | 113.1 | 0 |
| 2026-12-06 07:43 | `b457150` |  | 44.2 | 5.5 | 25.4 | 112.9 | 0 |
| 2026-12-02 11:27 | `5fd4990` | symbol glyphs as SVG icons | 40.5 | 4.9 | 22.7 | 111 | 0 |
| 2026-12-02 11:27 | `7f33265` | baseline, harness resets stores and stays out of the boot | 41.5 | 4.9 | 26.1 | 110.8 | 0 |
