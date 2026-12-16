import { describe, expect, it } from 'vitest'
import { DONE, fail, succeed } from '../domain/outcome.ts'
import type { Outcome } from '../domain/outcome.ts'
import { freshEquipment } from '../modules/equipment/equipment.ts'
import { freshSettings } from '../modules/settings/settings.ts'
import type { AppData } from '../modules/storage/session.ts'
import { backupDialogAfter, IDLE, incomingOf, noticeOf } from './backupDialog.ts'
import type { BackupDialog, BackupEvent } from './backupDialog.ts'

const FILE: AppData = { exercises: [], workoutPlans: { plans: [], activePlanId: null }, workoutSessions: [], equipment: freshEquipment(), settings: freshSettings() }
const CLASH = 'Não foi possível juntar: os planos de treino do ficheiro entram em conflito com os teus. Não foi alterado nada.'
const NOT_JSON = 'Não foi possível ler o ficheiro: não é um JSON válido. Não foi alterado nada.'
const EXPORT_FAILED = 'Não foi possível exportar os dados.'

const after = (events: readonly BackupEvent[], from: BackupDialog = IDLE) => events.reduce(backupDialogAfter, from)
const shown = (dialog: BackupDialog) => ({ panel: incomingOf(dialog) !== null, inPanel: dialog.kind === 'applyFailed' ? dialog.message : null, underButtons: noticeOf(dialog) })

const chose = (read: Outcome<AppData>): BackupEvent[] => [{ type: 'fileChosen' }, { type: 'fileRead', read }]
const previewing = after(chose(succeed(FILE)))

describe('the Backup import dialog', () => {
  it('opens the panel on a file that reads, and shows a rejected file under the buttons with no panel', () => {
    expect(shown(previewing)).toEqual({ panel: true, inPanel: null, underButtons: null })
    expect(shown(after(chose(fail(NOT_JSON))))).toEqual({ panel: false, inPanel: null, underButtons: NOT_JSON })
  })

  it('shows a refused apply inside the open panel, and closing the panel drops it', () => {
    const refused = backupDialogAfter(previewing, { type: 'applyRefused', message: CLASH })
    expect(shown(refused)).toEqual({ panel: true, inPanel: CLASH, underButtons: null })
    expect(shown(backupDialogAfter(refused, { type: 'closed' }))).toEqual({ panel: false, inPanel: null, underButtons: null })
  })

  it('never shows a failed export inside the import panel as if applying failed', () => {
    const failed = backupDialogAfter(previewing, { type: 'exported', result: fail(EXPORT_FAILED) })
    expect(shown(failed)).toEqual({ panel: false, inPanel: null, underButtons: EXPORT_FAILED })
  })

  it('a new file drops the panel of the one before, and a rejected one leaves nothing of it to apply', () => {
    const refused = backupDialogAfter(previewing, { type: 'applyRefused', message: CLASH })
    expect(backupDialogAfter(refused, { type: 'fileChosen' })).toEqual({ kind: 'reading' })
    expect(shown(after(chose(fail(NOT_JSON)), refused))).toEqual({ panel: false, inPanel: null, underButtons: NOT_JSON })
  })

  it('a file read that lands after something else happened is dropped', () => {
    expect(after([{ type: 'fileChosen' }, { type: 'closed' }, { type: 'fileRead', read: succeed(FILE) }])).toBe(IDLE)
  })

  it('an export that succeeds clears a message under the buttons and leaves an open panel alone', () => {
    expect(after([{ type: 'exported', result: DONE }], after(chose(fail(NOT_JSON))))).toBe(IDLE)
    expect(backupDialogAfter(previewing, { type: 'exported', result: DONE })).toBe(previewing)
  })

  it('an apply refusal with no panel open changes nothing', () => {
    expect(backupDialogAfter(IDLE, { type: 'applyRefused', message: CLASH })).toBe(IDLE)
  })
})
