import { isRecord } from '../../../domain/records.ts'
import { preserveCopy, refusedByStorage, removeItem, saveItem } from './persistence.ts'
import type { BrowserStorage, StorageLike } from './persistence.ts'
import type { SaveReport, StorageWarningReporter } from './warning.ts'
import { STORE_ADDRESSES } from '../addresses.ts'
import type { StoreAddress } from '../addresses.ts'
import { readStoreFrom, storeDef, STORE_NAMES, STORES } from './stores.ts'
import type { AppData, StoreName } from './stores.ts'
import { readStoresTogether } from './readTogether.ts'
import type { StoreResult } from './readTogether.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { mergeEquipment } from '../../equipment/equipmentMerge.ts'
import { findExercise } from '../../../domain/names.ts'
import { DONE, fail, succeed } from '../../../domain/outcome.ts'
import type { Outcome } from '../../../domain/outcome.ts'
import { mergePlans } from '../../workout-plan/plansMerge.ts'
import { mergeSessions } from '../../workout-session/sessionsMerge.ts'
import type { Exercise } from '../../../domain/workouts.ts'
import { APPLY_FAILED, clashError, COPY_FAILED, EQUIPMENT_CLASH, invalidStore, NO_STORES, NOT_A_BACKUP, PLANS_CLASH, RESTORE_FAILED, SESSIONS_BREAK_A_RULE, UNKNOWN_VERSION, UNREAD } from './messages.ts'

const BACKUP_APP = 'workout-tracking'
const BACKUP_VERSION = 1

interface BackupFile {
  readonly app: typeof BACKUP_APP
  readonly version: typeof BACKUP_VERSION
  readonly exportedAt: string
  readonly stores: Readonly<Partial<Record<StoreName, unknown>>>
}

export interface Exported {
  readonly file: BackupFile
  readonly skipped: readonly string[]
}

type Exporting = { readonly kind: 'read'; readonly doc: unknown } | { readonly kind: 'absent' } | { readonly kind: 'leftOut' }

function exportedDocument(storage: Pick<Storage, 'getItem'>, name: StoreName): Exporting {
  const read = readStoreFrom(storage, storeDef(name))
  switch (read.kind) {
    case 'absent':
      return { kind: 'absent' }
    case 'failed':
      console.error(`Reading ${STORES[name].address} failed`, read.error)
      return { kind: 'leftOut' }
    case 'retired':
    case 'unreadable':
      return { kind: 'leftOut' }
    case 'read':
      return { kind: 'read', doc: read.doc }
  }
}

export function exportBackupFrom(storage: Pick<Storage, 'getItem'>, now: Date): Exported {
  const stores: Record<string, unknown> = {}
  const skipped: string[] = []
  for (const name of STORE_NAMES) {
    const read = exportedDocument(storage, name)
    if (read.kind === 'leftOut') skipped.push(STORES[name].label)
    else if (read.kind === 'read') stores[name] = read.doc
  }
  return { file: { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now.toISOString(), stores }, skipped }
}

export function parseBackup(raw: unknown): Outcome<AppData> {
  if (!isRecord(raw) || raw.app !== BACKUP_APP) return fail(NOT_A_BACKUP)
  if (raw.version !== BACKUP_VERSION) return fail(UNKNOWN_VERSION)
  if (!isRecord(raw.stores)) return fail(NO_STORES)
  const stores = raw.stores
  const text = (name: StoreName): string | null => (stores[name] === undefined ? null : JSON.stringify(stores[name]))
  const read = readStoresTogether({ exercises: text('exercises'), workoutPlans: text('workoutPlans'), workoutSessions: text('workoutSessions'), equipment: text('equipment'), settings: text('settings') })
  const invalid = STORE_NAMES.find((name) => isInvalid(read.results[name])) ?? STORE_NAMES.find((name) => read.results[name].kind === 'unknownExercise')
  return invalid === undefined ? succeed(read.data) : fail(invalidStore(STORES[invalid].label))
}

const isInvalid = ({ kind }: StoreResult): boolean => kind === 'unreadable' || kind === 'retired'

function mergeWorkouts(current: AppData, incoming: AppData): Outcome<Pick<AppData, 'exercises' | 'workoutPlans' | 'workoutSessions'>> {
  const exercises = [...current.exercises]
  const same = new Map<ExerciseId, ExerciseId>()
  const claimed = new Map<ExerciseId, Exercise>()
  for (const e of incoming.exercises) {
    const existing = exercises.find((x) => x.id === e.id) ?? findExercise(exercises, e.name)
    if (!existing) {
      exercises.push(e)
      continue
    }
    const first = claimed.get(existing.id)
    if (first) return fail(clashError(first, e, existing))
    claimed.set(existing.id, e)
    same.set(e.id, existing.id)
  }
  const planIds = new Set(current.workoutPlans.plans.map((p) => p.id))
  const newPlans = incoming.workoutPlans.plans.filter((p) => !planIds.has(p.id))
  const sessionIds = new Set(current.workoutSessions.map((s) => s.id))
  const newSessions = incoming.workoutSessions.filter((s) => !sessionIds.has(s.id))
  const rowIds = [
    ...newPlans.flatMap((p) => p.blocks.flatMap((b) => b.days.flatMap((d) => d.exercises.map((r) => r.exerciseId)))),
    ...newSessions.flatMap((s) => s.exercises.map((r) => r.exerciseId)),
  ]
  for (const id of rowIds) {
    const first = same.has(id) ? undefined : claimed.get(id)
    const mine = first && current.exercises.find((x) => x.id === id)
    if (first && mine) return fail(clashError(first, mine, mine))
  }
  const mapId = (id: ExerciseId) => same.get(id) ?? id
  const plans = mergePlans(current.workoutPlans, incoming.workoutPlans.plans, mapId)
  if (plans.kind === 'refused') return fail(PLANS_CLASH)
  const sessions = mergeSessions(current.workoutSessions, incoming.workoutSessions, mapId)
  if (sessions.kind === 'refused') return fail(SESSIONS_BREAK_A_RULE)
  return succeed({ exercises, workoutPlans: plans.plans, workoutSessions: sessions.sessions })
}

function mergeBackup(current: AppData, incoming: AppData): Outcome<AppData> {
  const workouts = mergeWorkouts(current, incoming)
  if (!workouts.ok) return workouts
  const equipment = mergeEquipment(current.equipment, incoming.equipment)
  if (equipment.kind === 'refused') return fail(EQUIPMENT_CLASH)
  return succeed({ ...workouts.value, equipment: equipment.equipment, settings: current.settings })
}

export type ApplyMode = 'merge' | 'replace'

type Snapshot = readonly (readonly [StoreAddress, string | null])[]

interface Restoring {
  readonly storage: BrowserStorage
  readonly warning: StorageWarningReporter
  readonly loadAll: () => AppData
  readonly saveStore: <N extends StoreName>(name: N, value: AppData[N]) => boolean
}

function readSnapshot(warning: StorageWarningReporter, storage: Pick<Storage, 'getItem'>): Snapshot | null {
  const snapshot: (readonly [StoreAddress, string | null])[] = []
  for (const address of STORE_ADDRESSES) {
    try {
      snapshot.push([address, storage.getItem(address)])
    } catch (error) {
      refusedByStorage(error)
      warning.reportUnread(address, error)
      return null
    }
  }
  return snapshot
}

function keepReplacedCopies(storage: BrowserStorage, snapshot: Snapshot): boolean {
  return snapshot.every(([address, raw]) => !raw || preserveCopy(storage, address, raw, 'replaced'))
}

export function restoreBackup(restoring: Restoring, incoming: AppData, mode: ApplyMode): Outcome<void> {
  const next = mode === 'replace' ? succeed(incoming) : mergeBackup(restoring.loadAll(), incoming)
  return next.ok ? writeAll(restoring, next.value, mode) : next
}

function writeAll({ storage, warning, saveStore }: Restoring, data: AppData, mode: ApplyMode): Outcome<void> {
  if (warning.unreadStores().length > 0) return fail(UNREAD)
  const snapshot = readSnapshot(warning, storage)
  if (snapshot === null) return fail(UNREAD)
  if (mode === 'replace' && !keepReplacedCopies(storage, snapshot)) return fail(COPY_FAILED)
  let saved: boolean
  try {
    saved = STORE_NAMES.every(<N extends StoreName>(name: N) => saveStore(name, data[name]))
  } catch (bug) {
    putBack(warning, storage, snapshot)
    throw bug
  }
  if (saved) return DONE
  const restored = putBack(warning, storage, snapshot)
  if (!restored) return fail(RESTORE_FAILED)
  return fail(warning.unreadStores().length > 0 ? UNREAD : APPLY_FAILED)
}

function putBack(warning: SaveReport, storage: StorageLike & Pick<Storage, 'removeItem'>, snapshot: Snapshot): boolean {
  const refusalsOnly: SaveReport = {
    reportSave(address, saved) {
      if (!saved) warning.reportSave(address, false)
    },
  }
  return snapshot.map(([address, raw]) => (raw === null ? removeItem(refusalsOnly, storage, address) : saveItem(refusalsOnly, storage, address, raw, address))).every(Boolean)
}
