# Plan rules live in the Workout Plan module, and one check decides a refused change and a refused document

[ADR-0043](0043-session-rules-live-in-the-workout-session-module.md) moved the session rules into Workout Session and left the plan rules in the domain. Each plan rule was then written twice. The plan reducer refused a change that broke it, and the plans document reader refused a stored document that broke it. A test kept the two copies agreeing on a few rules, and nothing kept them agreeing on the rest. So the app could save Workout Plans that its own reader refused. The next load then refused the whole Workout Plans document, and the user saw no plan until someone repaired it. Issue #353 found one way in: `syncRuns` dropped a planned Exercise that had no Exercise Run, and the reader refuses a block whose runs differ from its Planned Exercises.

The plan rules now live in a deep module, `src/modules/workout-plan/`. It holds the plan reducer, the plan half of the document reader and writer, Exercise Runs upkeep, planned Cardio, the split template builder and the Exercise-id mapping a Backup merge needs. The domain keeps the Split and Role definitions, the Exercises document, the types and the field validators, and it still imports no module.

The module has one check that decides whether a set of Workout Plans would read. It covers every invariant the reader enforces:

- plan ids are unique, and block ids are unique across every plan;
- day ids are unique in a plan;
- each plan has at least one block, and each block has its split's days;
- each block's Exercise Runs match its Planned Exercises;
- an Exercise appears at most once in a day;
- sets, rep ranges, block weeks, run weeks and planned Cardio minutes are in range, and a planned Cardio sits among its day's rows;
- plan, block and day names are not blank;
- the active plan exists, or is none when there are no plans;
- a cycle start names a block of its plan.

Reading the plans document parses the shape of each value, repairs blank names ([ADR-0026](0026-the-reducer-owns-a-name-and-a-stored-blank-name-loads.md)), and then runs the check. Applying a plan change runs the same check on the result. A change whose result would not read is refused, and the plans and Exercises come back as the same objects. The few checks left inside a change refuse only what the whole check would refuse, such as removing a plan's only block, which the plan type cannot hold. The one other refusal is a new Exercise id that is already taken, a rule of the Exercises document.

The plan change entry point returns `accepted` with the new plans and Exercises, or `refused` with the unchanged ones and a reason: the change's type and the rule it broke. Page Data writes one `console.error` for each refused plan change, naming the change and the rule, and keeps its state. The user sees nothing new on screen. The browser checks fail on any console error nobody expected, so a screen that sends a change the module refuses fails a check.

## Considered options

- Make `syncRuns` throw when a planned Exercise has no run, as #353 suggested. It covers one rule, and a reducer bug would show the crash page.
- Keep the two copies of the rules and add a property test over every plan change. The test finds a disagreement only for the changes and fixtures it tries, and a new rule still has to be written twice.
- Refuse a change silently, as the reducer did. A tap that does nothing leaves no trace of why, and the browser checks cannot notice a screen that sends a refused change.
