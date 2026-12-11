import type { EquipmentState } from '../../equipment/equipment.ts'
import { changeEquipment } from '../../equipment/equipmentChange.ts'
import type { EquipmentAction } from '../../equipment/equipmentChange.ts'
import { DONE, fail, succeed } from '../../../domain/outcome.ts'
import type { Outcome } from '../../../domain/outcome.ts'
import type { WorkoutState } from '../../../domain/workouts.ts'
import { createStorageSession } from '../../storage/session.ts'
import type { AppData, ApplyMode, Exported, StorageSession } from '../../storage/session.ts'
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
  readonly current: () => PageView
  readonly subscribe: (listener: () => void) => () => void
  readonly changeWorkouts: (action: WorkoutAction) => void
  readonly changeEquipment: (action: EquipmentAction) => void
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

function equipmentAfter(state: EquipmentState, action: EquipmentAction): EquipmentState {
  const next = changeEquipment(state, action)
  switch (next.kind) {
    case 'accepted':
      return next.state
    case 'unchanged':
      return state
    case 'refused':
      console.error(`Material change ${next.reason.change} refused`, next.reason.rule)
      return state
  }
}

const SWITCHES_IN_READ_ONLY: ReadonlySet<string> = new Set<WorkoutAction['type'] | EquipmentAction['type']>(['activatePlan', 'setActiveGym'])

export async function openPageData(browser: Browser, warning: StorageWarningReporter): Promise<PageData> {
  let unsaved = false
  const saveNow = () => {
    if (!unsaved) return
    unsaved = false
    saveChanged(saved, view)
    saved = view
  }
  browser.window.addEventListener('pagehide', saveNow)
  browser.document.addEventListener('visibilitychange', saveNow)
  const { access, storage, exportable } = await openAccess(browser, warning)
  browser.onExportable(exportable)
  const session = createStorageSession(storage, warning)
  const opened = session.openAll()
  const { exercises, workoutPlans, workoutSessions, equipment } = opened.data
  let view: PageView = { workouts: { exercises, ...workoutPlans, sessions: workoutSessions }, equipment }
  let saved = view
  session.saveMigrated(opened)
  const rules = rulesFor(access)
  const allows: Allows = { change: rules.change, export: rules.exporting.ok, import: rules.import }
  const listeners = new Set<() => void>()

  function saveChanged(from: PageView, to: PageView): void {
    const was = from.workouts
    const { workouts } = to
    if (workouts.exercises !== was.exercises) session.saveStore('exercises', workouts.exercises)
    if (workouts.plans !== was.plans || workouts.activePlanId !== was.activePlanId) session.saveStore('workoutPlans', { plans: workouts.plans, activePlanId: workouts.activePlanId })
    if (workouts.sessions !== was.sessions) session.saveStore('workoutSessions', workouts.sessions)
    if (to.equipment !== from.equipment) session.saveStore('equipment', to.equipment)
  }

  function apply(action: { readonly type: string }, change: (from: PageView) => PageView): void {
    if (!allows.change && !SWITCHES_IN_READ_ONLY.has(action.type)) return
    const next = change(view)
    if (next.workouts === view.workouts && next.equipment === view.equipment) return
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
    current: () => view,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    changeWorkouts: (action) => apply(action, (from) => ({ ...from, workouts: workoutReducer(from.workouts, action) })),
    changeEquipment: (action) => apply(action, (from) => ({ ...from, equipment: equipmentAfter(from.equipment, action) })),
    stored: savedFirst(session.loadAll),
    exportBackup: savedFirst((now: Date) => (rules.exporting.ok ? succeed(session.exportBackup(now)) : rules.exporting)),
    importBackup: savedFirst((incoming: AppData, mode: ApplyMode) => (allows.import ? session.restore(incoming, mode) : fail(IMPORT_READ_ONLY))),
  }
}
