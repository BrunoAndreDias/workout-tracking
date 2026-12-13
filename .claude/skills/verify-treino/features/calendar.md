# Date and calendar (Registo)

On `Treino` → `Registo`, the date stepper picks the date whose sessions show, and its date heading opens a calendar of the month.

## Sub-features

- `workout-date` is the `.date-stepper` region named `Data do treino`, which moves the logged date with `Dia anterior` and `Dia seguinte`. `Dia seguinte` is disabled on today, and `Voltar a hoje` shows on any other date. The date is in the URL hash. The heading is the button `<long date>, abrir calendário` (`.date-open`, with a calendar icon), which opens `workout-calendar`.
- `workout-calendar` is the dialog named after the month it shows, `Novembro de 2026` (a `Panel`: eyebrow `Calendário`, heading the month), opened from the date heading on the shown date's month (`e2e/calendar.mjs`). `Mês anterior` and `Mês seguinte` browse any month, past or future; `Este mês` shows on any other month, and keyboard focus moves to `Mês seguinte` after it, since `Este mês` goes away, so Escape still closes the dialog. The table of the same name (`Novembro de 2026`) has the columns `seg` to `dom` and one `.calendar-day` button per date, named `<long date>`, plus `, <title> · no fim: <word>` for each session on it with a done set or a counted Cardio (`quinta-feira, 26 de novembro, Upper · no fim: Bem`); such a date is `.has-session`; each such date shows one `.calendar-mark` per such session (`Upper`, `Treino livre`, `Cardio`), a session titled by the day name it saved, so one logged on `Push` before its plan became Upper still reads `Push` (`e2e/converted-session.mjs`) and one whose day was deleted keeps its name, or by its plan day when it saved none; a session with neither is marked and listed as `Dia de treino eliminado` (`sábado, 12 de dezembro, Dia de treino eliminado`, `sáb, 12 Dia de treino eliminado`). A session whose only counted thing is its Cardio has the title `Cardio`, and a mixed one its Workout Day's (`cardio-calendar`). Today has `aria-current="date"`, the shown date `aria-pressed="true"`, and every date after today is disabled. Under it the region `Treinos de <month>`, the month in lower case with no year (`Treinos de novembro`), lists each session of the month with a done set or a counted Cardio as a button `<seg…dom>, <day>` `<title> · no fim: <word>` (no feel part without one), or `Sem treinos neste mês.` Tapping a date or a listed session closes the dialog and opens that date; `Fechar`, the dimmed area beside the panel or Escape close it on the same date.

## How to get to it (user POV)

- `Treino` → `Registo`: the stepper over the sessions, and the date heading for the calendar.

## Driving it with session.mjs

Preconditions and helpers are those of [Workouts](./workouts.md). `e2e/calendar.mjs` and `e2e/cardio-calendar.mjs` drive the calendar.
