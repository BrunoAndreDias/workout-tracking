# When an accessory has stalled: research notes

Researched 2026-12-17.

Part A5 of [block-length-and-progression.md](./block-length-and-progression.md), which has the bottom line and how the sources were read. These notes back [ADR-0066](../adr/0066-an-exercise-comes-up-for-review-when-it-stalls.md): an accessory comes up for review when its last 4 Scored Weeks bring no new best, or else after a 12-week run.

## The stall window

- **No trial tests a stall window.** Searching Europe PMC and the web for a tested number of weeks without progress before changing an exercise found none. Confidence: **primary** for the absence, as far as the search went.
- **Coaching sources use about 2 to 4 weeks, most often 3 to 4.** The plateau rule in this file's bottom line ("no rep or load gain for 2 consecutive sessions, or 2–3 weeks for advanced lifters") is the shortest of them. Nippard 2025 swaps an isolation exercise once its double progression stalls ("Once you max out what you can do on cables, switch to a machine"), with no number of weeks. Confidence: **secondary**. The individual coaching pages behind the 3-to-4-week figure were read in the 2026-12-17 web search and not recorded, so treat the exact range as **UNCONFIRMED**.
- Treino uses 4 Scored Weeks. Light weeks are left out, so the window spans 4 to 5 calendar weeks with a Light Week every 6th week.

## How long an exercise can stay

- **Trials kept exercises fixed for 8 to 12 weeks, and growth continued:**
  - Baz-Valle et al. 2019 (PLoS One, **PMID 31881066**): 8 weeks of fixed exercises matched exercises changed every session for size and 1RM. Confidence: **primary**.
  - Kassiano et al. 2025 (Res Q Exerc Sport 96(2):371–381, **PMID 39388663**): 10 weeks of the same leg press and stiff-leg deadlift matched rotated exercises for thigh thickness and 1RM. Confidence: **primary**.
  - Fonseca et al. 2014 (J Strength Cond Res, **PMID 24832974**): over 12 weeks, the constant-exercise group grew whole-quadriceps size about as much as the varied groups, though not every head. Confidence: **primary**.
- **Nothing studied a fixed exercise for longer than 12 weeks.** The issue's 24-week fallback has no source.
- A 12-week fallback stays inside the tested range and equals Treino's default block. Any run of 8 to 12 weeks started in a block's first week comes up at the same block change, week 13.
