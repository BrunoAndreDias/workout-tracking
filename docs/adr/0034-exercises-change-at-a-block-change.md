# Exercises change at a block change

A new Training Block lasts 8 training weeks by default, not the 6 that `docs/research/block-length-and-progression.md` suggests. Accessories run 8 weeks, so with 6-week blocks an accessory came up for review two weeks into the next block. Swapping an Exercise belongs at a block change, so the block matches the run. 8 weeks is still inside the research's 4 to 8 weeks between deloads.

A run's length stays in weeks, but it comes due only at a block change, counting the weeks it ran before the current block began. An Exercise added mid-block, or a block of another length, then waits for the next block change instead of asking for a swap partway through. Counting runs in blocks was the other option. It needed a storage migration, and a 1-week deload block would have used up a whole run.
