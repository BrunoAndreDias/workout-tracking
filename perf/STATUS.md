# Performance status

Written by `npm run perf` (`scripts/perf.mjs`). Do not edit by hand; rerun it.

Last run 2026-12-06 07:55 UTC on `7a1073a`. Median of 7 runs, range in brackets, 0 errors.

**Workload.** The production build (`server/serve.ts`) at 390 × 844 with 4× CPU slowdown, holding a year of history: 208 sessions (4992 sets) on a 4-day plan of 6 blocks. "First visit" is an empty browser; "Reopen" is a reload with the stores and assets already cached. Interactions are the main-thread time from the event until the change is in the DOM and laid out.

| Metric | Baseline | Previous | Now | Unit | vs previous | vs baseline |
|---|---|---|---|---|---|---|
| First visit, until Registo | 139.8 | 142.7 | **133.1** (132–138.1) | ms | -7% | -5% |
| Reopen, until Registo | 41.5 | 44.2 | **42.7** (42.1–43.8) | ms | -3% | +3% |
| First visit, first paint | 148 | 152 | **140** (140–144) | ms | -8% | -5% |
| First visit, largest paint | 148 | 152 | **140** (140–144) | ms | -8% | -5% |
| Começar <day> | 31.5 | 33.7 | **33.8** (33.2–35.2) | ms | +0% | +7% |
| Tick a set ✓ | 4.9 | 5.5 | **6.3** (5.8–7.8) | ms | +15% | +29% |
| Type in a kg field | 3.2 | 3.9 | **5.2** (5–6.8) | ms | +33% | +63% |
| Open Plano de treino | 26.1 | 25.4 | **29.6** (23.9–33.1) | ms | +17% | +13% |
| Back to Registo | 12.2 | 13.3 | **12.5** (10.5–19.9) | ms | -6% | +2% |
| JS sent, first visit | 110.8 | 112.9 | **113.1** (113.1–113.1) | KB | +0% | +2% |
| CSS sent, first visit | 8.4 | 8.8 | **8.8** (8.8–8.8) | KB | 0% | +5% |
| Fonts sent, first visit | 96.9 | 96.9 | **96.9** (96.9–96.9) | KB | 0% | 0% |
| Stores sent, first visit | 17.5 | 17.6 | **17.7** (17.7–17.7) | KB | +1% | +1% |

Baseline is `7f33265` from 2026-12-02.

## Runs

| When (UTC) | Commit | Label | Reopen ms | Tick ms | Plano ms | JS KB | Errors |
|---|---|---|---|---|---|---|---|
| 2026-12-06 07:55 | `7a1073a` |  | 42.7 | 6.3 | 29.6 | 113.1 | 0 |
| 2026-12-06 07:43 | `b457150` |  | 44.2 | 5.5 | 25.4 | 112.9 | 0 |
| 2026-12-02 11:27 | `5fd4990` | symbol glyphs as SVG icons | 40.5 | 4.9 | 22.7 | 111 | 0 |
| 2026-12-02 11:27 | `7f33265` | baseline, harness resets stores and stays out of the boot | 41.5 | 4.9 | 26.1 | 110.8 | 0 |
