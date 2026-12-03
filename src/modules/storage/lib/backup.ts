import { isRecord } from '../../../domain/records.ts'
import { preserveCopy, removeItem, saveItem } from './persistence.ts'
import type { RemovableStorage, StorageLike } from './persistence.ts'
import type { SaveReport, StorageWarningReporter } from './warning.ts'
import { STORE_ADDRESSES } from '../addresses.ts'
import type { StoreAddress } from '../addresses.ts'
import { mapStores, readStoreDocument, storeDef, STORE_NAMES, STORES } from './stores.ts'
import type { AppData, StoreName } from './stores.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { mergeEquipment } from '../../../domain/equipment.ts'
import { findExercise } from '../../../domain/names.ts'
import { DONE, fail, succeed } from '../../../domain/outcome.ts'
import type { Outcome } from '../../../domain/outcome.ts'
import { mapPlanDays } from '../../../domain/workoutReducer.ts'
import type { Exercise } from '../../../domain/workouts.ts'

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

function exportedDocument(storage: StorageLike, name: StoreName): Exporting {
  try {
    const read = readStoreDocument(storage, storeDef(name))
    switch (read.kind) {
      case 'absent':
        return { kind: 'absent' }
      case 'failed':
      case 'unreadable':
        return { kind: 'leftOut' }
      case 'read':
        return { kind: 'read', doc: read.doc }
    }
  } catch (error) {
    console.error(`Export could not read ${name}`, error)
    return { kind: 'leftOut' }
  }
}

export function exportBackupFrom(storage: StorageLike, now: Date): Exported {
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
  if (!isRecord(raw) || raw.app !== BACKUP_APP) return fail('Este ficheiro não é uma cópia de segurança do Treino.')
  if (raw.version !== BACKUP_VERSION) return fail('Esta cópia de segurança é de uma versão que a app não conhece.')
  if (!isRecord(raw.stores)) return fail('A cópia de segurança está danificada: faltam os dados.')
  const stores = raw.stores
  let invalidLabel: string | undefined
  const data = mapStores((name, { label, parse, fresh }) => {
    const doc = stores[name]
    const value = doc === undefined ? fresh() : parse(doc)
    if (value !== null) return value
    invalidLabel ??= label
    return fresh()
  })
  if (invalidLabel !== undefined) return fail(`A cópia de segurança está danificada: os dados de ${invalidLabel} não são válidos. Não foi alterado nada.`)
  return succeed(data)
}

const clashError = (first: Exercise, second: Exercise, mine: Exercise) =>
  `Não foi possível juntar: os exercícios “${first.name}” e “${second.name}” do ficheiro são ambos o teu “${mine.name}”. Não foi alterado nada.`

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
  const map = <T extends { exerciseId: ExerciseId }>(rows: readonly T[]): T[] => rows.map((r) => ({ ...r, exerciseId: mapId(r.exerciseId) }))

  const addedPlans = newPlans.map((p) => mapPlanDays(p, (d) => ({ ...d, exercises: map(d.exercises) })))
  const plans = [...current.workoutPlans.plans, ...addedPlans]
  const addedSessions = newSessions.map((s) => {
    const session = { ...s, exercises: map(s.exercises) }
    if (!s.after) return session
    return { ...session, after: s.after.map((a) => ({ ...a, exerciseId: a.exerciseId && mapId(a.exerciseId) })) }
  })
  return succeed({
    exercises,
    workoutPlans: { plans, activePlanId: current.workoutPlans.activePlanId ?? plans[0]?.id ?? null },
    workoutSessions: [...current.workoutSessions, ...addedSessions],
  })
}

function mergeBackup(current: AppData, incoming: AppData): Outcome<AppData> {
  const workouts = mergeWorkouts(current, incoming)
  if (!workouts.ok) return workouts
  return succeed({ ...workouts.value, equipment: mergeEquipment(current.equipment, incoming.equipment) })
}

const APPLY_FAILED = 'Não foi possível guardar os dados: o armazenamento do navegador não tem espaço. Não foi alterado nada.'
const UNREAD = 'Não foi possível ler os dados deste navegador. Recarrega a página antes de importar. Não foi alterado nada.'
const COPY_FAILED = 'Não foi possível guardar uma cópia dos dados atuais antes de os substituir: o armazenamento do navegador não tem espaço. Não foi alterado nada.'
const RESTORE_FAILED = 'Não foi possível guardar os dados e também não foi possível repor os anteriores. Exporta uma cópia antes de recarregar.'

export type ApplyMode = 'merge' | 'replace'

type Snapshot = readonly (readonly [StoreAddress, string | null])[]

interface Restoring {
  readonly storage: RemovableStorage
  readonly warning: StorageWarningReporter
  readonly loadAll: () => AppData
  readonly saveStore: <N extends StoreName>(name: N, value: AppData[N]) => boolean
}

function readSnapshot(warning: StorageWarningReporter, storage: StorageLike): Snapshot | null {
  const snapshot: (readonly [StoreAddress, string | null])[] = []
  for (const address of STORE_ADDRESSES) {
    try {
      snapshot.push([address, storage.getItem(address)])
    } catch {
      warning.reportUnread(address)
      return null
    }
  }
  return snapshot
}

function keepReplacedCopies(storage: StorageLike, snapshot: Snapshot): boolean {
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
  return fail(putBack(warning, storage, snapshot) ? APPLY_FAILED : RESTORE_FAILED)
}

function putBack(warning: SaveReport, storage: RemovableStorage, snapshot: Snapshot): boolean {
  const refusalsOnly: SaveReport = {
    reportSave(address, saved) {
      if (!saved) warning.reportSave(address, false)
    },
  }
  return snapshot.map(([address, raw]) => (raw === null ? removeItem(refusalsOnly, storage, address) : saveItem(refusalsOnly, storage, address, raw, address))).every(Boolean)
}
