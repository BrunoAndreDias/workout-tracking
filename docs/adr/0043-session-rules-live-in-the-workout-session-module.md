# Session rules live in the Workout Session module, and Page Data combines the reducers

The workout reducer in `src/domain/` held every change the app accepts to plans and to sessions. It had grown to about 4,800 tokens, against the 5,000-token file limit, and it was the most-changed code in the repo. Its session half was tested only through it, and the session card worked out more of the same rules by itself.

The rules for one Workout Session now live in a deep module, `src/modules/workout-session/`. Its entry point, `sessionChange.ts`, applies one change to one session: sets, adding and removing Exercises, the session's Cardio, the Exercise Note, the session note, the feel and After-effects. It takes the Exercises and the earlier sessions as history, because adding an Exercise may name a new one and fills its sets from the latest done ones. Its tests go only through that entry point, with fixtures of their own.

A second entry point, `sessionCard.ts`, describes the session card: the rows in place order, the current Exercise, each Exercise's done count, whether it is complete, the set the RIR chips apply to and which chips are chosen or inside the RIR Target, whether each tick can be pressed, and the tally. The card only draws that description; whether an Exercise is reopened or a note open stays screen state. "Can be ticked" is one rule in the module, reps for a set and minutes for a Cardio, and both the greyed-out tick and the refused change read it.

A third entry point, `newSession.ts`, builds a new session from a Workout Day or blank: one row per Planned Exercise with the planned number of sets, pending at its Suggested Target with the target and its reason ([ADR-0038](0038-the-session-keeps-the-reason-with-the-target.md)), and the planned Cardio. It asks Suggested Target itself, from the whole workout state, so the start change the screen sends carries only the day, the date and the new id. Targets are worked out once, there, and never again.

The domain keeps the plan rules in `planReducer.ts`: plans, blocks, days, Planned Exercises, Exercise Runs, planned Cardio, the plan-wide Exercise naming and the id mapping a Backup uses. The domain still imports no module.

Page Data combines the two into the one reducer the app runs (`src/modules/page-data/lib/workouts.ts`). It owns the full list of changes, `WorkoutAction`, which screens import from Page Data. It routes a session change to the session it names, leaves every other session as the same object ([ADR-0011](0011-a-save-reuses-the-text-it-was-read-from.md)), and keeps starting and deleting a session as list actions. Its read-only rules see every change, so a session change is refused there as before.

## Considered options

- Split the reducer into two files inside `src/domain/`. It frees the file limit, but nothing enforces what reaches into the session rules, and the domain cannot import Suggested Target, which building a session needs next.
- Combine the reducers in `src/domain/`. The domain may not import a module, so it could not reach Workout Session.
- Let Workout Session take the whole workout state and route by id itself. Simpler to call, but the module would then own the session list, and its tests would arrange plans they never use.
