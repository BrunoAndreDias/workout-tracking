# The selected Workout Day is the one longest without a done set

The Workout Day the start picker selects is the one of the current Training Block whose place has gone longest without a Workout Session with a done set, as of the picker's date. A day never trained counts as longest, and on a tie the earlier day in the block comes first. It replaces the rule that ranked the day after the latest session's day as next.

A plan has no correct order. The rotation made one day "next" and every other start feel like going off plan, and it counted a session with no done set, so starting a day and leaving at once moved the rotation. Longest-without is what the user would pick by hand, it follows the days actually trained when the order changes, and a session with no done set trains nothing, so it counts for nothing, as it already does for the training weeks and the Suggested Target.

## Consequences

- Days are counted by their place in the block, across the active plan's blocks, so the count carries into a new block. A Treino livre and a session of another plan count for none.
- Block State holds the rule and each day's days since, and every screen reads them from there: the start picker on Início and Registo shows every day as an equal button with `hoje`, `ontem`, `há N dias` or `ainda não`, none marked next.
- A session after the picker's date is ignored, so a past date counts from that date.
- No stored data changes.
