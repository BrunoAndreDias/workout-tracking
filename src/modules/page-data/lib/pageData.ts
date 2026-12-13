import type { EquipmentState } from '../../equipment/equipment.ts'
import { changeEquipment, EQUIPMENT_UNCHANGED, isNameTaken } from '../../equipment/equipmentChange.ts'
import type { EquipmentAction, EquipmentChanged } from '../../equipment/equipmentChange.ts'
import { DONE, fail, succeed } from '../../../domain/outcome.ts'
import type { Outcome } from '../../../domain/outcome.ts'
import type { WorkoutState } from '../../../domain/workouts.ts'
import { openRestRecord } from '../../rest-timer/restRecord.ts'
import type { RestRecord } from '../../rest-timer/restRecord.ts'
import { changeSettings } from '../../settings/settings.ts'
import type { Settings, SettingsChange } from '../../settings/settings.ts'
import { createStorageSession } from '../../storage/session.ts'
import type { AppData, ApplyMode, Exported, StorageSession, StoreName } from '../../storage/session.ts'
import type { BrowserStorage } from '../../storage/storageText.ts'
import type { StorageWarningReporter } from '../../storage/warning.ts'
import type { StoreAccess } from '../../sync/sync.ts'
import { IMPORT_READ_ONLY, NOTHING_TO_EXPORT, NOTHING_TO_EXPORT_AFTER_ERROR } from './messages.ts'
import { openAccess } from './open.ts'
import { workoutReducer } from './workouts.ts'
import type { WorkoutAction } from './workouts.ts'
import type { Browser } from './open.ts'

interface PageView {
  readonly workouts: WorkoutState
  readonly equipment: EquipmentState
  readonly settings: Settings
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

const SWITCHES_IN_READ_ONLY: ReadonlySet<string> = new Set<WorkoutAction['type'] | EquipmentAction['type']>(['activatePlan', 'setActiveGym'])

export async function openPageData(browser: Browser, warning: StorageWarningReporter): Promise<PageData> {
  let unsaved = false
  let unsavedStores: ReadonlySet<StoreName> = new Set()
  const saveNow = () => {
    if (!unsaved) return
    unsaved = false
    unsavedStores = saveChanged(saved, view, unsavedStores)
    saved = view
  }
  browser.window.addEventListener('pagehide', saveNow)
  browser.document.addEventListener('visibilitychange', saveNow)
  const { access, storage, exportable } = await openAccess(browser, warning)
  browser.onExportable(exportable)
  const session = createStorageSession(storage, warning)
  const opened = session.openAll()
  const { exercises, workoutPlans, workoutSessions, equipment, settings } = opened.data
  let view: PageView = { workouts: { exercises, ...workoutPlans, sessions: workoutSessions }, equipment, settings }
  let saved = view
  unsavedStores = new Set(session.saveMigrated(opened))
  const rules = rulesFor(access)
  const allows: Allows = { change: rules.change, export: rules.exporting.ok, import: rules.import }
  const listeners = new Set<() => void>()

  function saveChanged(from: PageView, to: PageView, retry: ReadonlySet<StoreName>): ReadonlySet<StoreName> {
    const was = from.workouts
    const { workouts } = to
    const left = new Set<StoreName>()
    const save = <N extends StoreName>(name: N, changed: boolean, value: AppData[N], mayWrite: boolean) => {
      if (!changed && !retry.has(name)) return
      if (!mayWrite || !session.saveStore(name, value)) left.add(name)
    }
    save('exercises', workouts.exercises !== was.exercises, workouts.exercises, true)
    const exercisesStored = !left.has('exercises')
    save('workoutPlans', workouts.plans !== was.plans || workouts.activePlanId !== was.activePlanId, { plans: workouts.plans, activePlanId: workouts.activePlanId }, exercisesStored)
    save('workoutSessions', workouts.sessions !== was.sessions, workouts.sessions, exercisesStored)
    save('equipment', to.equipment !== from.equipment, to.equipment, true)
    save('settings', to.settings !== from.settings, to.settings, true)
    return left
  }

  const mayApply = (action: { readonly type: string }) => allows.change || SWITCHES_IN_READ_ONLY.has(action.type)

  function apply(action: { readonly type: string }, change: (from: PageView) => PageView): void {
    if (!mayApply(action)) return
    show(change(view))
  }

  function show(next: PageView): void {
    if (next.workouts === view.workouts && next.equipment === view.equipment && next.settings === view.settings) return
    view = next
    if (allows.change && !unsaved) {
      unsaved = true
      browser.afterPaint(saveNow)
    }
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
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    changeWorkouts: (action) => apply(action, (from) => ({ ...from, workouts: workoutReducer(from.workouts, action) })),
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
