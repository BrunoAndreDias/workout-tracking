# Bodyweight counts as 0 kg

A bodyweight Exercise's Suggested Target treats its load as 0 kg. Past the top of the rep range it steps to the first added load, the first band's step, 1 kg by default ([ADR-0071](0071-load-steps-are-bands-the-user-sets.md)), and its reps there are the bottom of the range, which is what Epley gives from a 0 kg load. Before, it moved only its reps and stayed at the top of the range for good once it passed it.

We chose this over asking for the user's bodyweight, which would give a real Epley estimate at the new load, because Treino does not keep it and asking for it adds a Setting the rest of the app never uses. Starting the added load at the bottom of the range is the cautious end of that estimate.

## Consequences

- Below the bottom of the range a bodyweight Exercise stays at bodyweight with its reps kept in the range. Treino never suggests an assisted or negative load.
- Coming down from an added load stops at the smallest positive load, never back to bodyweight.
- An Exercise whose last set had a kg typed, however small, steps and re-estimates like any load.
