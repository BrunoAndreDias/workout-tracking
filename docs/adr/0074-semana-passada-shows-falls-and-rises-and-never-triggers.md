# Semana passada shows falls and rises and never triggers

Treino → Registo always shows the last finished training week as a panel, "Semana passada". It is a reading aid: it never starts a light week, raises an alert or suggests a swap. The user reads the numbers and decides.

- **A Queda (fall)** is an Exercise's best Estimated 1RM that week at least 5% below its previous Scored Week. 4.9% is "igual". The 5% is the threshold the user chose; no source tests it. **A rise** is any increase, as a Stall counts progress ([ADR-0066](0066-an-exercise-comes-up-for-review-when-it-stalls.md)).
- **Bodyweight.** An Exercise with a done set without load is read as the Stall reads it: by load first, then reps plus RIR. A fall is a lower load, or the same load with reps plus RIR at least 5% and at least 1 rep lower. Its row reads "−2 reps" or "−5 kg", not a percent.
- **Drops the plan caused are not falls.** A session keeps the target it started from, and `lowerLoad` after "Baixar carga" ([ADR-0038](0038-the-session-keeps-the-reason-with-the-target.md)). When the week's sessions started from a lower load or a different RIR Target than the week before, the Exercise shows as "carga baixada" and does not count as a fall. That covers "Baixar carga", the drop after two sessions below the range and a new Nível. No new data is stored for it.
- **Left out.** An Exercise with no previous Scored Week, and an Exercise that was light that week. A week where every Exercise was light reads "Semana leve: sem comparação". Exercises of the current block only.
- **No trigger.** The light-week action and "Trocar" sit beside the numbers but nothing happens until the user taps. The rate of real weeks with 5% dips could not be checked, since agents never read the user's data, so nothing depends on it.

## Considered options

- Suggest a light week when several Exercises fall. The user would then act on a rule nobody validated. The panel shows the numbers and leaves the call to them.
- Compare against the same weekday's session. Weeks hold different days, so a week's best per Exercise is the unit the Stall already uses.
