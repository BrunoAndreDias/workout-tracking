# An Exercise swaps on every day, from the panel and from the plan

Amends [ADR-0034](0034-exercises-change-at-a-block-change.md) and [ADR-0066](0066-an-exercise-comes-up-for-review-when-it-stalls.md).

ADR-0034 put swaps at a block change, and ADR-0066 reached them from "Exercícios a rever". The plan's "Trocar exercício" swapped one Workout Day only, while many Exercises are planned on two days of the template splits, so a boredom swap left the other day on the old lift.

- **The panel swaps at any time.** Each row of Semana passada ([ADR-0074](0074-semana-passada-shows-falls-and-rises-and-never-triggers.md)), fall or rise, has "Trocar". It swaps the Exercise on every day of the block that plans it, starts a new Exercise Run and lists "Outro ângulo" first, the same change as "Trocar" in the review list (`swapExerciseRun`). The Principal Exercises that ADR-0066 keeps out of the stall list are offered here, because the user chose the row.
- **The plan asks when it matters.** "Trocar exercício" on a Planned Exercise that is on more than one day of the block asks "Só em <dia>" or "Em todos os dias (N)". "Só em" keeps the old one-day behaviour. "Em todos" does the panel's swap. An Exercise on one day sees no question.
- **Reviews still happen at a block change.** The stall and length reviews are unchanged. Only the ways to swap grew.
