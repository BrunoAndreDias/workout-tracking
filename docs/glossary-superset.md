# Superset terms

The `GLOSSARY.md` terms for Exercises of one Workout Session done in turn.

## Language

**Superset** (Superset):
Two or more Exercises of one Workout Session done in turn with no rest between them, stored on the session ([ADR-0077](adr/0077-a-superset-is-stored-on-the-session.md)).
An Exercise is in at most one, a Cardio never is, and the Workout Plan does not change: it is the user's choice on the day, made from what is left of the session.
A **round** is one set of each Exercise of the superset that still has a pending set, in the superset's order. A tick inside a round starts no Rest; the round's last tick starts one, as long as the longest Role among the Exercises ticked in it ([glossary-rest.md](glossary-rest.md)).
An Exercise with no pending set drops out of the later rounds and the others carry on. Joining never restarts a round in progress: an Exercise already ticked in it is not asked again in it.
Each Exercise keeps its own Exercise RIR, pain and note.
Below 900 px the focus view joins and leaves them ([glossary-focus.md](glossary-focus.md)); from 900 px the session card shows the Exercises of a superset together under `Superset`.
_Avoid_: Circuit, group, combo
