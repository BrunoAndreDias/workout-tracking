# Performance status

Written by `npm run perf` (`scripts/perf.mjs`). Do not edit by hand; rerun it.

Last run 2026-12-02 11:27 UTC on `5fd4990` (symbol glyphs as SVG icons). Median of 7 runs, range in brackets, 0 errors.

**Workload.** The production build (`server/serve.ts`) at 390 × 844 with 4× CPU slowdown, holding a year of history: 208 sessions (4992 sets) on a 4-day plan of 6 blocks. "First visit" is an empty browser; "Reopen" is a reload with the stores and assets already cached. Interactions are the main-thread time from the event until the change is in the DOM and laid out.

| Metric | Baseline | Previous | Now | Unit | vs previous | vs baseline |
|---|---|---|---|---|---|---|
| First visit, until Registo | 139.8 | 139.8 | **127.1** (125.6–137.3) | ms | -9% | -9% |
| Reopen, until Registo | 41.5 | 41.5 | **40.5** (39.6–43.9) | ms | -2% | -2% |
| First visit, first paint | 148 | 148 | **136** (132–144) | ms | -8% | -8% |
| First visit, largest paint | 148 | 148 | **136** (132–144) | ms | -8% | -8% |
| Começar <day> | 31.5 | 31.5 | **31.3** (30.6–32) | ms | -1% | -1% |
| Tick a set ✓ | 4.9 | 4.9 | **4.9** (4.5–5.3) | ms | 0% | 0% |
| Type in a kg field | 3.2 | 3.2 | **3.1** (3–3.3) | ms | -3% | -3% |
| Open Plano de treino | 26.1 | 26.1 | **22.7** (22.5–23.3) | ms | -13% | -13% |
| Back to Registo | 12.2 | 12.2 | **11.4** (9.2–13.1) | ms | -7% | -7% |
| JS sent, first visit | 110.8 | 110.8 | **111** (111–111) | KB | +0% | +0% |
| CSS sent, first visit | 8.4 | 8.4 | **8.4** (8.4–8.4) | KB | 0% | 0% |
| Fonts sent, first visit | 96.9 | 96.9 | **96.9** (96.9–96.9) | KB | 0% | 0% |
| Stores sent, first visit | 17.5 | 17.5 | **17.5** (17.5–17.5) | KB | 0% | 0% |

Baseline is `7f33265` from 2026-12-02.

## Runs

| When (UTC) | Commit | Label | Reopen ms | Tick ms | Plano ms | JS KB | Errors |
|---|---|---|---|---|---|---|---|
| 2026-12-02 11:27 | `5fd4990` | symbol glyphs as SVG icons | 40.5 | 4.9 | 22.7 | 111 | 0 |
| 2026-12-02 11:27 | `7f33265` | baseline, harness resets stores and stays out of the boot | 41.5 | 4.9 | 26.1 | 110.8 | 0 |
