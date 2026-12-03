# Every brand has a checked constructor

The ids and dates in `src/domain/types.ts` are branded strings, so an `ExerciseId` cannot pass for a `WorkoutPlanId`. Nothing that made a brand checked it: the storage parsers narrowed with a guard that only said "a string" and cast to the brand afterwards, `newId` minted any string type, and times and derived ids were template literals cast to the brand. The reducers then re-checked values that were already typed, and tests cast invalid values to reach those checks.

Each id and time brand now has one guard, built with `brandGuard` (`src/domain/brands.ts`). The storage parsers narrow with it, so they need no cast. A value the code builds itself, such as a fresh id or a time on a date, goes through `mint`, which throws an `Error` when the text does not fit, because that is a bug rather than bad input. `IsoDate` keeps its own checked constructor, `parseIsoDate` in `src/domain/dates.ts`, the one file allowed to cast to a brand.

The UI parses select values with the same guards before it dispatches them, so a reducer no longer re-checks the type of an id or a Role. It still checks what the type cannot say: whether an id is already taken, whether Material is on a list, and the ranges of sets, reps and weeks.

Tests build brands through `src/domain/workoutFixtures.ts`, which calls the checked constructors, so an impossible fixture such as `date('2026-02-30')` fails instead of passing on data the app could never hold. The `treino-brands/no-brand-casts` oxlint rule keeps casts out, in tests and app code alike. A guard that refuses a value is tested by passing the plain string to the guard.

## Considered options

- A schema library that parses the stored documents into branded types at the storage edge. The domain stays free of dependencies, and each guard is a line or two.
- Ids as plain strings. That loses the type error when one kind of id is passed for another.
