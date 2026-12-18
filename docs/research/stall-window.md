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

## Second look: newer sources and the three open questions (issue #558)

Researched 2026-12-18.

Sources opened: the Europe PMC records (title and abstract) of the papers below, read on 2026-12-18. Where a claim rests on a paper this file already cited, the 2026-12-17 reading stands and is marked.

### Q1. How long to wait without progress, and does training age matter?

- **I did not find the newer research that points to a longer window.** Searches of Europe PMC (2023 to 2026, "exercise variation", "exercise selection", "exercise rotation", "plateau", "stagnation" with "trained" or "experienced") and the web returned no trial or review that tests a number of weeks without progress, or that follows one exercise for longer than 12 weeks. Confidence: **primary** for the absence, as far as the search went. If the user can name the paper, check it against this.
- **The nearest newer work keeps exercises fixed for 10 weeks, no longer:**
  - Kassiano et al. 2025 (Res Q Exerc Sport 96(2):371-381, **PMID 39388663**): 70 young women, 3 sessions a week for 10 weeks. The constant group did the 45-degree leg press and the stiff-leg deadlift every session. Constant and varied groups gained thigh thickness and strength to a similar degree. The record does not say whether the women were trained. Confidence: **primary**.
  - Attarieh et al. 2026 (J Strength Cond Res, **PMID 42842490**): 17 young adults, 10 weeks, one leg trained with cable hip extension and the other with hip abduction. Exercise choice changed where the gluteals grew (hip extension 9% vs 5% for gluteus maximus). It compares two exercises, not fixed against varied, so it says nothing about how long to stay. Confidence: **primary**.
  - Kassiano et al. 2022 (J Strength Cond Res 36(6):1753-1762, **PMID 35438660**): systematic review of 8 studies, 241 young men. Variation should be systematic. Redundant exercises or changing too often may hinder gains. This argues against swapping early, not for a stated number of weeks. Confidence: **primary**.
- **Position stands and reviews do not answer it.** The ACSM position stand (Currier et al., Med Sci Sports Exerc 58(4):851-872, 2026, **PMID 41843416**) reports in its abstract that equipment type, exercise complexity, set structure and time under tension did not consistently change outcomes, and that periodization did not either. It says nothing in the abstract about plateaus or how long to keep an exercise. Tsartsapakis et al. 2026 (J Funct Morphol Kinesiol 11(4), **PMID 43081354**), a narrative review for trained adults, covers exercise selection only as fatigue management in its abstract. Confidence: **primary** (abstracts only; the full texts were not read).
- **A contrary framing exists, and it is not data.** Roy 2026 (Preprints.org preprint, DOI 10.20944/preprints202602.1044.v1) argues that tendons, coordination and skill can adapt more slowly than the muscle, so alternating complementary exercises may sustain progress. The abstract reports no sample or results and gives no number of weeks. Confidence: **secondary** (non-peer-reviewed preprint), **UNCONFIRMED** as evidence.
- **Training age.** Aslam et al. 2025 (Front Physiol 16, **PMID 40551899**), a critical review, says novices gain quickly while advanced athletes plateau and need more complex stimuli. The abstract gives no window by training age. The shorter 2-to-3-week figure for advanced lifters in the bottom line of block-length-and-progression.md is still a coaching figure, **secondary**. Nothing opened this time tests a different window for advanced lifters. Confidence: **primary** for the review's claim, **UNCONFIRMED** for any window by training age.

### Q2. Principal and accessories

- **No source opened compares a window for main lifts and accessories.** The only support is coaching: block-length-and-progression.md's reading of Nippard 2025 (per-exercise lifespan) has heavy compounds kept for months up to a year and isolation lifts swapped when double progression stalls. Confidence: **primary (via transcript)**, the label that file gives it. I did not re-read the transcript this time.
- Treino already treats them apart where it matters. The same 4-Scored-Week test applies to both, but a Principal is never offered "Trocar" and never comes up by its length. When it stalls it gets only "Manter" and a hint to try another rep range (ADR-0066). A longer window for Principal would add little: the one action the app offers for it is "Manter", and one tap restarts the count.

### Q3. A window setting and ADR-0066's promise

The promise is that "Exercícios a rever" does not change during a block. In the code it holds because `exerciseRuns` (`src/modules/block-state/lib/runs.ts`) passes `exerciseWeeks` only the weeks before the current block began (`trained.firstOfLast(blockWeek - 1)`), and `stalledFor` (`src/modules/block-state/lib/stall.ts`) then reads a constant, `STALL_WINDOW`. The same constant sets `LEAST_SCORED_WEEKS` (window + 1) and the count after "Manter".

- The input weeks are frozen at block start. The window would be a second input, and if it is read live from settings, editing it mid-block would add or remove rows at once. That breaks the promise.
- ADR-0066 met the same problem for Light Weeks. A session keeps `light` on each target when it is filled, so a later rhythm edit cannot rewrite a stall already judged. The window can follow the same rule: store it on the block (or on each run) when the block starts, read it from there, and let a settings edit apply from the next block. The version migration writes 4 into stored blocks.
- Costs of a longer window: it needs window + 1 Scored Weeks to judge, so a window of 6 needs 7 and a 12-week run with two Light Weeks has 10. A window above about 8 can hardly fire inside a default 12-week run, and "Manter" would need that many weeks before the next ask.
- This is an answer from the code and the ADR, not a tested design. A setting would be a new stored key, so ADR-0006 applies (version bump), and it needs its own ADR.

### Recommendation

**Keep 4 as a fixed value. Do not make it a setting yet.** Confidence: **low to moderate**. It rests on an absence: no source opened tests any window, and the nearest newer trials stop at 10 weeks of a fixed exercise, which says nothing for or against 4 Scored Weeks. The newer work I could open (Kassiano 2025, Kassiano 2022, ACSM 2026 abstract) does not support a longer window, and does not contradict the 4-week figure. Changing the value or adding a setting would be a guess, and a longer window has the real costs listed above.

What would change this:

- A trial or review that tests weeks without progress before swapping, or follows one exercise past 12 weeks. If the user can name the newer paper they saw, check it first.
- The user's own history. Treino stores `kept` on each run, so a later study could count how often a "Manter" was followed by a new best within the next window. A high rate would argue for a longer window, a low one for 4. This is follow-up work, not done here.
- If a setting is chosen anyway, the per-block snapshot above plus a new ADR and a version bump.
