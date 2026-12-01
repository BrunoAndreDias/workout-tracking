import { freshEquipment } from './equipment.ts'
import type { EquipmentState } from './equipment.ts'
import { EQUIPMENT_SCHEMA_VERSION, parseEquipment } from './equipmentStorage.ts'
import { defaultStorage, preserveCopy } from './persistence.ts'
import type { CopyReason, StorageLike } from './persistence.ts'
import { isRecord } from './records.ts'
import { reportSave, reportUnread, unreadStores } from './storageHealth.ts'
import { STORE_KEY } from './storeKeys.ts'
import type { StoreKey } from './storeKeys.ts'
import { EXERCISES_SCHEMA_VERSION, parseExercises, parseWorkoutPlans, parseWorkoutSessions, WORKOUT_PLANS_SCHEMA_VERSION, WORKOUT_SESSIONS_SCHEMA_VERSION } from './workoutStorage.ts'
import type { Exercise, WorkoutPlanState, WorkoutSession } from './workouts.ts'

export interface StoreDef<T> {
  readonly key: StoreKey
  readonly label: string
  readonly version: number
  parse(raw: unknown): T | null
  toDoc(value: T): object
  fresh(): T
  serialize?(value: T): string
}

const store = <T>(def: StoreDef<T>): StoreDef<T> => def

const sessionText = new WeakMap<WorkoutSession, string>()
const sessionJson = (session: WorkoutSession): string => {
  let text = sessionText.get(session)
  if (text === undefined) sessionText.set(session, (text = JSON.stringify(session)))
  return text
}

export const STORES = {
  exercises: store<readonly Exercise[]>({
    key: STORE_KEY.exercises,
    label: 'exercícios',
    version: EXERCISES_SCHEMA_VERSION,
    parse: parseExercises,
    toDoc: (exercises) => ({ exercises }),
    fresh: () => [],
  }),
  workoutPlans: store<WorkoutPlanState>({
    key: STORE_KEY.workoutPlans,
    label: 'planos de treino',
    version: WORKOUT_PLANS_SCHEMA_VERSION,
    parse: parseWorkoutPlans,
    toDoc: ({ plans, activePlanId }) => ({ plans, activePlanId }),
    fresh: () => ({ plans: [], activePlanId: null }),
  }),
  workoutSessions: store<readonly WorkoutSession[]>({
    key: STORE_KEY.workoutSessions,
    label: 'treinos',
    version: WORKOUT_SESSIONS_SCHEMA_VERSION,
    parse: parseWorkoutSessions,
    toDoc: (sessions) => ({ sessions }),
    fresh: () => [],
    serialize: (sessions) => `{"version":${WORKOUT_SESSIONS_SCHEMA_VERSION},"sessions":[${sessions.map(sessionJson).join(',')}]}`,
  }),
  equipment: store<EquipmentState>({
    key: STORE_KEY.equipment,
    label: 'material',
    version: EQUIPMENT_SCHEMA_VERSION,
    parse: parseEquipment,
    toDoc: ({ custom, gyms, activeGymId, needs }) => ({ custom, gyms, activeGymId, needs }),
    fresh: freshEquipment,
  }),
} satisfies Record<keyof typeof STORE_KEY, unknown>

export type StoreName = keyof typeof STORES

export const STORE_NAMES = Object.keys(STORES) as StoreName[]

export type AppData = { readonly [N in StoreName]: (typeof STORES)[N] extends StoreDef<infer T> ? T : never }

export type StoreDefs = { readonly [N in StoreName]: StoreDef<AppData[N]> }

const STORE_DEFS: StoreDefs = STORES

export const storeDef = <N extends StoreName>(name: N): StoreDef<AppData[N]> => STORE_DEFS[name]

export const mapStores = (fn: <N extends StoreName>(name: N, def: StoreDef<AppData[N]>) => AppData[N]): AppData =>
  Object.fromEntries(STORE_NAMES.map(<N extends StoreName>(name: N) => [name, fn(name, storeDef(name))])) as AppData

const readFrom = new WeakMap<object, string>()
const uncopied = new Map<StoreKey, { text: string; reason: CopyReason }>()

function keepCopy(storage: StorageLike, key: StoreKey, text: string, reason: CopyReason): void {
  if (preserveCopy(storage, key, text, reason)) uncopied.delete(key)
  else uncopied.set(key, { text, reason })
}

export type StoreRead<T> =
  | { readonly kind: 'failed' }
  | { readonly kind: 'absent' }
  | { readonly kind: 'unreadable'; readonly text: string }
  | { readonly kind: 'read'; readonly doc: unknown; readonly value: T; readonly text: string }

export function readStoreDocument<T>(storage: StorageLike, def: StoreDef<T>): StoreRead<T> {
  let text: string | null
  try {
    text = storage.getItem(def.key)
  } catch {
    return { kind: 'failed' }
  }
  if (!text) return { kind: 'absent' }
  let doc: unknown
  try {
    doc = JSON.parse(text)
  } catch {
    return { kind: 'unreadable', text }
  }
  const value = def.parse(doc)
  return value === null ? { kind: 'unreadable', text } : { kind: 'read', doc, value, text }
}

function readStore<T>(def: StoreDef<T>, storage: StorageLike | null): { value: T; migrated: boolean } {
  const read: StoreRead<T> = storage ? readStoreDocument(storage, def) : { kind: 'failed' }
  if (!storage || read.kind === 'failed') {
    reportUnread(def.key)
    return { value: def.fresh(), migrated: false }
  }
  uncopied.delete(def.key)
  switch (read.kind) {
    case 'absent':
      return { value: def.fresh(), migrated: false }
    case 'unreadable':
      keepCopy(storage, def.key, read.text, 'unreadable')
      return { value: def.fresh(), migrated: false }
    case 'read': {
      const migrated = isRecord(read.doc) && read.doc.version !== def.version
      if (migrated) keepCopy(storage, def.key, read.text, 'migrated')
      else if (typeof read.value === 'object' && read.value !== null) readFrom.set(read.value, read.text)
      return { value: read.value, migrated }
    }
  }
}

export const loadStore = <T>(def: StoreDef<T>, storage: StorageLike | null = defaultStorage()): T => readStore(def, storage).value

const serializeStore = <T>(def: StoreDef<T>, value: T): string => def.serialize?.(value) ?? JSON.stringify({ version: def.version, ...def.toDoc(value) })

export function saveStore<T>(def: StoreDef<T>, value: T, storage: StorageLike | null = defaultStorage()): boolean {
  if (unreadStores().includes(def.key)) return false
  if (!storage) return failSave(def.key)
  const stored = keepCopyAndRead(storage, def.key)
  if (stored === null) return failSave(def.key)
  const remembers = typeof value === 'object' && value !== null
  const readText = remembers ? readFrom.get(value) : undefined
  if (readText === undefined || stored.text !== readText) {
    const text = serializeStore(def, value)
    if (!writeItem(storage, def.key, text)) return failSave(def.key)
    if (remembers) readFrom.set(value, text)
  }
  reportSave(def.key, true)
  return true
}

function failSave(key: StoreKey): false {
  reportSave(key, false)
  return false
}

function keepCopyAndRead(storage: StorageLike, key: StoreKey): { text: string | null } | null {
  try {
    const original = uncopied.get(key)
    if (original && storage.getItem(key) === original.text && !preserveCopy(storage, key, original.text, original.reason)) return null
    uncopied.delete(key)
    return { text: storage.getItem(key) }
  } catch {
    return null
  }
}

function writeItem(storage: StorageLike, key: StoreKey, text: string): boolean {
  try {
    storage.setItem(key, text)
    return true
  } catch {
    return false
  }
}

export interface OpenedStores {
  readonly data: AppData
  readonly migrated: readonly StoreName[]
}

export function openAll(storage: StorageLike | null): OpenedStores {
  const migrated: StoreName[] = []
  const data = mapStores((name, def) => {
    const read = readStore(def, storage)
    if (read.migrated) migrated.push(name)
    return read.value
  })
  return { data, migrated }
}

export const loadAll = (storage: StorageLike | null = defaultStorage()): AppData => openAll(storage).data

export function saveMigrated({ data, migrated }: OpenedStores, storage: StorageLike | null): void {
  for (const name of migrated) saveStore(storeDef(name), data[name], storage)
}
