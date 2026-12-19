import { changeEquipment, EQUIPMENT_UNCHANGED, isNameTaken } from '../../equipment/equipmentChange.ts'
import type { EquipmentAction, EquipmentChanged } from '../../equipment/equipmentChange.ts'
import { DONE, fail, succeed } from '../../../domain/outcome.ts'
import type { Outcome } from '../../../domain/outcome.ts'
import { openRestRecord } from '../../rest-timer/restRecord.ts'
import type { RestRecord } from '../../rest-timer/restRecord.ts'
import { changeSettings } from '../../settings/settings.ts'
import type { Settings, SettingsChange } from '../../settings/settings.ts'
import { createStorageSession } from '../../storage/session.ts'
import type { AppData, ApplyMode, Exported, StorageSession } from '../../storage/session.ts'
import type { BrowserStorage } from '../../storage/storageText.ts'
import type { StorageWarningReporter } from '../../storage/warning.ts'
import type { StoreAccess } from '../../sync/sync.ts'
import { IMPORT_READ_ONLY, NOTHING_TO_EXPORT, NOTHING_TO_EXPORT_AFTER_ERROR } from './messages.ts'
import { openAccess } from './open.ts'
import { nextSaveState, storesDue } from './saveState.ts'
import type { PageView, SaveState } from './saveState.ts'
import { workoutReducer } from './workouts.ts'
import type { WorkoutAction } from './workouts.ts'
import type { Browser } from './open.ts'

export interface SaveCrash {
  readonly error: unknown
}

interface Allows {
  readonly change: boolean
  readonly export: boolean
  readonly import: boolean
}

export type PageStorage = Pick<StorageSession, 'storageFull' | 'unreadStores' | 'subscribe' | 'storeLabel' | 'saveDeviceValue'>

export interface PageData {
  readonly access: StoreAccess
  readonly allows: Allows
  readonly exportable: BrowserStorage | null
  readonly storage: PageStorage
  readonly rest: RestRecord
  readonly current: () => PageView
  readonly crashed: () => SaveCrash | null
  readonly subscribe: (listener: () => void) => () => void
  readonly changeWorkouts: (action: WorkoutAction) => void
  readonly changeEquipment: (action: EquipmentAction) => EquipmentChanged
  readonly changeSettings: (change: SettingsChange) => void
  readonly stored: () => AppData
  readonly exportBackup: (now: Date) => Outcome<Exported>
  readonly importBackup: (incoming: AppData, mode: ApplyMode) => Outcome<void>
}

interface ModeRules {
  readonly change: boolean
  readonly exporting: Outcome<void>
  readonly import: boolean
}

function rulesFor(access: StoreAccess): ModeRules {
  switch (access.kind) {
    case 'synced':
      return { change: true, exporting: DONE, import: true }
    case 'readOnly':
      return { change: false, exporting: DONE, import: false }
    case 'serverDown':
      return { change: false, exporting: fail(NOTHING_TO_EXPORT), import: false }
    case 'serverBroken':
      return { change: false, exporting: fail(NOTHING_TO_EXPORT_AFTER_ERROR), import: false }
  }
}

function logRefusalUnlessNameTaken(changed: EquipmentChanged): void {
  if (changed.kind === 'refused' && !isNameTaken(changed)) console.error(`Material change ${changed.reason.change} refused`, changed.reason.rule)
}

function settingsAfter(settings: Settings, change: SettingsChange): Settings {
  const next = changeSettings(settings, change)
  switch (next.kind) {
    case 'accepted':
      return next.settings
    case 'unchanged':
      return settings
    case 'refused':
      console.error(`Settings change ${next.reason.change} refused`, next.reason.rule)
      return settings
  }
}

const dataOf = ({ workouts, equipment, settings }: PageView): AppData => ({
  exercises: workouts.exercises,
  workoutPlans: { plans: workouts.plans, activePlanId: workouts.activePlanId },
  workoutSessions: workouts.sessions,
  equipment,
  settings,
})

const SWITCHES_IN_READ_ONLY: ReadonlySet<string> = new Set<WorkoutAction['type'] | EquipmentAction['type']>(['activatePlan', 'setActiveGym'])

export async function openPageData(browser: Browser, warning: StorageWarningReporter): Promise<PageData> {
  let saving: SaveState = { kind: 'opening' }
  const saveNow = () => {
    const due = storesDue(saving, () => view)
    if (due === null) return
    saving = nextSaveState(saving, { kind: 'saved', unsaved: new Set(session.saveStores(dataOf(view), due)) })
  }
  let crashed: SaveCrash | null = null
  const listeners = new Set<() => void>()
  const saveInBackground = () => {
    try {
      saveNow()
    } catch (error) {
      crashed ??= { error }
      for (const listener of listeners) listener()
    }
  }
  browser.window.addEventListener('pagehide', saveInBackground)
  browser.document.addEventListener('visibilitychange', saveInBackground)
  const { access, storage, exportable } = await openAccess(browser, warning)
  browser.onExportable(exportable)
  const session = createStorageSession(storage, warning)
  const opened = session.openAll()
  const { exercises, workoutPlans, workoutSessions, equipment, settings } = opened.data
  let view: PageView = { workouts: { exercises, ...workoutPlans, sessions: workoutSessions }, equipment, settings }
  const rules = rulesFor(access)
  const allows: Allows = { change: rules.change, export: rules.exporting.ok, import: rules.import }
  saving = nextSaveState(saving, { kind: 'opened', mayChange: allows.change, unsaved: new Set(opened.unsaved) })

  const mayApply = (action: { readonly type: string }) => allows.change || SWITCHES_IN_READ_ONLY.has(action.type)

  function apply(action: { readonly type: string }, change: (from: PageView) => PageView): void {
    if (!mayApply(action)) return
    show(change(view))
  }

  function show(next: PageView): void {
    if (next.workouts === view.workouts && next.equipment === view.equipment && next.settings === view.settings) return
    const was = saving
    saving = nextSaveState(saving, { kind: 'changed', before: view })
    view = next
    if (saving.kind === 'scheduled' && was.kind !== 'scheduled') browser.afterPaint(saveInBackground)
    for (const listener of listeners) listener()
  }

  const savedFirst =
    <A extends unknown[], R>(read: (...args: A) => R) =>
    (...args: A): R => {
      saveNow()
      return read(...args)
    }

  return {
    access,
    allows,
    exportable,
    storage: session,
    rest: openRestRecord(warning, storage),
    current: () => view,
    crashed: () => crashed,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    changeWorkouts: (action) => apply(action, (from) => ({ ...from, workouts: workoutReducer(from.workouts, action, from.settings.progression) })),
    changeEquipment(action) {
      if (!mayApply(action)) return EQUIPMENT_UNCHANGED
      const changed = changeEquipment(view.equipment, action)
      logRefusalUnlessNameTaken(changed)
      if (changed.kind === 'accepted') show({ ...view, equipment: changed.state })
      return changed
    },
    changeSettings: (change) => apply(change, (from) => ({ ...from, settings: settingsAfter(from.settings, change) })),
    stored: savedFirst(session.loadAll),
    exportBackup: savedFirst((now: Date) => (rules.exporting.ok ? succeed(session.exportBackup(now)) : rules.exporting)),
    importBackup: savedFirst((incoming: AppData, mode: ApplyMode) => (allows.import ? session.restore(incoming, mode) : fail(IMPORT_READ_ONLY))),
  }
}
