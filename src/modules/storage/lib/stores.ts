import { freshEquipment } from '../../../domain/equipment.ts'
import type { EquipmentState } from '../../../domain/equipment.ts'
import { EQUIPMENT_SCHEMA_VERSION, parseEquipment } from '../../../domain/equipmentStorage.ts'
import { readJson } from './persistence.ts'
import type { StorageLike } from './persistence.ts'
import { STORE_ADDRESS } from '../addresses.ts'
import type { StoreAddress } from '../addresses.ts'
import { EXERCISES_SCHEMA_VERSION, parseExercises, parseWorkoutPlans, parseWorkoutSessions, WORKOUT_PLANS_SCHEMA_VERSION, WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import type { Exercise, WorkoutPlanState, WorkoutSession } from '../../../domain/workouts.ts'

export interface StoreDef<T> {
  readonly key: StoreAddress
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
    key: STORE_ADDRESS.exercises,
    label: 'exercícios',
    version: EXERCISES_SCHEMA_VERSION,
    parse: parseExercises,
    toDoc: (exercises) => ({ exercises }),
    fresh: () => [],
  }),
  workoutPlans: store<WorkoutPlanState>({
    key: STORE_ADDRESS.workoutPlans,
    label: 'planos de treino',
    version: WORKOUT_PLANS_SCHEMA_VERSION,
    parse: parseWorkoutPlans,
    toDoc: ({ plans, activePlanId }) => ({ plans, activePlanId }),
    fresh: () => ({ plans: [], activePlanId: null }),
  }),
  workoutSessions: store<readonly WorkoutSession[]>({
    key: STORE_ADDRESS.workoutSessions,
    label: 'treinos',
    version: WORKOUT_SESSIONS_SCHEMA_VERSION,
    parse: parseWorkoutSessions,
    toDoc: (sessions) => ({ sessions }),
    fresh: () => [],
    serialize: (sessions) => `{"version":${WORKOUT_SESSIONS_SCHEMA_VERSION},"sessions":[${sessions.map(sessionJson).join(',')}]}`,
  }),
  equipment: store<EquipmentState>({
    key: STORE_ADDRESS.equipment,
    label: 'material',
    version: EQUIPMENT_SCHEMA_VERSION,
    parse: parseEquipment,
    toDoc: ({ custom, gyms, activeGymId, needs }) => ({ custom, gyms, activeGymId, needs }),
    fresh: freshEquipment,
  }),
} satisfies Record<keyof typeof STORE_ADDRESS, unknown>

export type StoreName = keyof typeof STORES

const isStoreName = (v: unknown): v is StoreName => typeof v === 'string' && Object.hasOwn(STORES, v)

export const STORE_NAMES: readonly StoreName[] = Object.keys(STORES).filter(isStoreName)

export type AppData = { readonly [N in StoreName]: (typeof STORES)[N] extends StoreDef<infer T> ? T : never }

export type StoreDefs = { readonly [N in StoreName]: StoreDef<AppData[N]> }

const STORE_DEFS: StoreDefs = STORES

export const storeDef = <N extends StoreName>(name: N): StoreDef<AppData[N]> => STORE_DEFS[name]

export const serializeStore = <T>(def: StoreDef<T>, value: T): string => def.serialize?.(value) ?? JSON.stringify({ version: def.version, ...def.toDoc(value) })

export function mapStores(fn: <N extends StoreName>(name: N, def: StoreDef<AppData[N]>) => AppData[N]): AppData {
  const one = <N extends StoreName>(name: N) => fn(name, storeDef(name))
  return { exercises: one('exercises'), workoutPlans: one('workoutPlans'), workoutSessions: one('workoutSessions'), equipment: one('equipment') }
}

export type StoreRead<T> =
  | { readonly kind: 'failed' }
  | { readonly kind: 'absent' }
  | { readonly kind: 'unreadable'; readonly text: string }
  | { readonly kind: 'read'; readonly doc: unknown; readonly value: T; readonly text: string }

export function readStoreDocument<T>(storage: StorageLike, def: StoreDef<T>): StoreRead<T> {
  const read = readJson(storage, def.key)
  if (read.kind !== 'parsed') return read
  const value = def.parse(read.doc)
  return value === null ? { kind: 'unreadable', text: read.text } : { kind: 'read', doc: read.doc, value, text: read.text }
}

export interface OpenedStores {
  readonly data: AppData
  readonly migrated: readonly StoreName[]
}
