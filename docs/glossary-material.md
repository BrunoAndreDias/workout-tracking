# Material terms

The `GLOSSARY.md` terms for the Material each Exercise needs and the Locais where the user trains.

## Language

**Material** (Equipment):
What an Exercise is done with, such as a Barra, Halteres or a Banco plano: a fixed list the app ships, in Portuguese, plus material the user adds and names, such as Elásticos.
Every catalog Exercise comes with the app's guess of the Material it needs; an Exercise of the user's own needs none until the user says so.
The guess names the exact piece: an Exercise on the Polia needs the Polia plus the attachment it is done with (Corda, Barra reta, Barra larga, Pega simples, Pega em V, Barra EZ da polia or Tornozeleira), and one with weight on the body needs a Cinto de lastro.
The user corrects any Exercise's Material on Treino → Material, which marks it Alterado until they tap Repor, so over time the list says what each Exercise really asks for.
A correction to no Material at all still replaces the guess, and correcting it back to the guess is no correction, so Alterado only marks a real difference.
Material the user adds or renames needs a name, not blank, that no other Material has, ignoring case.
Material never blocks an Exercise: it only orders and flags suggestions.
One module, Material (`equipment`), has its rules, and one check refuses a Material change, a stored document and a Backup merge whose Material would not read.
_Avoid_: Equipment in the UI, gear, kit

**Local** (Gym):
A place the user trains, such as Ginásio or Casa, and the Material it has.
The user may keep several and one is active. Two Locais may share a name.
In the exercise picker, what the active Local has every Material for lists first, and the rest shows with `Falta: <material>` and stays pickable; a Planned Exercise shows the same line.
With no Local, nothing is flagged.
The user can copy the active Local's Material as a plain list, one name per line, and paste a list to replace it after a review; an unknown name becomes the user's own Material, and with no Local the paste creates `Casa`.
_Avoid_: Gym in the UI, location
