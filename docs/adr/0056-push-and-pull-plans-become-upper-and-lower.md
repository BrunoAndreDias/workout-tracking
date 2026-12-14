# Push and Pull plans become Upper and Lower

The 3-day Training Split was Push, Pull and Full body. It is now Upper, Lower and Full body, and its id is `ulf` instead of `ppf`. Workout Plans version 7 stores it. The app has one user, who already keeps plans, so a version 5 or 6 document is read forward instead of being put aside as ADR-0037 did for version 4.

In every block of a 3-day plan stored before version 7, the Push day becomes Upper and the Pull day becomes Lower, each filled from the template as a new plan's days are: its Exercises, Roles, 3 sets and the Role's reps. Whatever those two days held is dropped, the user's swaps and set counts included. Full body stays as it was. Each day keeps its id, so a session started from Push still finds its day, and each day keeps its planned Cardio. The 4-day split is untouched.

## Why the conversion crosses Stores

A plan names its Exercises by id, and the Exercises Store holds their names. The template names catalog Exercises, such as Leg Press, that the user may not have yet, so the conversion adds them to the Exercises Store. It runs once every Store is read and their references check out (ADR-0054), wherever the Stores are read together: when the app opens, when a Backup is parsed, and in the chart export. Each Store is still parsed on its own; a version 6 plans document alone reads with the split `ulf` and its days still named Push and Pull.

An Exercise the user already has under the template's name, ignoring case, is used. A missing one gets the id `upper-lower-<catalog id>`, or the next free `-2`, `-3`, so two browsers that convert the same document add the same Exercises.

## Consequences

- Opening the app saves the converted plans at version 7, and the Exercises Store when Exercises were added, keeping each old text under `:migrated:` first. The Exercises Store is saved before the plans, and when the storage refuses it the plans are not saved either, so a stored plan never names an Exercise its Store lacks. The page keeps each Store it could not save and tries it again at the next save, and it never saves the plans or the sessions in a save whose Exercises write failed. Only the plans and the sessions wait for the Exercises: Material and Settings still save, at the start as after a change. The next start converts again.
- Exercise Runs follow the new days, as after a swap. An Exercise the block already planned, such as the bench press of Full body, keeps its run. An Exercise new to the block starts a run at its Role's length, counted from 2026-12-13, the day this shipped. Runs of the Exercises dropped from the block end.
- A logged session keeps the day name it saved, such as "Push". A session saved before sessions kept a day name reads the plan as it stands, so it now reads "Upper".
- A Backup with version 5 or 6 plans is converted the same way before it is applied.

## Considered options

- Keep `ppf` as the id and change only the template. Stored plans would keep their Push and Pull days, and the id would name a split the app no longer has.
- Rename the days and keep what they held. The user asked for the template's Upper and Lower days, and a Pull day renamed Lower would hold no leg work.
