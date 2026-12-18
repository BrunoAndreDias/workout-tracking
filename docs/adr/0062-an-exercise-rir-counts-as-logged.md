# An Exercise RIR covers its done sets and counts as logged for the Suggested Target

The Suggested Target reads each done set's RIR against the RIR Target it aimed at, and the hardest set decides ([ADR-0002](0002-suggested-target-follows-the-rir-table.md)). A set with no RIR logged counts as inside the target, and as the target's lower end when Epley re-works the reps at a new load ([ADR-0060](0060-isolamento-aims-at-rir-0-to-3.md)).

With RIR held per Exercise ([ADR-0061](0061-rir-is-held-per-exercise.md)), the Suggested Target reads each set's resolved RIR: its own, or else its Exercise's. An Exercise RIR given after the sets were ticked covers them too, since the user often logs the effort once the Exercise is done. A set with neither is still read as no RIR logged.

## Consequences

- The hardest set's resolved RIR decides the cause, so an Exercise RIR of 0 reads "Chegou à falha" in the change line. The logged RIR itself is not shown.
- Changing the Exercise RIR of an earlier session changes what the next suggestion reads. A session already started keeps its saved target and reason ([ADR-0038](0038-the-session-keeps-the-reason-with-the-target.md)).
- Stored sessions have no Exercise RIR, so no Suggested Target from them changes.
