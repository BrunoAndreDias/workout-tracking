# A superset is stored on the session

Amended by [ADR-0078](0078-a-superset-is-stored-on-the-workout-day.md): a Workout Day holds supersets too, and starting the day copies them here.

Amends [ADR-0061](0061-rir-is-held-per-exercise.md), which chose not to store a superset. Doing two or three Exercises in turn with no rest between them needs the app to know which Exercises go together: the Rest starts after the round instead of after every tick, and the dock offers the partner instead of the next set of the same Exercise. A button on every Exercise cannot say that.

- **The key.** A session has an optional `supersets`, a list of supersets. A superset is a list of members in the order they are done, each `{ exerciseId, offset }`. The key is left out when there is none, and an empty list is never written. It bumps Workout Sessions to version 10 ([ADR-0006](0006-a-new-stored-key-bumps-the-version.md)); a version 9 document reads forward with none.
- **The rules the check holds.** A superset has two or more members. Every member is an Exercise of the session, and an Exercise is in at most one superset. `offset` is a whole number. A Cardio is never a member, since it is not an Exercise. A superset belongs to the session: joining or leaving in a session does not change the plan.
- **A round is derived, not stored.** The sets a member has done, minus its `offset`, is how many rounds it has been ticked in (never below 0). The round in progress is one more than the fewest rounds among the members that still have a pending set. The members still to tick in it are those pending members on that fewest count, in the superset's order. The rounds of the superset run to the largest of rounds ticked plus pending sets. A member with no pending set drops out of the later rounds by itself, and an un-tick in the Exercise sheet moves the round back with no other write.
- **What `offset` is for.** It makes joining not restart a round in progress. An Exercise that joins a new superset takes the sets it has done as its `offset`, so those sets sit outside the rounds and it is asked in round 1 for the sets that are left. An Exercise that joins a superset at round `n` takes its done sets minus `n - 1`, which can be negative: it is treated as ticked in the `n - 1` rounds before it came, and asked in round `n`. An Exercise already ticked in the round stays out of it.
- **The Rest.** A tick inside a round starts no Rest. The round's last tick starts one, as long as the longest Role among the Exercises ticked in that round ([ADR-0051](0051-a-rest-takes-its-length-from-the-role-at-the-tick.md)). The tick that ends the session still starts none.
- **Joining, leaving and undoing.** Joining puts the picked Exercises into the current Exercise's superset right after it, in session order, or makes a new one of them and the current Exercise. A picked Exercise that is in another superset leaves it. Leaving, and removing an Exercise from the session, drop the member, and a superset left with one member is dropped. `Anular` after joining writes the previous list back, so the session is exactly as it was.

## Consequences

- An older build sets version 10 sessions aside instead of reading them. After the deploy, reload Treino on the phone so no page from the old build stays open.
- The merge of a Backup maps the Exercise ids in `supersets` like those of the rows.
- The chart export is unchanged: a superset is not an input to any chart.
- The current Exercise of the focus view is still kept in the page, not stored. A reload in the same tab keeps it, and the block, the round and who is still to tick come from the stored sets.

## Considered options

- Store the round and who was ticked in it. It goes wrong the moment a set is un-ticked or added in the Exercise sheet, and every writer of a set would have to keep it right.
- Store the superset in the plan only. The user can still decide on the day, from what is left of the session. ADR-0078 adds the plan's copy that a session starts from.
