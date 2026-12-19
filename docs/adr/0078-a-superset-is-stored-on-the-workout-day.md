# A superset is stored on the Workout Day

Builds on [ADR-0077](0077-a-superset-is-stored-on-the-session.md), which stores a superset on the session and says the plan does not change. The same supersets come back every week, so the user rebuilds the same pairs on every session. The Workout Day holds them, and starting the day gives the session its own copy.

- **The key.** A Workout Day has an optional `supersets`, a list of supersets. A superset is a list of Exercise ids in the order they are done, each the `exerciseId` of one of the day's Planned Exercises. The key is left out when the day has none, and an empty list is never written. It bumps Workout Plans to version 11 ([ADR-0006](0006-a-new-stored-key-bumps-the-version.md)); a version 10 document reads forward with none.
- **The rules the check holds.** A superset has two or more Exercises, each a Planned Exercise of the day, in the day's order and next to each other: the superset is a run of consecutive Planned Exercises. An Exercise is in at most one superset. A planned Cardio is never a member, and it never sits between the members of one, so the rows of a superset stay together in the list. The check runs on a read, on every change and on a Backup merge, like the other plan rules.
- **Joining.** `Juntar com o seguinte` joins a Planned Exercise with the one right after it in the day's order. If either is in a superset it takes the other in: an Exercise already in one extends it, and two neighbouring supersets become one. It is offered only when a Planned Exercise follows with no Cardio between, and the two are not already in one superset together.
- **Leaving.** `Tirar do superset` takes the Exercise out. Taking one out of the middle splits the superset in two, and a part left with one Exercise is no superset.
- **Swap and remove.** `Trocar exercício` puts the new Exercise in the old one's place in its superset, whether it swaps on the day or on every day of the block. Removing a Planned Exercise takes it out of its superset, which keeps its other members together, and one left with a single member is dropped.
- **Copying.** `Novo bloco` copies each day with its supersets. A new plan's days have none.
- **Starting a session.** The session gets the day's supersets as ADR-0077 stores them, each member with an `offset` of 0. The session then keeps its own copy: joining or leaving in the session never changes the plan, and editing the plan never changes a session already started.
- **What a superset does not change.** The muscle counts, the sets a week and the Exercise Runs.
- **Backup.** The merge of a Backup maps the Exercise ids in a day's `supersets` like those of its rows.

## Consequences

- An older build sets version 11 plans aside instead of reading them. After the deploy, reload Treino on the phone so no page from the old build stays open.
- The start picker's preview is unchanged: it lists the day's Exercises, not their grouping.

## Considered options

- Store the members like the session does, with an `offset`. A plan has no sets done, so the offset would always be 0.
- Mark each Planned Exercise with a group id. Two keys must agree to say that two rows are together, and the neighbour rule cannot be checked on one row alone.
- Let a superset skip a Cardio between its members. The group in the list would split around the Cardio row.
