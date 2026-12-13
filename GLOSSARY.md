# Workout Tracking

This context describes how one person plans their training and logs what they trained: Workout Plans of Training Blocks, the sets of each Workout Session, how a session felt then and on the days after, and the Material each Exercise needs.

## Language

**Exercise** (Exercício):
A named movement the user trains, such as "Flat Barbell Bench Press".
The app ships a catalog of exercises with English names, each with its muscle group, movement pattern and whether it is a compound or an isolation movement (ported from just-workout); it is not stored.
Each catalog Exercise also says where it is felt, on parts of the body finer than its muscle group, such as the side of the shoulder for a lateral raise: the parts it targets (Alvo, where the user should feel it) and the parts that help (Apoio).
The exercise picker shows them on a body map, front and back; an Exercise of the user's own has none.
The user picks an Exercise from the catalog, or types a name of their own, such as "Supino".
Picking or typing a name the user already has, ignoring case, is that Exercise; any other name creates one.
An Exercise may need Material, and then it needs every piece listed.
_Avoid_: Movement, lift; primary muscle for Alvo (a primary muscle is the muscle group a set counts for)

**Material** and **Local**: see [docs/glossary-material.md](docs/glossary-material.md), the terms for what each Exercise is done with and where the user trains.

**Dictation** (Ditado):
Speaking a note instead of typing it.
The mic button on a note field records until tapped again, and the transcribed text is appended to the note. A recording too short to hold speech (under 0.3 s) adds nothing and shows no message.
The user's voice is transcribed on the device by the Whisper small speech model, which is downloaded once (about 250 MB) the first time the user dictates.
No audio leaves the device.
Every note can be dictated: Exercise Notes, After-effects and the Workout Session's note.
_Avoid_: Voice note (that would be a stored recording; none is kept), voice input

**Workout Plan** (Plano de treino):
A named training program of one Training Split, made of Training Blocks.
It starts from the split's template, every day filled with catalog Exercises, and the user swaps, adds and removes them.
The user may keep several and one is active: the days of its current block are the ones a Workout Session can start from, and the day after the last one trained, by its place in the block, comes first.
Plans saved before version 5 are put aside with their stored text, not converted ([ADR-0037](docs/adr/0037-older-workout-plans-are-put-aside-not-converted.md)); later versions are read forward.
A plan or block name is trimmed and never blank. A blank one stored by an older build reads as its default name, such as "Plano de treino 2" or "Bloco B" ([ADR-0026](docs/adr/0026-the-reducer-owns-a-name-and-a-stored-blank-name-loads.md)).
A blank Exercise, Material or Local name reads as "Exercício 1", "Material 1" or "Local 1", and an Exercise or Material named like an earlier one, ignoring case, reads as "Supino (2)" ([ADR-0026](docs/adr/0026-the-reducer-owns-a-name-and-a-stored-blank-name-loads.md)).
One module, Workout Plan, holds the plan rules, and one check refuses both a plan change and a stored document whose plans would not read.
_Avoid_: Program, routine

**Training Split** (Divisão):
How a Workout Plan spreads the body over its days, one of two: 3 days, Upper, Lower and Full body, or 4 days, Upper A, Lower A, Upper B and Lower B. Every block of a plan has its split's days, so days are never added, removed or renamed.
The 3-day split was Push, Pull and Full body until Workout Plans version 7. A plan stored before then reads with its Push and Pull days as Upper and Lower, filled from the template, so swaps made on those two days are lost; Full body, each day's id and Cardio stay ([ADR-0056](docs/adr/0056-push-and-pull-plans-become-upper-and-lower.md)). Sessions keep the day name they saved, such as "Push".
_Avoid_: Program, template (that is how a split's days start)

**Training Block** (Bloco):
One stage of a Workout Plan's cycle, such as "Bloco A", with its own Workout Days, one Exercise Run for each Exercise planned in them, a length in training weeks (1 to 52, 8 by default, the top of the 4 to 8 weeks between deloads that `docs/research/block-length-and-progression.md` finds) and whether it is light ("Semana leve").
At 8 weeks an accessory's Exercise Run ends with its block, so it comes up for review at a block change ([ADR-0034](docs/adr/0034-exercises-change-at-a-block-change.md)).
A light block, such as a deload, moves every Role's RIR Target 2 further from failure.
A training week is a calendar week, Monday to Sunday, holding a Workout Session with a done set, of any plan or none, so a week without training pauses the block instead of skipping it.
The user starts the cycle on a block with "Começar aqui", which counts from the week it is tapped; until then the plan has no current week and sessions start from its first block.
Each training week since that week moves the cycle on one week, into the next block once a block's weeks are done, and back to the first after the last block.
The week of a date is the training week after those before it, whether or not it holds a session yet.
On a block's first week the app switches to its days by itself and says which Exercises come in and which go, compared with the block before.
A new block starts as a copy of the selected one, light or not; a deload is a short light block.
Removing a block keeps the sessions logged from its days, with the day name they saved (none before version 7: "Dia de treino eliminado").
The plan shows the selected block's planned sets a week for each muscle group, counting each day once and every set for each primary muscle of its catalog Exercise: on a body shaded by sets, beside the groups ranked most sets first, with the days that train each; an untrained group shows as a gap, and the user's own Exercises, which have no muscle group, are listed apart.
Each group is placed against the Reference Range, and notes point at untrained groups, groups outside it and uneven pairs (chest and back, quads and hamstrings, biceps and triceps), for information only.
_Avoid_: Mesocycle, phase, cycle (that is the order of the blocks), program

**Block State** (Estado do bloco):
Where a Workout Plan stands on a date: its current Training Block and week of it, whether that week starts the block and which Exercises come in and go out, whether the block is light, the next Workout Day, and each Exercise Run's week and whether it is due or changes at the next block.
It is worked out from the plan and the Workout Sessions each time, never stored, and every screen that shows any of it reads it from here, so they cannot disagree.
_Avoid_: Cycle position, plan status; state alone (the app's stored workout state is something else)

**Reference Range** (Intervalo de referência):
10 to 20 sets a week for a muscle group, a common range for growth. The plan shows each group's weekly sets against it as below, within or above, and never holds the user to it: it only informs.
_Avoid_: Target, goal, minimum (nothing is required)

**Workout Day** (Dia de treino):
One day of a Training Block, named by its Training Split, such as "Upper", holding its Planned Exercises in order.
Beside them the plan shows each muscle group its catalog Exercises train, with that day's planned sets, counting every set for each primary muscle.
An Exercise appears at most once in a day.
A day can also plan one Cardio, a row among its Planned Exercises that stays where it was added: "Adicionar" offers "Exercício" and "Cardio", and the Cardio choice is gone while the day has one. A new plan's days have none, and copying a block copies each day's Cardio. A planned Cardio adds nothing to the day's muscle groups or sets.
Each day's id is unique across every block of every plan, so a session always finds the day it started from.
_Avoid_: Workout template

**Planned Exercise**:
An Exercise in a Workout Day with its role, number of sets, a rep range, such as 3 × 8–12, and the length of its Exercise's run in the block. A single target is a range whose minimum and maximum are equal. Swapping it for another Exercise keeps its role, sets, reps and place; the new Exercise joins its run in the block, or starts one as long as the old one's.
Removing it from its run's last day asks first once the run has weeks done.

**Exercise Run** (semanas do exercício):
How long an Exercise stays in its place before the app asks to review it: a length in training weeks, 1 to 52, or no limit, counted from the date it was added or swapped in, or the plan was created.
Main lifts (Principal) have no limit by default and every other role 8 weeks, since an accessory keeps giving gains for 8 to 10 weeks and then rotates; changing the role does not change it.
The weeks count as a Training Block's do, calendar weeks holding a Workout Session with a done set, so a week without training pauses the run, and the week of a date is "exercício na semana N de M".
A copied block carries its runs on.
An Exercise on several days of a block is one run with one length: changing its weeks on one day changes them on every day of the block, and every day shows the same "exercício na semana N de M".
Adding or swapping an Exercise into a day of a block where it is already planned joins that run, its length and its weeks done; only an Exercise new to the block starts a run.
A run comes due only at a block change: once the weeks it ran before the current block's first week reach its length. A run that reaches its length mid-block reads "exercício na semana N · troca no próximo bloco" until then.
Once a run of the active plan's current block is due, Treino → Registo lists it under "Exercícios a rever" with two ways out: "Trocar", for another Exercise (the same movement lists first, so the same muscle at another angle), on every day it is planned, or "Mais 4 semanas", four more weeks from now, up to 52 in all; a run with 52 weeks done starts again from today for 4 weeks.
The plan's row reads "Rever: N semanas feitas".
_Avoid_: Rotation, expiry

**Estimated 1RM** (1RM estimado):
The most kg a set suggests could be lifted once, by Epley: kg × (1 + (reps + RIR) / 30).
A bodyweight set has none.
The dashboard on goku charts it per Exercise, with the reps alone when no RIR was logged ([ADR-0040](docs/adr/0040-charts-read-a-chart-database-never-treinos.md)).
The Suggested Target uses it to re-work the reps at a new load, counting a set with no RIR logged at the low end of the RIR Target it aimed at ([ADR-0002](docs/adr/0002-suggested-target-follows-the-rir-table.md)).

**Role** (Função):
What a Planned Exercise does in its day: Principal (the main lift, 6–8 reps), Secundário (8–10), Isolamento (10–15) or Abs (10–15), each 3 sets by default.
Each Role has its RIR Target.
An Exercise added by hand starts as Abs for core work, Secundário for a catalog compound and Isolamento otherwise.
A Planned Exercise always has one of these four: the app ignores any other value instead of storing it, since the stored plans would no longer read.

**RIR Target** (alvo de RIR):
How many reps in reserve a set aims to finish with, about 80% of the reps it could do: 2 for Principal and Secundário, 1 to 3 for Isolamento and Abs (`docs/research/rir-and-volume.md`), each 2 more in a light Training Block.
A recommendation the session shows on its RIR chips, never a limit: any RIR can be logged.
_Avoid_: Effort target, RPE

**Suggested Target** (alvo sugerido):
The kg and reps a Workout Session started from a day fills into each set of an Exercise, by double progression from the done sets of the latest earlier session that has any, at its last set's load.
Each such set's logged RIR is read against the RIR Target it aimed at (a session that kept none, from before RIR Targets, against its Role's, never a light one): inside it, or none logged, gives one more rep; above it (easy) two more; below it but short of failure the same reps; failure (RIR 0) one fewer, all at the same load.
The hardest set, the one giving the fewest reps, decides, and every set gets the same kg × reps; the number of sets is always the plan's.
When the next RIR Target differs from the one the sets aimed at, such as into or out of a light Training Block, the reps shift by the difference between their lower ends, and they never rise more than 2 over the lowest done reps.
Past the top of the rep range the load goes up one step, below the bottom down one, never more than one step a session: 1 kg under 25 kg and 2,5 kg from 25 kg, within ACSM's 2–10% (`docs/research/progression-rate.md`).
The reps at the new load are re-estimated with Epley, aiming at the next target's lower end, and kept in the range.
A bodyweight Exercise moves its reps only, within the range.
The session keeps the target, with the RIR Target it aimed at and whether that was a light block's, and the reason with it ([ADR-0038](docs/adr/0038-the-session-keeps-the-reason-with-the-target.md)).
The card shows only the saved reason, so it never changes when the plan or an earlier session is edited; a session saved before, and an Exercise added by hand, have none.
The reason names the hardest set's RIR (none when it had none logged), the target and what decided: "Última: 60 kg × 8 · RIR 1, alvo 2.
Mais duro do que o alvo: mantém 60 kg × 8." A change of target is named too: "Semana leve: alvo RIR 4." into a light block, "Volta ao alvo RIR 2." out of one, and "Novo alvo: RIR 2." for any other, such as an older session's single RIR, which was never light.

**Workout Session** (Treino):
What was trained on one calendar date (`YYYY-MM-DD`, the user's local day).
It starts from a Workout Day of the active plan's current Training Block or blank, and then keeps its own copy, so editing the plan later never changes it. A start from any other day is refused.
Starting from a day gives one row per Planned Exercise with the planned number of sets, each pending at its Suggested Target, or empty when the Exercise was never done.
The session keeps the day's name and each Planned Exercise's Role, sets and rep range as they were at the start: the card's title and "Plano 3 × 8–12" line, the calendar, the Rest and the chart database read those, so editing or removing the day never changes them ([ADR-0057](docs/adr/0057-a-session-answers-for-its-role-and-day-name.md)).
A session saved before it kept them, and an Exercise added by hand, read the plan as it stands now; such a session whose day was removed reads "Dia de treino eliminado".
One tap marks a set done as it stands.
An Exercise appears at most once in a session.
Removing logged data asks first: an Exercise with a set, note or After-effect, a set done or with a value, a Cardio with minutes.
A session can also hold one Cardio, a row among its Exercises: starting from a day with a Cardio gives it pending at the planned minutes, and "Adicionar" offers "Exercício" and "Cardio" (gone while the session has one), adding it with no minutes. Its minutes are whole, 0 allowed, and one tap marks it done; logging it never changes the plan.
It counts only when done at 1 minute or more, and then only for the calendar.
A session also has free-text notes: one Timed Note about the workout as a whole, and an Exercise Note for each of its Exercises.
The session names the muscle groups its done sets trained, with their sets.
At its end the user may rate how it felt ("No fim do treino") on five words, Muito mal, Mal, Normal, Bem and Muito bem (1 to 5), and on the following days write its After-effects.
A date may hold more than one session.
One module, Workout Session, holds the rules for logging a session and what its card shows, and one check refuses both a session change and a stored session that breaks them.
Treino → Registo shows one date at a time; tapping it opens a calendar of its month, which browses any month, marks each date holding a session with a done set or a counted Cardio with its Workout Day, or "Cardio" when the Cardio is all it counts, and how it felt at the end, and opens today or an earlier date, never a later one.
_Avoid_: Workout (as a type name), training log

**Logged Set**:
One set of a Workout Session: the load in kg, to two decimals at most (typing more rounds them, [ADR-0007](docs/adr/0007-kg-to-two-decimals.md)), or no load for a bodyweight set, the reps, an optional reps in reserve (RIR, 0 to 5 or more), and whether it is done.
Only a done set counts, everywhere: in the session's counts, the training weeks, the muscle groups trained and the next Suggested Target.
A set becomes done only by the user's tap, and only with reps; typing kg or reps never marks it.
A set stays pending until then, kept with what was suggested or typed, and clearing a done set's reps makes it pending again.
Picking a RIR also fills the next pending set that has none.
Sets logged before done sets existed count as done when they have reps.
_Avoid_: Rep set, entry; "filled" for done

**Rest** (Descanso):
The pause between two sets, counted down in a bar at the bottom of Treino → Registo, started by ticking a set done.
Its length comes from the Exercise's Role, worked out at the tick ([ADR-0051](docs/adr/0051-a-rest-takes-its-length-from-the-role-at-the-tick.md)): by default Principal 3:00, Secundário 2:00, Isolamento 1:30, Abs 1:00, changed in Settings.
The Role is the one the session Exercise kept at its start, as on the card ([ADR-0057](docs/adr/0057-a-session-answers-for-its-role-and-day-name.md)). A session saved before it kept one takes the Planned Exercise's while its day still plans the Exercise, otherwise the starting Role.
A new tick starts a new Rest, and un-ticking the set that started it cancels it.
None starts after the session's last pending set, for Cardio, on an earlier date, or read-only.
At zero the bar says "Vai!", beeps if Som is on and the page is in view, and hides a few seconds later. The screen stays awake while it shows. A reload keeps it, with no late beep.
_Avoid_: Timer, interval, break

**Settings** (Definições):
The user's choices, in a Store of their own: the Rest length of each Role, 0:15 to 10:00 in 15 s steps, and whether a Rest beeps (Som, on by default).
They open from the ⚙ button beside the theme button. A changed length shows "Alterado", and Repor puts its default back.
_Avoid_: Preferences, config, options

**Cardio** (Cardio):
Time spent on cardio, in whole minutes, with no activity, distance, pace or intensity.
It is not an Exercise: it has no muscle group, Role, sets, reps, Exercise Run or Material.
A Workout Day may plan one, such as 10 minutes or a full hour, and a Workout Session may hold one, so a session can mix strength and cardio or be cardio only.
A Workout Day or a Workout Session holds at most one.
A Workout Day plans it at 1 minute or more, never 0. A Workout Session logs it pending or done, and it counts only when done at 1 minute or more: there is no least or greatest number of minutes beyond one.
Cardio is not training volume: it never counts toward a Training Block's weeks, the muscle groups trained, the sets of the Reference Range or a Suggested Target.
A cardio-only session reads "Cardio" in the calendar, and a session that mixes both reads as its Workout Day.
_Avoid_: Exercise (an Exercise has muscle groups, a Role and sets), cardio exercise, activity, aerobic, conditioning

**Exercise Note**, **After-effect** and **Timed Note**: see [docs/glossary-notes.md](docs/glossary-notes.md), the terms for the free-text notes on a session and its Exercises.

**Store**, **Backup**, **Storage address**, **Storage Session**, **Page Data** and **Store server**: see [docs/glossary-storage.md](docs/glossary-storage.md), the terms for how the app keeps, syncs and backs up the data.
