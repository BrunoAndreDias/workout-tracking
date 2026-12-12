# The Workout Session module reads and writes the Workout Sessions document

The reader for the stored Workout Sessions document sat in `src/domain/workoutStorage.ts`, beside the Exercises reader, while the session rules it repeats live in the Workout Session module ([ADR-0043](0043-session-rules-live-in-the-workout-session-module.md)). Its tests were spread over five files in the domain and in Storage.

The reader and its stored versions, 1 to 6, now live in `src/modules/workout-session/`, behind one entry point, `sessionsDocument.ts`, named like the plan module's `plansDocument.ts` ([ADR-0045](0045-plan-rules-live-in-the-workout-plan-module.md)). It exports `parseWorkoutSessions`, `sessionsToDoc` and `WORKOUT_SESSIONS_SCHEMA_VERSION`, and Storage's Store for `workoutSessions` reads and writes through them. The stored format does not change and the version stays 6. The tests for reading sessions live in the module and go through that entry point only. Storage keeps the tests about what it does with the text: the copies it keeps aside, migration and the save.

The domain keeps the Exercises reader and the list helpers the readers share, and it still imports no module. So the `storedSessions` test fixture, which needs the current session version, moves from `src/domain/workoutFixtures.ts` to the module's `testing.ts` entry point ([ADR-0050](0050-shared-test-fakes-live-in-a-testing-entry-point.md)).

The first step only moved the reader. The second step (#410) gives the reader and the session changes one check, as ADR-0045 did for plans. The reader now checks only each value's shape: a set's done state, a target's keys, a note, a date. It then runs the module's check on every session: kg, reps and RIR ranges, a target in range with an upward RIR range, one row per Exercise, After-effects that fit and one per date and Exercise, a Cardio among the rows with minutes in range, and unique session ids. A session change runs the same check on its result and is refused naming the rule, so the changes no longer check kg, reps, RIR, Cardio minutes or After-effect fit on their own. `readWorkoutSessions` returns the sessions or the rule the document broke, a shape fault included; `parseWorkoutSessions` keeps returning the sessions or null for Storage. A change now refuses kg that round up past 9999, which it used to save and the reader then refused. A blank After-effect on a date that does not fit is unchanged rather than refused, since it adds nothing.

## Considered options

- Leave the reader in the domain until the one check is built. The move and the merging of the rules would then land in one change, which is harder to review.
- Move the Exercises reader too. It belongs to the Exercise identity work, and the Material work touches the same documents.
