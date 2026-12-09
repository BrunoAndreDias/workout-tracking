import { freshEquipment } from '../../../domain/equipment.ts'
import type { EquipmentState } from '../../../domain/equipment.ts'
import { EQUIPMENT_SCHEMA_VERSION, parseEquipment } from '../../../domain/equipmentStorage.ts'
import { readJson } from './persistence.ts'
import { isRecord } from '../../../domain/records.ts'
import { STORE_ADDRESS } from '../addresses.ts'
import type { StoreAddress } from '../addresses.ts'
import { EXERCISES_SCHEMA_VERSION, parseExercises, parseWorkoutSessions, WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { parseWorkoutPlans, plansToDoc, WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'
import type { Exercise, WorkoutPlanState, WorkoutSession } from '../../../domain/workouts.ts'

export interface StoreDef<T> {
  readonly address: StoreAddress
  readonly label: string
  readonly version: number
  parse(raw: unknown): T | null
  toDoc(value: T): object
  fresh(): T
  readonly cachesItems: boolean
  readonly repairsNames: boolean
}

const store = <T>(def: StoreDef<T>): StoreDef<T> => def


export const STORE_NAMES = ['exercises', 'workoutPlans', 'workoutSessions', 'equipment'] as const

export type StoreName = (typeof STORE_NAMES)[number]

export const STORES = {
  exercises: store<readonly Exercise[]>({
    address: STORE_ADDRESS.exercises,
    label: 'exercícios',
    version: EXERCISES_SCHEMA_VERSION,
    parse: parseExercises,
    toDoc: (exercises) => ({ exercises }),
    fresh: () => [],
    cachesItems: false,
    repairsNames: true,
  }),
  workoutPlans: store<WorkoutPlanState>({
    address: STORE_ADDRESS.workoutPlans,
    label: 'planos de treino',
    version: WORKOUT_PLANS_SCHEMA_VERSION,
    parse: parseWorkoutPlans,
    toDoc: plansToDoc,
    fresh: () => ({ plans: [], activePlanId: null }),
    cachesItems: false,
    repairsNames: true,
  }),
  workoutSessions: store<readonly WorkoutSession[]>({
    address: STORE_ADDRESS.workoutSessions,
    label: 'treinos',
    version: WORKOUT_SESSIONS_SCHEMA_VERSION,
    parse: parseWorkoutSessions,
    toDoc: (sessions) => ({ sessions }),
    fresh: () => [],
    cachesItems: true,
    repairsNames: false,
  }),
  equipment: store<EquipmentState>({
    address: STORE_ADDRESS.equipment,
    label: 'material',
    version: EQUIPMENT_SCHEMA_VERSION,
    parse: parseEquipment,
    toDoc: ({ custom, gyms, activeGymId, needs }) => ({ custom, gyms, activeGymId, needs }),
    fresh: freshEquipment,
    cachesItems: false,
    repairsNames: true,
  }),
} satisfies Record<StoreName | keyof typeof STORE_ADDRESS, unknown>

export type AppData = { readonly [N in StoreName]: (typeof STORES)[N] extends StoreDef<infer T> ? T : never }

type StoreDefs = { readonly [N in StoreName]: StoreDef<AppData[N]> }

const STORE_DEFS: StoreDefs = STORES

export const storeDef = <N extends StoreName>(name: N): StoreDef<AppData[N]> => STORE_DEFS[name]

const itemText = new WeakMap<object, string>()

function itemJson(item: unknown): string {
  if (typeof item !== 'object' || item === null) return JSON.stringify(item)
  let text = itemText.get(item)
  if (text === undefined) itemText.set(item, (text = JSON.stringify(item)))
  return text
}

export function serializeStore<T>(def: StoreDef<T>, value: T): string {
  const doc: Record<string, unknown> = { version: def.version, ...def.toDoc(value) }
  if (!def.cachesItems) return JSON.stringify(doc)
  const fields = Object.entries(doc)
    .filter(([, field]) => field !== undefined)
    .map(([key, field]) => `${JSON.stringify(key)}:${Array.isArray(field) ? `[${field.map(itemJson).join(',')}]` : JSON.stringify(field)}`)
  return `{${fields.join(',')}}`
}

function sameJson(parsed: unknown, value: unknown): boolean {
  if (Array.isArray(parsed)) return Array.isArray(value) && parsed.length === value.length && parsed.every((item, i) => sameJson(item, value[i] ?? null))
  if (!isRecord(parsed)) return parsed === value
  if (!isRecord(value)) return false
  const keys = Object.keys(value).filter((key) => value[key] !== undefined)
  return keys.length === Object.keys(parsed).length && keys.every((key) => Object.hasOwn(parsed, key) && sameJson(parsed[key], value[key]))
}

export function isRepaired<T>(def: StoreDef<T>, doc: unknown, value: T): boolean {
  if (!def.repairsNames) return false
  if (!isRecord(doc)) return true
  const { version: _, ...stored } = doc
  return !sameJson(stored, def.toDoc(value))
}

export function mapStores(fn: <N extends StoreName>(name: N, def: StoreDef<AppData[N]>) => AppData[N]): AppData {
  const at = <N extends StoreName>(name: N): AppData[N] => fn(name, storeDef(name))
  return { exercises: at('exercises'), workoutPlans: at('workoutPlans'), workoutSessions: at('workoutSessions'), equipment: at('equipment') }
}

export type StoreRead<T> =
  | { readonly kind: 'failed' }
  | { readonly kind: 'absent' }
  | { readonly kind: 'unreadable'; readonly text: string }
  | { readonly kind: 'read'; readonly doc: unknown; readonly value: T; readonly text: string }

export function readStoreDocument<T>(storage: Pick<Storage, 'getItem'>, def: StoreDef<T>): StoreRead<T> {
  const read = readJson(storage, def.address)
  if (read.kind !== 'parsed') return read
  const value = def.parse(read.doc)
  return value === null ? { kind: 'unreadable', text: read.text } : { kind: 'read', doc: read.doc, value, text: read.text }
}

export interface OpenedStores {
  readonly data: AppData
  readonly migrated: readonly StoreName[]
}
