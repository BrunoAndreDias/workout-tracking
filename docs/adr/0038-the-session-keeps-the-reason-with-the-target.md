# The session keeps the reason with the target

A Workout Session started from a day saves each Exercise's reason (the change line and the "Última …" line) next to its Suggested Target, and the card shows only what was saved. It no longer works the reason out again from the earlier sessions, today's rep range and the saved RIR Target.

We chose this over rebuilding the reason on every render because a rebuilt reason drifts from the kg × reps beside it. It changed after the rep range of a Planned Exercise was edited, after its Workout Day was deleted (the Isolamento range took over) and after a done set in an earlier session was fixed. The target is a suggestion fixed at the start, so what the app said and why is saved as it was.

## Consequences

- The reason is an optional text on the session's Exercise. It is left out of the document when there is none, never stored empty or as `undefined` ([ADR-0006](0006-a-new-stored-key-bumps-the-version.md)).
- The stored sessions version went from 4 to 5. A session of version 4 or older loads with no reason, and the card shows none. An older session is never given a reason the app did not save. A Backup made before the change restores into version 5.
- Editing a set's kg or reps never changes the saved reason, and editing earlier sessions never updates a session already started.
- An Exercise added to a session by hand copies the last done sets, has no target and no reason.
- The reason's wording and the progression rules stay as in [ADR-0001](0001-rir-targets-per-role.md), [ADR-0002](0002-suggested-target-follows-the-rir-table.md), [ADR-0003](0003-load-step.md) and [ADR-0007](0007-kg-to-two-decimals.md).
- The saved text is the change line, a newline, then the last-session line ("Última 60 kg × 8"). The card adds the rep range and the RIR Target from the plan and target saved at the start. A text with no newline was saved before this and shows whole as the change line.
