import { isRecord } from './records.ts'
import { preserveCopy } from './persistence.ts'
import type { RemovableStorage, StorageLike } from './persistence.ts'
import { mapStores, saveStore, storeDef, STORE_NAMES, STORES } from './stores.ts'
import { unreadStores } from './storageHealth.ts'
import type { AppData, StoreName } from './stores.ts'
import type { ExerciseId } from './types.ts'
import { mergeEquipment } from './equipment.ts'
import { findExercise } from './names.ts'
import { mapPlanDays } from './workoutReducer.ts'
import { afterEffectKey } from './workouts.ts'

const BACKUP_APP = 'workout-tracking'
const BACKUP_VERSION = 1

export type ParsedBackup = { ok: true; data: AppData } | { ok: false; error: string }

export interface BackupFile {
  readonly app: typeof BACKUP_APP
  readonly version: typeof BACKUP_VERSION
  readonly exportedAt: string
  readonly stores: Readonly<Partial<Record<StoreName, unknown>>>
}

export interface Exported {
  readonly file: BackupFile
  readonly skipped: readonly StoreName[]
}

function readDocument(storage: StorageLike, key: string, parse: (doc: unknown) => unknown): { doc: unknown } | 'absent' | 'unreadable' {
  try {
    const text = storage.getItem(key)
    if (!text) return 'absent'
    const doc: unknown = JSON.parse(text)
    return parse(doc) === null ? 'unreadable' : { doc }
  } catch {
    return 'unreadable'
  }
}

export function exportBackup(storage: StorageLike, now: Date = new Date()): Exported {
  const stores: Record<string, unknown> = {}
  const skipped: StoreName[] = []
  for (const name of STORE_NAMES) {
    const { key, parse } = STORES[name]
    const read = readDocument(storage, key, parse)
    if (read === 'unreadable') skipped.push(name)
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

const uniqueBy = <T>(items: readonly T[], key: (item: T) => string): T[] => items.filter((item, i) => items.findIndex((other) => key(other) === key(item)) === i)

function mergeWorkouts(current: AppData, incoming: AppData): Pick<AppData, 'exercises' | 'workoutPlans' | 'workoutSessions'> {
  const exercises = [...current.exercises]
  const same = new Map<ExerciseId, ExerciseId>()
  for (const e of incoming.exercises) {
    const existing = exercises.find((x) => x.id === e.id) ?? findExercise(exercises, e.name)
    if (existing) same.set(e.id, existing.id)
    else exercises.push(e)
  }
  const map = <T extends { exerciseId: ExerciseId }>(rows: readonly T[]): T[] =>
    uniqueBy(
      rows.map((r) => ({ ...r, exerciseId: same.get(r.exerciseId) ?? r.exerciseId })),
      (r) => r.exerciseId,
    )

  const planIds = new Set(current.workoutPlans.plans.map((p) => p.id))
  const addedPlans = incoming.workoutPlans.plans
    .filter((p) => !planIds.has(p.id))
    .map((p) => mapPlanDays(p, (d) => ({ ...d, exercises: map(d.exercises) })))
  const plans = [...current.workoutPlans.plans, ...addedPlans]
  const sessionIds = new Set(current.workoutSessions.map((s) => s.id))
  const addedSessions = incoming.workoutSessions
    .filter((s) => !sessionIds.has(s.id))
    .map((s) => {
      const session = { ...s, exercises: map(s.exercises) }
      if (!s.after) return session
      const after = uniqueBy(
        s.after.map((a) => ({ ...a, exerciseId: a.exerciseId && (same.get(a.exerciseId) ?? a.exerciseId) })),
        afterEffectKey,
      )
      return { ...session, after }
    })
  return {
    exercises,
    workoutPlans: { plans, activePlanId: current.workoutPlans.activePlanId ?? plans[0]?.id ?? null },
    workoutSessions: [...current.workoutSessions, ...addedSessions],
  }
}

export function mergeBackup(current: AppData, incoming: AppData): AppData {
  return {
    ...mergeWorkouts(current, incoming),
    equipment: mergeEquipment(current.equipment, incoming.equipment),
  }
}

export type ApplyResult = { ok: true } | { ok: false; error: string }

const APPLY_FAILED = 'Não foi possível guardar os dados: o armazenamento do navegador não tem espaço. Não foi alterado nada.'
const UNREAD = 'Não foi possível ler os dados deste navegador. Recarrega a página antes de importar. Não foi alterado nada.'
const COPY_FAILED = 'Não foi possível guardar uma cópia dos dados atuais antes de os substituir: o armazenamento do navegador não tem espaço. Não foi alterado nada.'
const RESTORE_FAILED = 'Não foi possível guardar os dados e também não foi possível repor os anteriores. Exporte uma cópia antes de recarregar.'

export type ApplyMode = 'merge' | 'replace'

function keepReplacedCopies(storage: StorageLike, snapshot: readonly (readonly [string, string | null])[]): boolean {
  return snapshot.every(([key, raw]) => raw === null || raw === '' || preserveCopy(storage, key, raw, 'replaced'))
}

export function writeAll(data: AppData, storage: RemovableStorage, mode: ApplyMode): ApplyResult {
  if (unreadStores().length > 0) return { ok: false, error: UNREAD }
  const snapshot = STORE_NAMES.map((name) => [STORES[name].key, storage.getItem(STORES[name].key)] as const)
  if (mode === 'replace' && !keepReplacedCopies(storage, snapshot)) return { ok: false, error: COPY_FAILED }
  if (STORE_NAMES.every(<N extends StoreName>(name: N) => saveStore(storeDef(name), data[name], storage))) return { ok: true }
  let restored = true
  for (const [key, raw] of snapshot) {
    try {
      if (raw === null) storage.removeItem(key)
      else storage.setItem(key, raw)
    } catch {
      restored = false
    }
  }
  return { ok: false, error: restored ? APPLY_FAILED : RESTORE_FAILED }
}
