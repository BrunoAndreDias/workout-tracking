# Note terms

The `GLOSSARY.md` terms for the free-text notes on a Workout Session and its Exercises.

## Language

**Exercise Note** (Nota):
A Timed Note on one Exercise of one Workout Session, for pain, discomfort or anything else about how that Exercise went. Starting a session never copies one.
No rule reads it; the score the Suggested Target reads is Dor ([docs/glossary-progression.md](glossary-progression.md)).

**After-effect** (Depois do treino):
A Timed Note about how a Workout Session feels on a later date: soreness, pain or recovery that shows a day or two after training.
It is about the session as a whole or about one of its Exercises, and a session has at most one per date and Exercise.
It is written on Treino → Registo, in the "Como está o corpo?" card of the date it is felt. The card sits below that date's own sessions and folds each session from one to three days before into one row (name, how long ago, "Nota"); opening a row shows the After-effect fields and lets the user delete the session there.
The session's own card lists its After-effects read only by day ("Dia seguinte", "2 dias depois"), so an injury can be followed across days.
No rule reads it: pain during the session goes in Dor ([docs/glossary-progression.md](glossary-progression.md)), and a next-morning pain rule is left out on purpose.
Removing an Exercise from the session removes its After-effects.
_Avoid_: Injury log, pain entry, follow-up

**Timed Note**:
A free-text note that records when it was written, so a later look at it knows as much as possible: when it first held text and when its text last changed, as local date and time to the second, with no time zone: as the user's clock read.
A note cleared to blank is removed, times and all.
The app shows the times under the note, as "Escrito a 6 out, 18:50 · editado 19:02", leaving out the edit within the same minute and repeating the date when the edit was on another day.
Exercise Notes, After-effects and a Workout Session's note are Timed Notes.
A session note from before Timed Notes counts as written at midday of the session's date.
