# A Rest takes its length from the Role at the tick, and is timed from its end instant

Ticking a set done starts a Rest, and each Role rests for a different length: Principal 3:00, Secundário 2:00, Isolamento 1:30, Abs 1:00 (issue #393). A Workout Session keeps the Exercises it holds and their sets, but not the Role each Exercise had in the plan. So the Rest has to find the Role somewhere.

The Rest Timer module (`src/modules/rest-timer/`) works the Role out when the set is ticked. When the session started from a Workout Day that still exists and plans the Exercise, the Role is that Planned Exercise's. Otherwise, for a deleted day, an Exercise swapped out of the plan or one added by hand, it is the Role the Workout Plan module gives a new Exercise from its name: Abs for catalog core, Secundário for a catalog compound, Isolamento otherwise. Nothing new is stored on the session, so the Workout Sessions Store and its version stay as they are.

A running Rest is the instant it started, the instant it ends and its length, all in epoch milliseconds. What the bar shows is a function of the Rest and the current time: the seconds left are the end instant minus now, rounded up. The bar redraws on each animation frame, but never counts frames or timer ticks, so a page that the browser paused, hid or slowed still shows the right time when it draws again.

## Considered options

- Store the Role on each session Exercise when the session starts. The Rest would follow the plan as it was that day, but every Workout Sessions document would gain a key and a version ([ADR-0006](0006-a-new-stored-key-bumps-the-version.md)), and sessions saved before would still need the rule above.
- Count down with a one-second interval. Timers are throttled in a hidden tab and stopped on a locked iPhone, so the countdown would fall behind the clock.
