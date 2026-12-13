# A Rest takes its length from the Role at the tick, and is timed from its end instant

The Role part of this decision is superseded by [ADR-0057](0057-a-session-answers-for-its-role-and-day-name.md): a Rest now takes the Role the session Exercise kept at its start. The timing and the device value below still hold.

Ticking a set done starts a Rest, and each Role rests for a different length: Principal 3:00, Secundário 2:00, Isolamento 1:30, Abs 1:00 (issue #393). A Workout Session keeps the Exercises it holds and their sets, but not the Role each Exercise had in the plan. So the Rest has to find the Role somewhere.

The Rest Timer module (`src/modules/rest-timer/`) works the Role out when the set is ticked. When the session started from a Workout Day that still exists and plans the Exercise, the Role is that Planned Exercise's. Otherwise, for a deleted day, an Exercise swapped out of the plan or one added by hand, it is the Role the Workout Plan module gives a new Exercise from its name: Abs for catalog core, Secundário for a catalog compound, Isolamento otherwise. Nothing new is stored on the session, so the Workout Sessions Store and its version stay as they are.

A running Rest is the instant it started, the instant it ends and its length, all in epoch milliseconds. What the bar shows is a function of the Rest and the current time: the seconds left are the end instant minus now, rounded up. The bar redraws on each animation frame, but never counts frames or timer ticks, so a page that the browser paused, hid or slowed still shows the right time when it draws again.

The running Rest is kept in the device value `workout-tracking:rest`, so it survives a reload, including iOS closing the home-screen app. It is device-local: never a Store, never synced and never in a Backup. It follows the device bookkeeping rules of [ADR-0015](0015-device-bookkeeping-follows-the-version-rule.md). A Rest read back as the page starts is shown from its end instant like any other: still counting, ended with no beep, or not at all once its ended window has passed. The app clears the value when the Rest goes: by Saltar, a cancel, the end of its ended window on any tab, or the removal of its session or Exercise.

## Considered options

- Store the Role on each session Exercise when the session starts. The Rest would follow the plan as it was that day, but every Workout Sessions document would gain a key and a version ([ADR-0006](0006-a-new-stored-key-bumps-the-version.md)), and sessions saved before would still need the rule above.
- Count down with a one-second interval. Timers are throttled in a hidden tab and stopped on a locked iPhone, so the countdown would fall behind the clock.
- Sync the running Rest through goku, so a Rest started on the iPhone shows on the Mac. Each tick would send a change to the server and could conflict with another device, for a value that matters only on the phone in the user's hand.
