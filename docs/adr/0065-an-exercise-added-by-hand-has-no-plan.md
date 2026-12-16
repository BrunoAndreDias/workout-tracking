# An Exercise added by hand has no plan

Amends [ADR-0057](0057-a-session-answers-for-its-role-and-day-name.md).

ADR-0057 let a session Exercise with no kept plan read the Planned Exercise as its day stands now. That was meant for sessions saved before version 7, which kept no plan at all. A later session also has Exercises with no kept plan: the ones added by hand. Once the user added such an Exercise to the day, the old session took the day's Role. The chart database, the card's `Plano` line and RIR target, and the Rest then changed for a session already logged.

The session answers for what it was planned with, so editing the plan never rewrites its history. The Workout Session module now tells a session's origin apart when it reads one:

- A session with no Workout Day is free. Its Exercises have no plan.
- A session that kept its day name kept the plan of every Exercise it started with. An Exercise without a kept plan was added by hand and has no plan, even once its day plans it.
- A session with a Workout Day and no day name was saved before version 7. Only its Exercises read the day as it stands now.

Nothing new is stored. Every session started from a day since version 7 keeps its day name, so the day name alone tells the two kinds of planned session apart.

## Consequences

- An Exercise added by hand shows no `Plano` line, aims at no Role's RIR Target, rests by its starting Role, and has no Role in the chart database.
- Removing a planned Exercise from a session and adding it back makes it added by hand. It loses its `Plano` line and its RIR target, and its Rest takes the starting Role.
- The chart database is rebuilt from the sessions, so past sessions with such an Exercise lose the Role they took from the day.

## Considered options

- Keep the fallback for every Exercise with no kept plan. The session's history changes whenever the plan does.
- Store an explicit origin on each session and Exercise. It needs a version bump and a migration, and the day name already tells the cases apart.
