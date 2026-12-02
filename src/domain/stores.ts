import { freshEquipment } from './equipment.ts'
import type { EquipmentState } from './equipment.ts'
import { EQUIPMENT_SCHEMA_VERSION, parseEquipment } from './equipmentStorage.ts'
import type { StorageLike } from './persistence.ts'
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

export const serializeStore = <T>(def: StoreDef<T>, value: T): string => def.serialize?.(value) ?? JSON.stringify({ version: def.version, ...def.toDoc(value) })

export const mapStores = (fn: <N extends StoreName>(name: N, def: StoreDef<AppData[N]>) => AppData[N]): AppData =>
  Object.fromEntries(STORE_NAMES.map(<N extends StoreName>(name: N) => [name, fn(name, storeDef(name))])) as AppData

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

export interface OpenedStores {
  readonly data: AppData
  readonly migrated: readonly StoreName[]
}
