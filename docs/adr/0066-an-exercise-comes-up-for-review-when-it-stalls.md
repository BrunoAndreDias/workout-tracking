# An Exercise comes up for review when it stalls

Amends [ADR-0034](0034-exercises-change-at-a-block-change.md).

An Exercise Run's length was the only reason to review an Exercise. Every accessory was stored with an 8-week run and came up under "Exercícios a rever" at the first block change after 8 weeks, even while it still progressed. Nothing looked at whether it had stopped progressing.

A stall is now the review trigger, and the run length is the fallback. Reviews still happen only at a block change, as ADR-0034 set.

- **The stall rule.** A Scored Week is a training week of the run, not light, scored by the best Estimated 1RM of the Exercise's done sets that week. A run stalls when none of its last 4 Scored Weeks beats the best Scored Week before them, and any rise counts. It needs 5 Scored Weeks to be judged. Only weeks before the current block began count, so the list does not change during the block.
- **The fallback.** A progressing run is listed once it reaches its length, as "Há N semanas". A new accessory run lasts 12 weeks, one default block, in place of 8. Workout Plans version 9 reads a run stored at exactly 8 weeks as 12. The app could not tell a default 8 from one the user chose, and 8 was the default for every accessory. Other lengths and "sem limite" stay.
- **"Manter" replaces "Mais 4 semanas".** It stores the day it was tapped on the run, as the optional key `kept`, which is part of the version 9 bump ([ADR-0006](0006-a-new-stored-key-bumps-the-version.md)). A stall is listed again once 4 Scored Weeks since that day bring no new best over the best before them. The length counts again from that day. "Trocar" starts a new run without the key. The restart at 52 weeks went with "Mais 4 semanas".
- **Principal.** An Exercise that is Principal on any day of the block is never offered "Trocar" and never comes up by its length. When it stalls it is listed with the hint "Principal estagnado: experimenta outra gama de repetições" and only "Manter".
- **Light Weeks come from the session's mark.** Block State works out which weeks are light from the plan's current rhythm ([ADR-0064](0064-light-weeks-come-round-on-a-rhythm-inside-a-block.md)). Editing the rhythm moves past Light Weeks, and a stall read that way would appear or go away with the edit. A session started in a Light Week keeps `light` on each target it fills, so the stall reads the week from the sessions instead. A session that kept no target counts as not light. Old sessions are not given marks.
- **Bodyweight.** An Exercise with a done set without load has no Estimated 1RM. It is scored by load first, with bodyweight as 0 kg ([ADR-0058](0058-bodyweight-counts-as-0-kg.md)), then by reps plus RIR at that load. Any heavier load beats any rep count at a lighter one, so going from bodyweight to +1 kg, the Suggested Target's step past the range, is progress.
- **Swap order.** "Trocar" in the review list shows first, under "Outro ângulo", the catalog Exercises of another movement pattern that share a body-map Alvo region with the stalled one. Then it shows the same pattern, then the rest. An Exercise the user created has no catalog entry and keeps the usual order. Swaps from the plan and from a session still show "Mesmo movimento" first.

## Why 12 weeks, not 24

The issue asked for 24 weeks. No source supports it. Trials kept exercises fixed for 8 to 12 weeks and growth continued: Baz-Valle 2019, Kassiano 2025 and Fonseca 2014. Nothing studied a longer span (`docs/research/stall-window.md`). Any length from 8 to 12 reviews an Exercise that starts with a 12-week block at the same block change, week 13. 12 matches the default block and uses the whole evidence range.

## Why 4 weeks

No trial tests a stall window. Coaching sources use about 2 to 4 weeks, most often 3 to 4. Four Scored Weeks leave out light weeks, so with a Light Week every 6th week they span 4 to 5 calendar weeks.

## Consequences

- The first block change after the deploy may list several Exercises at once, since some accessories may have stalled long ago. Agents never read the user's data, so how many is unknown.
- An older build sets version 9 plans aside instead of reading them. After the deploy, reload the app on the phone so no page from the old build stays open. Rollback is a restore from the `:migrated:` copy or a Backup.
- A week counts only for the Exercise's own done sets, so a run with gaps takes longer to judge.

## Considered options

- Read Light Weeks from the plan's rhythm, as the rest of Block State does. A rhythm edit would rewrite stalls already judged.
- Compare the last session with the one 4 weeks before, or fit a trend. One noisy session would decide, and a trend needs more weeks than an accessory runs.
- Keep "Mais 4 semanas" beside "Manter". It kept an Exercise only until the next block change, and the stall rule already decides when to ask again.
