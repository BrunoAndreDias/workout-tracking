# Performance status

Written by `npm run perf` (`scripts/perf.mjs`). Do not edit by hand; rerun it.

Last run 2026-12-06 11:03 UTC on `5b02f1a+dirty` (cross-origin isolated). Median of 7 runs, range in brackets, 0 errors.

**Workload.** The production build (`server/serve.ts`) at 390 × 844 with 4× CPU slowdown, holding a year of history: 208 sessions (4992 sets) on a 4-day plan of 6 blocks. "First visit" is an empty browser; "Reopen" is a reload with the stores and assets already cached. Interactions are the main-thread time from the event until the change is in the DOM and laid out.

| Metric | Baseline | Previous | Now | Unit | vs previous | vs baseline |
|---|---|---|---|---|---|---|
| First visit, until Registo | 139.8 | 133.1 | **162.7** (161.3–166.2) | ms | +22% | +16% |
| Reopen, until Registo | 41.5 | 42.7 | **44.2** (42.6–46.2) | ms | +4% | +7% |
| First visit, first paint | 148 | 140 | **168** (166.6–172.4) | ms | +20% | +14% |
| First visit, largest paint | 148 | 140 | **168** (166.6–172.4) | ms | +20% | +14% |
| Começar <day> | 31.5 | 33.8 | **34.6** (34.1–38.3) | ms | +2% | +10% |
| Tick a set ✓ | 4.9 | 6.3 | **7.4** (6–8.4) | ms | +17% | +51% |
| Type in a kg field | 3.2 | 5.2 | **5.9** (5.3–6.8) | ms | +13% | +84% |
| Open Plano de treino | 26.1 | 29.6 | **31.4** (25.6–38.7) | ms | +6% | +20% |
| Back to Registo | 12.2 | 12.5 | **13.8** (10.4–15.7) | ms | +10% | +13% |
| JS sent, first visit | 110.8 | 113.1 | **114.6** (114.6–114.6) | KB | +1% | +3% |
| CSS sent, first visit | 8.4 | 8.8 | **8.8** (8.8–8.8) | KB | 0% | +5% |
| Fonts sent, first visit | 96.9 | 96.9 | **96.9** (96.9–96.9) | KB | 0% | 0% |
| Stores sent, first visit | 17.5 | 17.7 | **17.7** (17.7–17.7) | KB | 0% | +1% |

Baseline is `7f33265` from 2026-12-02.

## Runs

| When (UTC) | Commit | Label | Reopen ms | Tick ms | Plano ms | JS KB | Errors |
|---|---|---|---|---|---|---|---|
| 2026-12-06 11:03 | `5b02f1a+dirty` | cross-origin isolated | 44.2 | 7.4 | 31.4 | 114.6 | 0 |
| 2026-12-06 07:55 | `7a1073a` |  | 42.7 | 6.3 | 29.6 | 113.1 | 0 |
| 2026-12-06 07:43 | `b457150` |  | 44.2 | 5.5 | 25.4 | 112.9 | 0 |
| 2026-12-02 11:27 | `5fd4990` | symbol glyphs as SVG icons | 40.5 | 4.9 | 22.7 | 111 | 0 |
| 2026-12-02 11:27 | `7f33265` | baseline, harness resets stores and stays out of the boot | 41.5 | 4.9 | 26.1 | 110.8 | 0 |
