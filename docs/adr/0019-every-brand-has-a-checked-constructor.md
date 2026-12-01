# Every brand has a checked constructor

The ids and dates in `src/domain/types.ts` are branded strings, so an `ExerciseId` cannot pass for a `WorkoutPlanId`. Nothing that made a brand checked it: the storage parsers narrowed with `isId`, which only said "a string", and cast to the brand afterwards; `newId<T extends string>` minted any string type; times and derived ids were template literals cast to the brand. The reducers then re-checked values that were already typed, and tests cast invalid values to reach those checks.

Each id and time brand now has one guard, built with `brandGuard` (`src/domain/brands.ts`): `isExerciseId`, `isWorkoutPlanId`, `isWorkoutDayId`, `isWorkoutBlockId`, `isWorkoutSessionId` and `isGymId` in `src/domain/ids.ts`, `isCustomEquipmentId` in `equipment.ts` (own Material ids start with `mat:`, so they never collide with a built-in id), and the `LocalDateTime` and `Time` guards in `notes.ts`. The storage parsers narrow with them, so they read exactly the input they read before and need no cast. A value the code builds itself, such as a fresh id, a template day id or a time on a date, goes through `mint`, which throws an `Error` when the text does not fit, because that is a bug rather than bad input. `newId` takes the guard of the brand it mints, and only id brands. `parseTime` reads HH:MM and rejects anything else instead of clamping it; the caller decides what a bad time means. `IsoDate` keeps its own checked constructor, `parseIsoDate` in `dates.ts`, which still casts inside that file.

The UI parses select values with the same guards before it dispatches them, so a reducer no longer re-checks the type of an id or a Role. It still checks what the type cannot say: whether an id is already taken, whether Material is on a list, and the ranges of sets, reps and weeks.

## Considered options

- A schema library that parses the stored documents into branded types at the storage edge. The domain stays free of dependencies, and each guard is a line or two.
- Ids as plain strings. That loses the type error when one kind of id is passed for another.
