import { isRecord } from './records.ts'
import { preserveCopy, saveItem } from './persistence.ts'
import type { RemovableStorage, StorageLike } from './persistence.ts'
import type { SaveReport } from './storageHealth.ts'
import type { StoreKey } from './storeKeys.ts'
import type { StorageSession } from './storageSession.ts'
import { mapStores, readStoreDocument, storeDef, STORE_NAMES, STORES } from './stores.ts'
import type { AppData, StoreDefs, StoreName } from './stores.ts'
import type { ExerciseId } from './types.ts'
import { mergeEquipment } from './equipment.ts'
import { findExercise } from './names.ts'
import { mapPlanDays } from './workoutReducer.ts'
import type { Exercise } from './workouts.ts'

const BACKUP_APP = 'workout-tracking'
const BACKUP_VERSION = 1

type Outcome<T> = { ok: true; data: T } | { ok: false; error: string }

type ParsedBackup = Outcome<AppData>

interface BackupFile {
  readonly app: typeof BACKUP_APP
  readonly version: typeof BACKUP_VERSION
  readonly exportedAt: string
  readonly stores: Readonly<Partial<Record<StoreName, unknown>>>
}

interface Exported {
  readonly file: BackupFile
  readonly skipped: readonly StoreName[]
}

function exportedDocument<N extends StoreName>(storage: StorageLike, defs: StoreDefs, name: N): { doc: unknown } | 'absent' | 'left out' {
  try {
    const read = readStoreDocument(storage, defs[name])
    switch (read.kind) {
      case 'absent':
        return 'absent'
      case 'failed':
      case 'unreadable':
        return 'left out'
      case 'read':
        return { doc: read.doc }
    }
  } catch (error) {
    console.error(error)
    return 'left out'
  }
}

export function exportBackup(storage: StorageLike, defs: StoreDefs, now: Date = new Date()): Exported {
  const stores: Record<string, unknown> = {}
  const skipped: StoreName[] = []
  for (const name of STORE_NAMES) {
    const read = exportedDocument(storage, defs, name)
    if (read === 'left out') skipped.push(name)
    else if (read !== 'absent') stores[name] = read.doc
  }
  return { file: { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now.toISOString(), stores }, skipped }
}

export function parseBackup(raw: unknown): ParsedBackup {
  if (!isRecord(raw) || raw.app !== BACKUP_APP) return { ok: false, error: 'Este ficheiro não é uma cópia de segurança do Treino.' }
  if (raw.version !== BACKUP_VERSION) return { ok: false, error: 'Esta cópia de segurança é de uma versão que a app não conhece.' }
  if (!isRecord(raw.stores)) return { ok: false, error: 'A cópia de segurança está danificada: faltam os dados.' }
  const stores = raw.stores
  let invalidLabel: string | undefined
  const data = mapStores((name, { label, parse, fresh }) => {
    const doc = stores[name]
    const value = doc === undefined ? fresh() : parse(doc)
    if (value !== null) return value
    invalidLabel ??= label
    return fresh()
  })
  if (invalidLabel !== undefined) return { ok: false, error: `A cópia de segurança está danificada: os dados de ${invalidLabel} não são válidos. Não foi alterado nada.` }
  return { ok: true, data }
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
    if (first) return { ok: false, error: clashError(first, e, existing) }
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
    if (first && mine) return { ok: false, error: clashError(first, mine, mine) }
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
  return {
    ok: true,
    data: {
      exercises,
      workoutPlans: { plans, activePlanId: current.workoutPlans.activePlanId ?? plans[0]?.id ?? null },
      workoutSessions: [...current.workoutSessions, ...addedSessions],
    },
  }
}

export function mergeBackup(current: AppData, incoming: AppData): Outcome<AppData> {
  const workouts = mergeWorkouts(current, incoming)
  if (!workouts.ok) return workouts
  return { ok: true, data: { ...workouts.data, equipment: mergeEquipment(current.equipment, incoming.equipment) } }
}

type ApplyResult = { ok: true } | { ok: false; error: string }

const APPLY_FAILED = 'Não foi possível guardar os dados: o armazenamento do navegador não tem espaço. Não foi alterado nada.'
const UNREAD = 'Não foi possível ler os dados deste navegador. Recarrega a página antes de importar. Não foi alterado nada.'
const COPY_FAILED = 'Não foi possível guardar uma cópia dos dados atuais antes de os substituir: o armazenamento do navegador não tem espaço. Não foi alterado nada.'
const RESTORE_FAILED = 'Não foi possível guardar os dados e também não foi possível repor os anteriores. Exporte uma cópia antes de recarregar.'

export type ApplyMode = 'merge' | 'replace'

type Snapshot = readonly (readonly [StoreKey, string | null])[]

function readSnapshot(session: StorageSession, storage: StorageLike): Snapshot | null {
  const snapshot: (readonly [StoreKey, string | null])[] = []
  for (const name of STORE_NAMES) {
    const { key } = STORES[name]
    try {
      snapshot.push([key, storage.getItem(key)])
    } catch {
      session.reportUnread(key)
      return null
    }
  }
  return snapshot
}

function keepReplacedCopies(storage: StorageLike, snapshot: Snapshot): boolean {
  return snapshot.every(([key, raw]) => !raw || preserveCopy(storage, key, raw, 'replaced'))
}

export function writeAll(session: StorageSession, data: AppData, storage: RemovableStorage, mode: ApplyMode): ApplyResult {
  if (session.unreadStores().length > 0) return { ok: false, error: UNREAD }
  const snapshot = readSnapshot(session, storage)
  if (snapshot === null) return { ok: false, error: UNREAD }
  if (mode === 'replace' && !keepReplacedCopies(storage, snapshot)) return { ok: false, error: COPY_FAILED }
  let saved: boolean
  try {
    saved = STORE_NAMES.every(<N extends StoreName>(name: N) => session.saveStore(storeDef(name), data[name], storage))
  } catch (bug) {
    restore(session, storage, snapshot)
    throw bug
  }
  if (saved) return { ok: true }
  return { ok: false, error: restore(session, storage, snapshot) ? APPLY_FAILED : RESTORE_FAILED }
}

function removeItem(failures: SaveReport, storage: RemovableStorage, key: StoreKey): boolean {
  try {
    storage.removeItem(key)
    return true
  } catch {
    failures.reportSave(key, false)
    return false
  }
}

function restore(session: StorageSession, storage: RemovableStorage, snapshot: Snapshot): boolean {
  const failures: SaveReport = {
    reportSave(key, saved) {
      if (!saved) session.reportSave(key, false)
    },
  }
  return snapshot.map(([key, raw]) => (raw === null ? removeItem(failures, storage, key) : saveItem(failures, storage, key, raw))).every(Boolean)
}
