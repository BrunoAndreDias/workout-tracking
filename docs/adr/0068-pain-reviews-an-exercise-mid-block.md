# Pain reviews an Exercise mid-block

Exercises change at a block change ([ADR-0034](0034-exercises-change-at-a-block-change.md)), so an Exercise Run that comes due mid-block waits for the next block. Pain is the one exception. When an Exercise's last two sessions, counted as in [ADR-0067](0067-pain-above-5-holds-the-load.md), both have a pain score above 5, Treino → Registo lists it at once under "Exercícios a rever" as "Dor em 2 treinos seguidos", Principal included.

A lift that hurts twice in a row should not wait up to 12 weeks for a swap. One painful session can be a bad day, which the hold of ADR-0067 covers. Two in a row ask the user to act.

## Consequences

- The row offers "Trocar", the swap of an Exercise Run, with the same movement first and a new run on every day of the block that plans it. For an Exercise with a load it also offers "Baixar carga", which lowers the next Suggested Target one step. It never offers "Manter": the run's length or a stall is not the problem.
- The row goes after either action, or once a later session logs a score of 5 or less, or none.
- Only an Exercise planned in the current block gets a row. One added by hand, or dropped from the plan, still gets the hold of ADR-0067.
- While the latest session has pain above 5, the plan's row of the Exercise reads "Dor".
- The pain row stands beside the stall review of [ADR-0066](0066-an-exercise-comes-up-for-review-when-it-stalls.md) without changing it. An Exercise stalled or past its length and also painful gets both rows: the run row keeps "Manter", "Outro ângulo" first and no "Trocar" for a Principal, and the pain row keeps its own "Trocar" and "Baixar carga".
- Weeks held by pain count as any other week for an Exercise Run, and as Scored Weeks for a Stall, so a load held by pain can bring a stall at the next block change.
