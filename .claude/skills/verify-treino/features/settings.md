# Definições

A ⚙ icon button named `Definições` opens the panel `Definições`: in a small bar at the top right of `Início` and at the right end of Treino's tabs row below 900 px, and at the bottom of the sidebar from 900 px (the 44 px target in all three). Below the Rest section the panel has `Progressão` (the Passo de carga Faixas and the Nível, in `src/ui/ProgressionSection.tsx`), then `Aparência` and `Dados` (see [theme.md](theme.md) and [backup.md](backup.md)). The first section, `Descanso entre séries`, opens with the switch `Descanso automático`. While it is on, the section lists the four Roles, each with a − / + stepper showing its Rest length as m:ss, and below them the `Som` switch for the beep at the end of a Rest. The switch, the lengths and Som live in the Settings Store (`workout-tracking:settings`), which syncs like the others and is written once any accepted change is made (a length, Som, Descanso automático or a Progressão setting), or when an older document is rewritten at version 3. The rules live in the Settings module (`src/modules/settings/`); the panel is `src/ui/SettingsButton.tsx`, with `ThemeChoice.tsx` and `BackupSection.tsx` as its `Aparência` and `Dados` sections.

## Sub-features

- `settings-open` the ⚙ button opens the panel on `Início`, on every Treino tab and from the sidebar; `Fechar`, Escape or a click beside it closes it.
- `settings-step` `Mais 15 segundos de <Role>` and `Menos 15 segundos de <Role>` move a length by 15 s, from 0:15 to 10:00, each disabled at its end.
- `settings-changed` an unchanged row shows its rep range (`6–8 reps`); a changed one shows `Alterado` and `Repor m:ss`, the link `Repor o descanso de <Role>`, which puts the default back.
- `settings-sound` the switch `Som`, a checkbox with role `switch`, is on by default. It turns the beep at the end of a Rest off and on. It is stored in `sound` and syncs with the lengths.
- `settings-auto-rest` the switch `Descanso automático` (role `switch`) is on by default, with the hint `Começa quando marcas uma série feita`. Off, the hint reads `Desligado: nenhuma barra de descanso`, the lengths and Som are hidden, and ticking a set starts no Rest. Switching it off ends a running Rest at once and clears `workout-tracking:rest`, also when the change comes from another device. On again, the lengths and Som return as they were, `Alterado` included.
- `settings-section-reset` the Rest section header shows `Repor` (accessible name `Repor o descanso entre séries`) only when the section differs from the defaults: the switch off, a length changed or Som off. It asks with a confirm, then puts back the switch on, 3:00 / 2:00 / 1:30 / 1:00 and Som on. Cancelling changes nothing.
- `settings-reset-all` `Repor tudo` at the bottom of the panel, with a confirm, shows only when both settings sections (`Descanso entre séries` and `Progressão`) differ, and resets both. `Aparência` and `Dados` hold no setting that it resets.
- `settings-next-rest` the next Rest that starts takes the new length, with no reload.
- `settings-load-bands` `Progressão` opens with `Passo de carga`: one row per Faixa, `A partir de <X> kg → +<Y> kg`. The defaults are `0 kg → +1 kg` (its start is fixed text) and `25 kg → +2,5 kg`. The number fields are `Início da faixa N em kg` and `Passo da faixa N em kg` (`Passo da primeira faixa em kg` for the first), each saving as the user types; a start that does not rise past the Faixa before it, or a step outside 0,25–20 kg, is not saved and the field keeps the typed text until it loses focus. `Remover a faixa N` removes a row (not the first); `Adicionar faixa` adds one 25 kg past the last, with its step, and is disabled at 6 Faixas.
- `settings-load-examples` under the table, the list `Exemplos de subida de carga`: the lightest, a middle and the heaviest load of the active plan's Exercises (each Exercise's last done load), or 10, 25, 60, 100 and 150 kg with none. A row reads `150 kg → 152,5 kg (+1,7%), depois de 3 subidas 157,5 kg`, with ⚠ (`Fora dos 2 a 10% de aumento`) when the increase is outside 2–10%. The rows follow the table as it is edited; saving is never blocked.
- `settings-nivel` `Nível` is a radio group: `Iniciante`, `Intermédio` (default), `Avançado`, `Personalizado`. Choosing a level stores its numbers; the panel shows the level whose numbers match, else `Personalizado`. `Personalizado` shows a − / + pair for the minimum and one for the maximum RIR of each Role (`Mais RIR máximo de Principal`, `Menos RIR mínimo de Abs`, …): the maximum stops at 3, the minimum at 0 and at the maximum. Under the title a line explains RIR; under the control a line says who the selected level is for (`Personalizado`: `Escolhe tu o RIR de cada função.`) and, for a preset, its numbers as the list `RIR de cada função neste Nível`, one item per Role (`Principal` and `RIR 1–2`, … for `Avançado`; `Principal` and `RIR 2` for the default `Intermédio`), with no text joining them: `e2e/progression.mjs` joins the item texts with ` · ` to compare. They follow the selected radio, after a reset too. The hint says a new Nível applies from the next session and may show `Novo alvo`.
- `settings-progression-reset` `Repor a progressão` shows only when the Faixas or the Nível differ from the defaults; with a confirm (`Repor "Progressão"`) it restores the two default Faixas and Intermédio.
- `settings-store` the Store holds `{ version: 3, rest: { main, secondary, isolation, abs }, sound, automaticRest, progression: { bands: [{ from, step }], rir: { main, secondary, isolation, abs: { min, max } } } }`; a version 1 or 2 document reads the default `progression`, is rewritten at version 3 as the app opens and keeps its old text aside; a table that is empty, does not start at 0 kg, does not ascend, has over 6 Faixas or a step outside 0,25–20 kg refuses the document, as does a RIR outside 0–3 or a min above its max; a version 1 document reads as `automaticRest` on; a length off the 15 s step or out of range refuses the document. A Backup holds it. A merge keeps the user's, and a replace takes the file's.
- `settings-read-only` read-only disables the steppers, the Faixa fields, `Adicionar faixa`, `Remover`, the Nível radios, every `Repor`, `Som` and `Descanso automático`.

## How to get to it (user POV)

- `Início` → the `Definições` button at the top right. A `Treino` tab below 900 px → the button at the right end of the tabs row. From 900 px → the button at the bottom of the sidebar.

## Driving it with session.mjs

Preconditions:

- For `settings-next-rest`, the Rest bar preconditions in [rest-timer.md](rest-timer.md): Playwright's clock, a plan and `Começar Upper`.

- **Open.** `const panel = await openSettings(page)` from `e2e/_settings.mjs` (it clicks `Definições` and returns `page.getByRole('dialog', { name: 'Definições' })`; `closeSettings(page)` closes it). The panel is modal, so close it before using anything behind it. The row `.settings-rest` with `Principal` reads `3:00` in `.settings-length` and `6–8 reps`.
- **Step.** Click `Mais 15 segundos de Principal`: `3:15`, and the row shows `Alterado`. Click `Menos 15 segundos de Abs` three times: `0:15`, and that button is disabled.
- **Reset.** Click `Repor o descanso de Abs`: `1:00`, no `Alterado`.
- **Stored.** After `Fechar` (and `page.clock.runFor(20)` under a paused clock, since the save waits for the frame), `localStorage` `workout-tracking:settings` holds `rest.main` 195.
- **Som.** `panel.getByRole('switch', { name: 'Som' })` is checked; a click unchecks it, and after `Fechar` the Store holds `sound: false`.
- **Next Rest.** Tick a Flat Barbell Bench Press set: the bar reads `3:15`.
- **Descanso automático.** `panel.getByRole('switch', { name: 'Descanso automático' })` is checked. Click it: `.settings-rest` and the `Som` switch are gone, and the hint reads `Desligado: nenhuma barra de descanso`. Click again: the lengths are back.
- **Section Repor.** After a length or Som change, `Repor o descanso entre séries` appears. Use `confirmNext(page, /Repor "Descanso entre séries"/, { accept })` before the click: cancel changes nothing, accept restores the defaults and hides the button.
- **Progressão.** `panel.getByRole('region', { name: 'Progressão' })`. `Adicionar faixa`, then fill `Início da faixa 3 em kg` with `100` and `Passo da faixa 3 em kg` with `5`: the examples follow. `Avançado`, then close the panel and start a day with a Principal: the card's aim reads `RIR 1–2`, and holding the RIR button shows dial cells 1 and 2 green (`.dial .dial-target`), and below 900 px the RIR row of the Exercise sheet shows buttons 1 and 2 green (`.score-target`).
- **Proof.** `app.shot('settings')`. `e2e/rest-timer.mjs`, `e2e/automatic-rest.mjs` and `e2e/progression.mjs` drive all of the above.

## Gotchas

- Under a paused Playwright clock the save after a change does not run until `runFor`.
- A fresh app holds no `workout-tracking:settings` key: the defaults are never written.
