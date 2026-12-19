# Rest and settings terms

The `GLOSSARY.md` terms for the Rest between sets and the Settings that shape it.

## Language

**Rest** (Descanso):
The pause between two sets, counted down in a bar at the bottom of Treino → Registo, started by ticking a set done.
Below 900 px, inside a session's focus view, the countdown is in the dock instead: `Descanso` over the time in large figures, `−15`, `+15` and `Saltar`. The card above the dock already shows the next set, and its heading reads `A seguir · Série <n> de <total>` while the Rest runs.
The floating bar does not show there, and when the Rest is gone the dock shows the next set's button again.
Its length comes from the Exercise's Role, worked out at the tick ([ADR-0051](adr/0051-a-rest-takes-its-length-from-the-role-at-the-tick.md)): by default Principal 3:00, Secundário 2:00, Isolamento 1:30, Abs 1:00, changed in Settings.
The Role is the one the session Exercise kept at its start, as on the card ([ADR-0057](adr/0057-a-session-answers-for-its-role-and-day-name.md)). A session saved before it kept one takes the Planned Exercise's while its day still plans the Exercise, otherwise the starting Role. An Exercise added by hand takes the starting Role, even once its day plans it.
A new tick starts a new Rest, and un-ticking the set that started it cancels it.
In a Superset ([GLOSSARY.md](../GLOSSARY.md)) a tick inside a round starts no Rest and leaves a running one alone; the round's last tick starts one, as long as the longest Role among the Exercises ticked in that round ([ADR-0077](adr/0077-a-superset-is-stored-on-the-session.md)). A Principal and an Isolamento rest 3:00 after a round both were ticked in. An Exercise that dropped out of the round, or joined it without a tick, adds nothing to the length. An un-tick of the last tick cancels that Rest as for any set.
None starts after the session's last pending set, for Cardio, on an earlier date, read-only, or Descanso automático off ([ADR-0070](adr/0070-automatic-rest-can-be-switched-off.md)), which also ends a running Rest.
At zero the bar or dock says "Vai!", beeps if Som is on and the page is in view, and hides a few seconds later. The screen stays awake while it shows. A reload keeps it, with no late beep.
_Avoid_: Timer, interval, break

**Settings** (Definições):
The user's choices, in a Store of their own, in two sections.
Descanso entre séries holds Descanso automático (on by default), the Rest length of each Role (0:15 to 10:00 in 15 s steps) and Som, whether a Rest beeps (on by default). Lengths and Som show only while Descanso automático is on.
Progressão holds the Passo de carga Faixas and the Nível ([docs/glossary-progression.md](glossary-progression.md)).
They open from the ⚙ button. A changed length shows "Alterado", and Repor puts its default back. A section's Repor restores its defaults after a confirm. Repor tudo restores every section and shows only when both differ.
_Avoid_: Preferences, config, options
