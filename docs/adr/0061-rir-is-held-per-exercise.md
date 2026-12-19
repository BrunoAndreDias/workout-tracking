# RIR is held per Exercise, and a set has one only by exception

Amended by [ADR-0073](0073-a-set-no-longer-takes-a-rir-of-its-own.md): the UI no longer writes a set's own RIR; the model still reads one.

Amended by [ADR-0077](0077-a-superset-is-stored-on-the-session.md): a superset is now stored on the session.

Before this, RIR lived only on the Logged Set, and the session card offered RIR chips only for the first Exercise with a pending set, aimed at its first pending set. In a superset of three Exercises done in turn, the second and third got no chips until the first was complete, and an Exercise done at one effort took a pick per set.

Each session Exercise now holds one optional RIR, the Exercise RIR. It counts as the RIR of every set of that Exercise that has none of its own, done sets included. A set keeps its own RIR only when the user gives it one, and its own wins over the Exercise's. Every reader asks for the resolved RIR, the set's own or else the Exercise's. Every open Exercise shows a RIR button, so a superset needs no grouping concept: superset is not a stored concept.

The Exercise RIR is a new key, `rir` on the session Exercise, left out when there is none. It bumps stored sessions to version 8, so a build from before refuses the document instead of saving it back without the key ([ADR-0006](0006-a-new-stored-key-bumps-the-version.md)). A session saved at version 7 or older loads unchanged: each set's RIR is its own, and no Exercise has one. Nothing stored is rewritten.

## Consequences

- "Adicionar série" copies the last set's kg and reps, not a RIR of its own, so the new set reads the Exercise RIR.
- Clearing the Exercise RIR leaves every set's own RIR in place.
- A set's removal confirmation names only its own RIR.
- The chart export writes each set's resolved RIR, with the same schema.
- Picking a RIR no longer fills the next pending set.

## Considered options

- Keep RIR on the set and let the chips target any Exercise. It still takes a pick per set for an Exercise done at one effort.
- Store a superset or group in the plan. The button on every Exercise covers supersets without a new concept in the plan or the session.
