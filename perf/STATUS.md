# Performance status

Written by `npm run perf` (`scripts/perf.mjs`). Do not edit by hand; rerun it.

Last run 2026-12-15 21:10 UTC on `92a0f7d`. Median of 7 runs, range in brackets, 0 errors.

**Workload.** The production build (`server/serve.ts`) at 390 × 844 with 4× CPU slowdown, holding a year of history: 208 sessions (4836 sets) on a 4-day plan of 6 blocks. "First visit" is an empty browser; "Reopen" is a reload with the stores and assets already cached. Interactions are the main-thread time from the event until the change is in the DOM and laid out.

| Metric | Baseline | Previous | Now | Unit | vs previous | vs baseline |
|---|---|---|---|---|---|---|
| First visit, until Registo | 139.8 | 137.6 | **139.3** (137.8–141.1) | ms | +1% | -0% |
| Reopen, until Registo | 41.5 | 50.5 | **51.2** (50.2–52.9) | ms | +1% | +23% |
| First visit, first paint | 148 | 143.4 | **143** (141.8–145) | ms | -0% | -3% |
| First visit, largest paint | 148 | 143.4 | **143** (141.8–145) | ms | -0% | -3% |
| Começar <day> | 31.5 | 30.1 | **41.7** (40.8–42.3) | ms | +39% | +32% |
| Tick a set ✓ | 4.9 | 4.9 | **5.6** (4.6–6.5) | ms | +14% | +14% |
| Type in a kg field | 3.2 | 2.3 | **2.5** (1.9–3.1) | ms | +9% | -22% |
| Open Plano de treino | 26.1 | 27.1 | **27.9** (26.4–28.5) | ms | +3% | +7% |
| Back to Registo | 12.2 | 14.6 | **17.4** (14.4–18.9) | ms | +19% | +43% |
| JS sent, first visit | 110.8 | 126 | **127.7** (127.7–127.7) | KB | +1% | +15% |
| CSS sent, first visit | 8.4 | 9.4 | **9.8** (9.8–9.8) | KB | +4% | +17% |
| Fonts sent, first visit | 96.9 | 96.9 | **96.9** (96.9–96.9) | KB | 0% | 0% |
| Stores sent, first visit | 17.5 | 21.2 | **21.2** (21.2–21.2) | KB | 0% | +21% |

Baseline is `7f33265` from 2026-12-02.

## Runs

| When (UTC) | Commit | Label | Reopen ms | Tick ms | Plano ms | JS KB | Errors |
|---|---|---|---|---|---|---|---|
| 2026-12-15 21:10 | `92a0f7d` |  | 51.2 | 5.6 | 27.9 | 127.7 | 0 |
| 2026-12-15 07:43 | `9331556+dirty` |  | 50.5 | 4.9 | 27.1 | 126 | 0 |
| 2026-12-15 07:43 | `9331556+dirty` |  | 49.5 | 5.5 | 25.5 | 126 | 0 |
| 2026-12-14 17:51 | `019f7ea` | stores read together | 47.1 | 6.1 | 25.5 | 126.1 | 0 |
| 2026-12-14 17:39 | `f2e1e59` | baseline | 46.8 | 5.8 | 29.9 | 125.8 | 0 |
| 2026-12-14 14:02 | `af19485` |  | 47.3 | 6.3 | 26.2 | 125.8 | 0 |
| 2026-12-14 09:13 | `8341c2e` |  | 45 | 6.2 | 24.9 | 125.5 | 0 |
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
| 2026-12-02 11:27 | `7f33265` | baseline, harness resets stores and stays out of the boot | 41.5 | 4.9 | 26.1 | 110.8 | 0 |
