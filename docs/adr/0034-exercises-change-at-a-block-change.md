# Exercises change at a block change

A new Training Block lasts 8 training weeks by default, not the 6 that `docs/research/block-length-and-progression.md` suggests. Accessories run 8 weeks, so with 6-week blocks an accessory came up for review two weeks into the next block. Swapping an Exercise belongs at a block change, so the block matches the run. 8 weeks is still inside the research's 4 to 8 weeks between deloads.

A run's length stays in weeks, but it comes due only at a block change, counting the weeks it ran before the current block began. An Exercise added mid-block, or a block of another length, then waits for the next block change instead of asking for a swap partway through. Counting runs in blocks was the other option. It needed a storage migration, and a 1-week deload block would have used up a whole run.

## Amended: blocks default to 12 weeks

Since light weeks come round inside a block ([ADR-0064](0064-light-weeks-come-round-on-a-rhythm-inside-a-block.md)), a new block lasts 12 training weeks with a Light Week every 6th, and a block's length no longer sets how often the user deloads. Runs stay at 8 weeks. An 8-week run started in week 1 reaches its length mid-block, reads "troca no próximo bloco" from week 9, and comes due at week 13, the next block change.

## Amended: a stall is the review trigger

[ADR-0066](0066-an-exercise-comes-up-for-review-when-it-stalls.md) makes a stall the reason to review an Exercise, still only at a block change, and keeps the run length as the fallback. Accessory runs now default to 12 weeks, so a run started in week 1 runs the whole block. It comes up at week 13 either way: as "Estagnado" if it stalled, or by its length if it still progresses.

## Amended: pain reviews an Exercise mid-block

An Exercise whose last two sessions both have a pain score above 5 comes up in "Exercícios a rever" at once, mid-block, Principal included ([ADR-0068](0068-pain-reviews-an-exercise-mid-block.md)). Runs still come due only at a block change.
