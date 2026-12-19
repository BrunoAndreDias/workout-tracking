# A set no longer takes a RIR of its own

Amends [ADR-0061](0061-rir-is-held-per-exercise.md). The user rates the effort once, for the Exercise, so the RIR circle and dial on each set row asked the same question twice.

The UI no longer writes a set's own RIR: no set row has a RIR control at any width, and the Exercise RIR is the only RIR the user can set. The model is unchanged. A set that holds a RIR of its own keeps it, it still wins over the Exercise RIR, and the card, the Suggested Target and the chart export read it as before. Nothing is migrated or dropped, so the stored version stays. A done set with a RIR of its own shows it as quiet read-only text beside its reps, `RIR 1`, so a past session reads true.

## Consequences

- Changing or clearing the Exercise RIR leaves a set's own RIR in place.
- "Adicionar série" still copies kg and reps, never a RIR of its own.
- The `setSetRir` change stays in the model, so stored sessions and tests can still hold a RIR of its own; no screen sends it.
