# Progression terms

The `GLOSSARY.md` terms for the effort a set aims at, the Suggested Target that moves the kg and reps from one session to the next, the Progressão settings (Nível, Passo de carga, Faixa) that shape it, the pain that holds it, the Light Weeks that deload, and the Stall that brings an Exercise up for review.

## Language

**RIR Target** (alvo de RIR):
How many reps in reserve a set aims to finish with, about 80% of the reps it could do at the default Nível: 2 for Principal and Secundário, 0 to 3 for Isolamento, whose last set may go to failure, and 1 to 3 for Abs (`docs/research/rir-and-volume.md`, [ADR-0060](adr/0060-isolamento-aims-at-rir-0-to-3.md)), each 2 more in a Light Week.
The user's Nível sets each Role's target ([ADR-0072](adr/0072-nivel-presets-set-the-rir-targets.md)).
A recommendation, never a limit: the plan line names it ("Plano 3 × 6–8 · alvo RIR 2"), the RIR dial (from 900 px) and the RIR buttons of the Exercise sheet (below) mark its values green, and any RIR can be logged.
An Exercise with no kept target names its Role's under the current Nível, light in a Light Week.
_Avoid_: Effort target, RPE

**Progressão** (progression settings):
The section of Definições that holds the Passo de carga and the Nível, in the Settings Store.
Its Repor restores both after a confirm. The pain limit (above 5) and the stall window (4 Scored Weeks) are not in it and never change.
_Avoid_: Training settings

**Nível** (training level):
The preset that sets the RIR Target of each Role: Iniciante, Intermédio (the default, today's values), Avançado, or Personalizado with a minimum and maximum of 0 to 3 for each Role ([ADR-0072](adr/0072-nivel-presets-set-the-rir-targets.md)).
The Store holds the numbers, not the name: the panel shows the Nível whose numbers match, else Personalizado.
The panel explains RIR, who each level is for and the targets it sets.
A new Nível applies from the next Workout Session, and may show "Novo alvo" on an Exercise.
_Avoid_: Nível de treino (Treino already names a Workout Session), Experience

**Passo de carga** (load step):
How far a Suggested Target moves the load: up past the range, down after two sessions below it or after "Baixar carga".
It is the step of the Faixa the current load sits in, and one step is the most a session moves ([ADR-0071](adr/0071-load-steps-are-bands-the-user-sets.md)).
_Avoid_: Increment, jump

**Faixa** (load band):
A row of the Passo de carga table, "A partir de 25 kg → +2,5 kg": a start in kg and a step.
The table has 1 to 6 Faixas, the first starting at 0 kg, the starts ascending. A load equal to a Faixa's start uses that Faixa. The defaults are 0 kg → +1 kg and 25 kg → +2,5 kg.
Live examples from the active plan sit under the table, with ⚠ on a step outside ACSM's 2–10%, a warning that never blocks saving.
_Avoid_: Range (a rep range is another thing), Tier

**Suggested Target** (alvo sugerido):
The kg and reps a Workout Session started from a day fills into each set of an Exercise, by double progression from the done sets of the latest earlier session that has any, at its last set's load.
The start picker previews it for each Planned Exercise of the selected day before the session starts, from the same function, so the preview and the started session never disagree.
Each such set's RIR is its resolved one, its own or else its Exercise RIR ([ADR-0062](adr/0062-an-exercise-rir-counts-as-logged.md)).
It is read against the RIR Target it aimed at (a session that kept none, such as an Exercise's first, against its Role's fixed Intermédio value, never a light one, whatever the Nível is now): inside it, or no resolved RIR, gives one more rep; above it (easy) two more; below it but short of failure the same reps; failure (RIR 0) below it one fewer, all at the same load.
For Isolamento, RIR 0 is inside its normal target, so a set to failure gives one more rep.
The hardest set, the one giving the fewest reps, decides, and every set gets the same kg × reps; the number of sets is the plan's, cut to two thirds in a Light Week.
When the next RIR Target differs from the one the sets aimed at, such as into or out of a Light Week, the reps shift by the difference between their lower ends, and they never rise more than 2 over the lowest done reps.
Past the top of the rep range the load goes up one Passo de carga, never more than one step a session (`docs/research/progression-rate.md`).
Below the bottom, one session is noise: the load stays, at the bottom of the range, and the reason says it comes down if the next session falls below too ("Se o próximo treino também ficar abaixo de 6–8, desce para 77,5 kg").
A session falls below the range by its own sets read against the target it aimed at, with no shift to the next target, and the plan's range now.
The load comes down one step only when the session before, the one with done sets of the Exercise logged before the latest, also fell below the range at the same load; ACSM adds load only after two sessions past the target, and Helms and Nuckols read a plateau over weeks, not one workout ([ADR-0059](adr/0059-the-load-drops-after-two-sessions-below-the-range.md)).
When the next target lowers the reps, such as into a Light Week or to a Role aiming further from failure, a suggestion below the range comes down at once, whether the session fell below on its own or only the change of target took it there.
The reps at the new load are re-estimated with Epley, aiming at the next target's lower end, and kept in the range.
A bodyweight Exercise counts its load as 0 kg, since Treino does not know the user's bodyweight ([ADR-0058](adr/0058-bodyweight-counts-as-0-kg.md)): past the top of the range it takes the first Faixa's step added at the bottom of the range, 1 kg by default, and below the bottom it stays at bodyweight with its reps kept in the range.
The session keeps the target, with the RIR Target it aimed at and whether that was a Light Week's, and the reason with it ([ADR-0038](adr/0038-the-session-keeps-the-reason-with-the-target.md)).
The card shows only the saved reason, so it never changes when the plan or an earlier session is edited; a session saved before, and an Exercise added by hand, have none.
Under each open Exercise's name the card shows the target line: today's target, "Hoje 50 kg × 6", with a badge, and under it what the last session did at this load, "Última vez 47,5 kg × 10, 9, 8".
The badge is the difference from the last set of last time, in kg first ("+2,5 kg"), else in reps ("−1 rep"); with none, a short word for the reason ("Novo alvo", "Semana leve", "Dor").
A tap on the line opens the reason in place: the change line, when there is one, and the rep range with the RIR Target, "alvo 6–8 · RIR 2".
An Exercise with a plan and no earlier session shows only "alvo 6–8 · RIR 2".
The change line appears only when the app changes something or has a reason to give.
It covers a load change ("Sobram repetições acima de 6–8: sobe para 62,5 kg"), what decided ("Mais duro do que o alvo: mantém 60 kg × 8"), pain, and the warning of a held drop.
It covers a change of target too: "Semana leve: alvo RIR 4" into a Light Week, "Volta ao alvo RIR 2" out of one, and "Novo alvo: RIR 2" for any other, such as an older session's single RIR, which was never light.
A session saved before the last-session line keeps its one text, shown as the change line.
Pain above 5 in the latest session holds the load: see Dor.

**Start picker** (Começar um treino):
The one component, on Início's Hoje card and Treino → Registo on a date with no session or through "Outro treino neste dia", that starts a Workout Session.
It leads with the selected day, Block State's: its name, when its place was last trained (`hoje`, `ontem`, `há N dias`, `ainda não`), its Exercises and sets, and `Começar <day>`. Under "Outro dia" the block's other days are chips that move a day into the card without starting it, beside `Treino livre`.
The preview lists up to three Planned Exercises whose Suggested Target, worked out by the same function the started session uses, Light Weeks included, differs from the last done set, each with its kg or load and the change, and counts the rest, "iguais à última vez" when every one of them is the same.
_Avoid_: Next day, rotation

**Dor** (pain score):
How much an Exercise hurt in one Workout Session, a whole number from 0 to 10, one per Exercise per session, logged with the round "Dor" button beside the RIR one on the session card from 900 px, and below 900 px with a row of buttons 0 to 10 in the Exercise's sheet and in the end card that follows its last tick.
It can be logged as soon as the Exercise is open, before or between sets; 0 is logged as no pain, and "— nenhuma" clears it.
Above 5 the button turns red and the Exercise reads "Dor acima de 5: pára este exercício.", text only.
Unlike an Exercise Note or an After-effect, which are free text no rule reads, the score drives the Suggested Target and "Exercícios a rever" ([ADR-0067](adr/0067-pain-above-5-holds-the-load.md)).
The pain rules read the Exercise's latest sessions with a done set or a score, so stopping before any set counts; the kg and reps still come from the last session with done sets.
When the latest has pain above 5, the next Suggested Target never raises the load, bodyweight's first kilo included, and keeps the reps at most at the top of the range.
Drops still happen, after two sessions below the range or on a change of target, and the reason names the pain: "Dor 6 no último treino: mantém 60 kg × 8".
The plan's row of the Exercise reads "Dor" while its latest session has pain above 5.
When its last two sessions both have pain above 5, Treino → Registo lists it at once under "Exercícios a rever" as "Dor em 2 treinos seguidos", mid-block and Principal included, for an Exercise planned in the current block ([ADR-0068](adr/0068-pain-reviews-an-exercise-mid-block.md)).
The row offers "Trocar", the swap of an Exercise Run, and, for an Exercise with a load, "Baixar carga", which marks the latest session so the next Suggested Target comes down one Passo de carga with its reps worked out again. It is not offered when that step would reach 0 kg or less.
The row goes after either, or once a later session logs 5 or less, or no score.
It is judged as of today, also on the start card of a past date.
Its "Trocar" lists "Mesmo movimento" first, as a swap on the plan does, not "Outro ângulo".
An Exercise that is also stalled or past its length gets both rows, each with its own actions, so the stall row keeps "Manter" and, for a Principal, no "Trocar".
Weeks held by pain count as Scored Weeks like any other, so a held load can bring a Stall.
The chart database has one row per session Exercise with a score.
_Avoid_: Pain level, injury score, RPE

**Light Week** (Semana leve):
A training week of a Training Block that deloads: every Role's RIR Target moves 2 further from failure, and each Planned Exercise starts with two thirds of its planned sets, rounded and never below 1: 3 sets start as 2, 4 as 3, 5 as 3.
The plan, the muscle sets and the session's "Plano 3 × 8–12" line keep the full count.
A rhythm Light Week is worked out from the plan, never stored ([ADR-0064](adr/0064-light-weeks-come-round-on-a-rhythm-inside-a-block.md)); an early Light Week is stored on the plan ([ADR-0076](adr/0076-an-early-light-week-is-stored-on-the-plan.md)).
Only a Stall reads a past week's lightness from its sessions instead: a session started in a Light Week keeps `light` on each target it fills ([ADR-0066](adr/0066-an-exercise-comes-up-for-review-when-it-stalls.md)).
The week before one, including when it is the next block's first week, Treino → Registo's block line reads "Bloco A · semana 5 de 12 · próxima semana leve" and Início's Hoje card reads the same line.
During one they read "Bloco A · semana 6 de 12 · semana leve" and "Semana leve".
_Avoid_: Deload block, light block (a whole block is light only when its rhythm is every week)

**Early Light Week** (semana leve antecipada):
A Light Week the user starts from the Semana passada panel, stored on the plan as a Monday to start from and the Exercises that go light ([ADR-0076](adr/0076-an-early-light-week-is-stored-on-the-plan.md)).
It lands on this week when it holds no done set, else on the next training week, and can be cancelled until its week holds a done set.
Partial: only the ticked Exercises start with two thirds of their sets and 2 more RIR, and the rhythm is untouched.
Whole: every Exercise, and the block's rhythm counts again from that week; a restart past the block's end leaves no more Light Weeks in that block.
_Avoid_: Deload (the UI says "semana leve")

**Semana passada** (last week):
The panel at the top of Treino → Registo that compares the last finished training week with each Exercise's previous Scored Week: the counts of falls, rises and the same, and the Exercises that moved, each with "Trocar" ([ADR-0074](adr/0074-semana-passada-shows-falls-and-rises-and-never-triggers.md)).
It never triggers, alerts or suggests: the user reads it and decides, and may start an Early Light Week from it.

**Queda** (fall):
An Exercise's best Estimated 1RM in the last finished training week at least 5% below its previous Scored Week; for a bodyweight Exercise a lower load, or the same load with reps plus RIR at least 5% and at least 1 rep lower.
A drop the plan caused (after "Baixar carga", after the drop following two sessions below the range, or after a new Nível) shows as "carga baixada" and is not a Queda.

**Light Week Rhythm** (Semanas leves):
How often a Training Block has a Light Week: never ("Nenhuma"), every X weeks (2 to 52) or every week ("Todas as semanas").
Week n of the block is light when n is a multiple of X, counted from the block's first week, so it restarts in each block and pauses with it in a week without training.
A new plan's block has a Light Week every 6th week, weeks 6 and 12.
An X longer than the block gives it none.
Before Workout Plans version 8 a block was light or not: one saved light reads as every week, any other as never.
Before the Cycle Start, or with none, only a rhythm of every week makes the week light.
_Avoid_: Cycle (the order of the blocks), deload frequency

**Scored Week** (semana avaliada):
A training week of an Exercise Run, from the Monday of its start, in which the Exercise has a done set and none of its sessions started with a light target.
A week the Exercise was not done, and a Light Week by the sessions' own mark, are not scored; a session that kept no target, such as one started before an Exercise was ever done, counts as not light.
Its score is the best Estimated 1RM of the Exercise's done sets that week, each set with its resolved RIR, or else the low end of the RIR Target its session kept (its Role's fixed Intermédio value, never a light one, when it kept none).
An Exercise with any done set without load in the run is scored by load first, bodyweight as 0 kg, then by reps plus RIR at that load, so any heavier load beats any rep count at a lighter one, and bodyweight to +1 kg is progress ([ADR-0058](adr/0058-bodyweight-counts-as-0-kg.md)).

**Stall** (Estagnado):
An Exercise Run stalls when none of its last 4 Scored Weeks, the stall window, beats the best Scored Week before them; any rise counts as progress.
A run needs 5 Scored Weeks to be judged; with fewer it stays.
It is judged at a block change, on the weeks before the current block's first week only, so its rows under "Exercícios a rever" in Treino → Registo hold for the whole block, unlike a pain row (see Dor) ([ADR-0066](adr/0066-an-exercise-comes-up-for-review-when-it-stalls.md)).
A stalled run of the active plan's current block is listed as "<exercise> · Estagnado há N semanas", N being the Scored Weeks since the best one, with "Trocar" and "Manter"; the plan's row reads "Rever: estagnado há N semanas".
A run that does not stall is listed once it reaches its length, its Exercise Run, at a block change, as "<exercise> · Há N semanas" with N the weeks done ("Rever: há N semanas"); one that reaches it mid-block reads "exercício na semana N · troca no próximo bloco" until then.
A run both stalled and past its length reads "Estagnado".
An Exercise that is Principal on any day of the block is never offered "Trocar" for a stall and never listed by its length: a stall lists it with "Principal estagnado: experimenta outra gama de repetições" and only "Manter".
Pain above 5 twice in a row is the one row that offers a Principal "Trocar": see Dor.
"Trocar" picks another Exercise for every day it is planned, its run starting today as long as the old one. The same swap is offered at any time on every row of Semana passada, a Principal included, and by the plan's "Trocar exercício" as "Em todos os dias (N)" when the Exercise is on several days ([ADR-0075](adr/0075-an-exercise-swaps-on-every-day-from-the-panel-and-the-plan.md)).
Its list shows first, under "Outro ângulo", the catalog Exercises of another movement that share a body-map Alvo region with it, then "Mesmo movimento", then the rest; an Exercise of the user's own keeps the order of every other swap list.
_Avoid_: Plateau, due (a run is due by its stall or its length)

**Manter**:
Keeping an Exercise listed under "Exercícios a rever": it stores the day it was tapped on the run, and the run leaves the list.
A stall lists it again only once 4 Scored Weeks since the Monday of that day bring no new best over the best Scored Week before them, and its length counts again from that Monday, so the row reads "exercício na semana N · mantido: semana W de M".
"Trocar" starts a new run without it.
_Avoid_: Mais 4 semanas, extend
