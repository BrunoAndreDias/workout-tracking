# Plan rules live in the Workout Plan module, and one check decides a refused change and a refused document

[ADR-0043](0043-session-rules-live-in-the-workout-session-module.md) moved the session rules into Workout Session and left the plan rules in the domain. Each plan rule was then written twice. The plan reducer refused a change that broke it, and the plans document reader refused a stored document that broke it. A test kept the two copies agreeing on a few rules, and nothing kept them agreeing on the rest. So the app could save Workout Plans that its own reader refused. The next load then refused the whole Workout Plans document, and the user saw no plan until someone repaired it. Issue #353 found one way in: `syncRuns` dropped a planned Exercise that had no Exercise Run, and the reader refuses a block whose runs differ from its Planned Exercises.

The plan rules now live in a deep module, `src/modules/workout-plan/`. It holds the plan reducer, the plan half of the document reader and writer, Exercise Runs upkeep, planned Cardio, the split template builder and the Exercise-id mapping a Backup merge needs. The domain keeps the Split and Role definitions, the Exercises document, the types and the field validators, and it still imports no module.

The module has one check that decides whether a set of Workout Plans would read. It covers every invariant the reader enforces:

- plan ids are unique, and block ids are unique across every plan;
- day ids are unique across every plan, as block ids are, so the day id a Workout Session keeps names one day;
- each plan has at least one block, and each block has its split's days;
- each block's Exercise Runs match its Planned Exercises;
- an Exercise appears at most once in a day;
- sets, rep ranges, block weeks, run weeks and planned Cardio minutes are in range, and a planned Cardio sits among its day's rows;
- plan, block and day names are not blank;
- the active plan exists, or is none when there are no plans;
- a cycle start names a block of its plan.

Reading the plans document parses the shape of each value, repairs blank names ([ADR-0026](0026-the-reducer-owns-a-name-and-a-stored-blank-name-loads.md)), and then runs the check. Applying a plan change runs the same check on the result. A change whose result would not read is refused, and the caller keeps the plans and Exercises it had. The few checks left inside a change refuse only what the whole check would refuse, such as removing a plan's only block, which the plan type cannot hold. The one other refusal is a new Exercise id that is already taken, a rule of the Exercises document.

The plan change entry point takes the plans and Exercises together and returns `accepted` with the new ones, `unchanged` when the change left them as they were, or `refused` with a reason: the change's type and the rule it broke. Page Data writes one `console.error` for each refused plan change, naming the change and the rule, and keeps its state. The user sees nothing new on screen. The browser checks fail on any console error nobody expected, so a screen that sends a change the module refuses fails a check. The number fields that send plan changes ignore a value outside the rule's range, so typing cannot send one. Weeks take 1 to 52, and sets, reps and Cardio minutes take 1 to 9999. The e2e driver reads seeded Workout Plans through the plans document entry point, so a seed whose plans would not read fails at seeding.

Day ids used to be unique only within a plan, though GLOSSARY.md already said they were unique across every plan. The reader now refuses a document in which two plans share a day id. A plan change never made one: a new block's day ids start with the block's id, and block ids were already unique across every plan. Only a Backup merge could, which the next paragraph closes.

A Backup merge adds the file's plans through the module's third entry point, plans merge. It takes the current plans, the file's plans and the Exercise-id mapping the merge worked out, adds the plans whose ids are new with their Exercise ids mapped, and runs the same check. When the combined plans would not read, for example because a file's block or day reuses an id the user already has, the merge refuses the whole file and writes no Store. The import panel then shows `Não foi possível juntar: os planos de treino do ficheiro entram em conflito com os teus. Não foi alterado nada.`, next to the refusal for two Exercises that would become one ([ADR-0013](0013-a-merge-refuses-two-exercises-that-become-one.md)). Before, such a merge saved plans that the next load refused whole.

## Considered options

- Make `syncRuns` throw when a planned Exercise has no run, as #353 suggested. It covers one rule, and a reducer bug would show the crash page.
- Keep the two copies of the rules and add a property test over every plan change. The test finds a disagreement only for the changes and fixtures it tries, and a new rule still has to be written twice.
- Refuse a change silently, as the reducer did. A tap that does nothing leaves no trace of why, and the browser checks cannot notice a screen that sends a refused change.
