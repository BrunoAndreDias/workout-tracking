# Definições

A ⚙ icon button named `Definições`, beside the theme toggle in the small bar at the top right of `Início` and `Treino`, opens the panel `Definições`. Its one section, `Descanso entre séries`, opens with the switch `Descanso automático`. While it is on, the section lists the four Roles, each with a − / + stepper showing its Rest length as m:ss, and below them the `Som` switch for the beep at the end of a Rest. The switch, the lengths and Som live in the Settings Store (`workout-tracking:settings`), which syncs like the others and is written only once the user changes a length. The rules live in the Settings module (`src/modules/settings/`); the panel is `src/ui/SettingsButton.tsx`.

## Sub-features

- `settings-open` the ⚙ button in the top bar opens the panel on `Início` and every Treino tab; `Fechar`, Escape or a click beside it closes it.
- `settings-step` `Mais 15 segundos de <Role>` and `Menos 15 segundos de <Role>` move a length by 15 s, from 0:15 to 10:00, each disabled at its end.
- `settings-changed` an unchanged row shows its rep range (`6–8 reps`); a changed one shows `Alterado` and `Repor m:ss`, the link `Repor o descanso de <Role>`, which puts the default back.
- `settings-sound` the switch `Som`, a checkbox with role `switch`, is on by default. It turns the beep at the end of a Rest off and on. It is stored in `sound` and syncs with the lengths.
- `settings-auto-rest` the switch `Descanso automático` (role `switch`) is on by default, with the hint `Começa quando marcas uma série feita`. Off, the hint reads `Desligado: nenhuma barra de descanso`, the lengths and Som are hidden, and ticking a set starts no Rest. Switching it off ends a running Rest at once and clears `workout-tracking:rest`, also when the change comes from another device. On again, the lengths and Som return as they were, `Alterado` included.
- `settings-section-reset` the section header shows `Repor` (accessible name `Repor o descanso entre séries`) only when the section differs from the defaults: the switch off, a length changed or Som off. It asks with a confirm, then puts back the switch on, 3:00 / 2:00 / 1:30 / 1:00 and Som on. Cancelling changes nothing.
- `settings-reset-all` `Repor tudo` at the bottom of the panel, with a confirm, shows only when two or more sections differ. With the one section today it never shows.
- `settings-next-rest` the next Rest that starts takes the new length, with no reload.
- `settings-store` the Store holds `{ version: 2, rest: { main, secondary, isolation, abs }, sound, automaticRest }`; a version 1 document reads as `automaticRest` on; a length off the 15 s step or out of range refuses the document. A Backup holds it. A merge keeps the user's, and a replace takes the file's.
- `settings-read-only` read-only disables the steppers, every `Repor`, `Som` and `Descanso automático`.

## How to get to it (user POV)

- `Início` or any `Treino` tab → the `Definições` button in the top bar.

## Driving it with session.mjs

Preconditions:

- For `settings-next-rest`, the Rest bar preconditions in [rest-timer.md](rest-timer.md): Playwright's clock, a plan and `Começar Upper`.

- **Open.** `page.getByRole('button', { name: 'Definições' }).click()`, then `const panel = page.getByRole('dialog', { name: 'Definições' })`. The row `.settings-rest` with `Principal` reads `3:00` in `.settings-length` and `6–8 reps`.
- **Step.** Click `Mais 15 segundos de Principal`: `3:15`, and the row shows `Alterado`. Click `Menos 15 segundos de Abs` three times: `0:15`, and that button is disabled.
- **Reset.** Click `Repor o descanso de Abs`: `1:00`, no `Alterado`.
- **Stored.** After `Fechar` (and `page.clock.runFor(20)` under a paused clock, since the save waits for the frame), `localStorage` `workout-tracking:settings` holds `rest.main` 195.
- **Som.** `panel.getByRole('switch', { name: 'Som' })` is checked; a click unchecks it, and after `Fechar` the Store holds `sound: false`.
- **Next Rest.** Tick a Flat Barbell Bench Press set: the bar reads `3:15`.
- **Descanso automático.** `panel.getByRole('switch', { name: 'Descanso automático' })` is checked. Click it: `.settings-rest` and the `Som` switch are gone, and the hint reads `Desligado: nenhuma barra de descanso`. Click again: the lengths are back.
- **Section Repor.** After a length or Som change, `Repor o descanso entre séries` appears. Use `confirmNext(page, /Repor "Descanso entre séries"/, { accept })` before the click: cancel changes nothing, accept restores the defaults and hides the button.
- **Proof.** `app.shot('settings')`. `e2e/rest-timer.mjs` and `e2e/automatic-rest.mjs` drive all of the above.

## Gotchas

- Under a paused Playwright clock the save after a change does not run until `runFor`.
- A fresh app holds no `workout-tracking:settings` key: the defaults are never written.
