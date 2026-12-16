# A session answers for its Role and day name

Supersedes the Role part of [ADR-0051](0051-a-rest-takes-its-length-from-the-role-at-the-tick.md).

ADR-0051 worked out a Rest's Role from the plan at the tick, because a Workout Session did not keep the Role. Since Workout Sessions version 7 it does: each session Exercise started from a day keeps `planned` (Role, sets and reps), and the session keeps `dayName`. The card read those, the Rest read the plan as it stands, and the calendar dropped the kept name once the day was gone. After the user changed a Planned Exercise's Role, or the Push and Pull days became Upper and Lower ([ADR-0056](0056-push-and-pull-plans-become-upper-and-lower.md)), the card showed one Role and the Rest timed another.

The Workout Session module now answers both questions once, and the card, the Rest, the chart database and the session title ask it:

- The Role, sets and reps of a session Exercise are the ones it kept at the start. A session saved before version 7 reads the Planned Exercise as the day stands now, and an Exercise the day does not plan has none, so the Rest falls back to its starting Role. An Exercise added by hand to a later session has none either, even once the day plans it. A session that kept its day name kept the Role of every Exercise it started with, so only a session without one reads the day.
- The day name of a session is the one it kept, even once its day is removed. A session saved before version 7 reads the day as it stands now, and one whose day is gone reads "Dia de treino eliminado".

A Rest therefore follows the Role the session started with. Changing a Role mid-session changes the next session's Rest, not this one's. Nothing new is stored.

## Considered options

- Keep the Rest on the plan at the tick and share a function only between the card and the charts. It is cheaper, but the card and the Rest would disagree on purpose.
- Fix only the Rest. The card and the charts would keep their own copies, which could drift again.
