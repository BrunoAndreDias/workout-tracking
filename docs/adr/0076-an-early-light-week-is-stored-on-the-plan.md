# An early light week is stored on the plan

Amends [ADR-0064](0064-light-weeks-come-round-on-a-rhythm-inside-a-block.md).

ADR-0064 worked every Light Week out from the block's rhythm and listed "store each Light Week as it happens" as a rejected option, noting that an early deload is where a stored marker belongs. Nothing showed the user that performance had dropped across lifts, so they had no way to respond except by waiting for the rhythm. The Semana passada panel ([ADR-0074](0074-semana-passada-shows-falls-and-rises-and-never-triggers.md)) now lets the user start a light week from the numbers.

- **The key.** A plan has an optional `earlyLight`, a list of `{ from, exerciseIds }`. `from` is a Monday, and the week lands on the first training week from that Monday on: this week when it holds no done set, else the next training week, through weeks without training. `exerciseIds` names the Exercises that go light, or is `null` for the whole week. The key is left out when there is none and bumps Workout Plans to version 10 ([ADR-0006](0006-a-new-stored-key-bumps-the-version.md)). A version 9 document reads forward with none.
- **Some Exercises or all.** The ticked Exercises start with two thirds of their sets and 2 more RIR, the Light Week rules of ADR-0064. The rest train as planned. Block State answers lightness per Exercise, and session start, the start preview, the chart export, the plan editor, the block lines and the session card all read it there.
- **A whole early week restarts the rhythm.** When every Exercise is ticked, the block's count starts again from that week: with a Light Week every 6th and week 4 made light, week 10 is light and week 12 is not. A partial week leaves the rhythm alone. A restart that would land past the block's end leaves that block with no more Light Weeks, and the next block counts from its week 1, as before. A rhythm of every week is unchanged.
- **Cancelling and keeping.** An early light week can be cancelled until its week holds a done set. Every early light week stays stored, so past charts stay right, and one not yet started survives "Começar aqui". A swap of an Exercise on every day moves its name in the weeks that list it.
- **The stall still reads each session's mark.** A session started in an early light week keeps `light` on the targets it fills, exactly as in a rhythm week ([ADR-0066](0066-an-exercise-comes-up-for-review-when-it-stalls.md)), so only the lightened Exercises lose that Scored Week.

## Consequences

- An older build sets version 10 plans aside instead of reading them. After the deploy, reload Treino on the phone so no page from the old build stays open.
- Editing a block's rhythm moves rhythm weeks but not early ones, which are marked by their own date.
- A week chosen for a block whose cycle is later restarted keeps its date. If its week falls before the new start it plays no part.
