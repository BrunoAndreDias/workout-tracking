import { freshEquipment } from '../../equipment/equipment.ts'
import type { EquipmentState } from '../../equipment/equipment.ts'
import { EQUIPMENT_SCHEMA_VERSION, equipmentToDoc, parseEquipment } from '../../equipment/equipmentDocument.ts'
import { presentText, refusedByStorage, storedText } from './persistence.ts'
import { isRecord } from '../../../domain/records.ts'
import { STORE_ADDRESS } from '../addresses.ts'
import type { StoreAddress } from '../addresses.ts'
import { EXERCISES_SCHEMA_VERSION, parseExercises } from '../../../domain/workoutStorage.ts'
import { isRetiredPlans, parseWorkoutPlans, plansToDoc, upperLowerPlans, WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'
import { planExerciseIds, sessionExerciseIds, unknownExerciseId } from '../../../domain/workouts.ts'
import { readWorkoutSessions, sessionsToDoc, WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../workout-session/sessionsDocument.ts'
import type { Exercise, WorkoutPlanState, WorkoutSession } from '../../../domain/workouts.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { freshSettings, parseSettings, SETTINGS_SCHEMA_VERSION, settingsToDoc } from '../../settings/settings.ts'
import type { Settings } from '../../settings/settings.ts'

export interface StoreDef<T> {
  readonly address: StoreAddress
  readonly label: string
  readonly version: number
  parse(raw: unknown): T | null
  toDoc(value: T): object
  fresh(): T
  isRetired(raw: unknown): boolean
  readonly cachesItems: boolean
  readonly repairsNames: boolean
}

const store = <T>(def: StoreDef<T>): StoreDef<T> => def

const neverRetired = (): boolean => false

function parseWorkoutSessions(raw: unknown): readonly WorkoutSession[] | null {
  const read = readWorkoutSessions(raw)
  if (read.kind === 'read') return read.sessions
  console.error('Storage refused the stored Workout Sessions', read.rule)
  return null
}

export const STORE_NAMES = ['exercises', 'workoutPlans', 'workoutSessions', 'equipment', 'settings'] as const

export type StoreName = (typeof STORE_NAMES)[number]

export const STORES = {
  exercises: store<readonly Exercise[]>({
    address: STORE_ADDRESS.exercises,
    label: 'exercícios',
    version: EXERCISES_SCHEMA_VERSION,
    parse: parseExercises,
    toDoc: (exercises) => ({ exercises }),
    fresh: () => [],
    isRetired: neverRetired,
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
    isRetired: isRetiredPlans,
    cachesItems: false,
    repairsNames: true,
  }),
  workoutSessions: store<readonly WorkoutSession[]>({
    address: STORE_ADDRESS.workoutSessions,
    label: 'treinos',
    version: WORKOUT_SESSIONS_SCHEMA_VERSION,
    parse: parseWorkoutSessions,
    toDoc: sessionsToDoc,
    fresh: () => [],
    isRetired: neverRetired,
    cachesItems: true,
    repairsNames: false,
  }),
  equipment: store<EquipmentState>({
    address: STORE_ADDRESS.equipment,
    label: 'material',
    version: EQUIPMENT_SCHEMA_VERSION,
    parse: parseEquipment,
    toDoc: equipmentToDoc,
    fresh: freshEquipment,
    isRetired: neverRetired,
    cachesItems: false,
    repairsNames: true,
  }),
  settings: store<Settings>({
    address: STORE_ADDRESS.settings,
    label: 'definições',
    version: SETTINGS_SCHEMA_VERSION,
    parse: parseSettings,
    toDoc: settingsToDoc,
    fresh: freshSettings,
    isRetired: neverRetired,
    cachesItems: false,
    repairsNames: false,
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

function isRepaired<T>(def: StoreDef<T>, doc: unknown, value: T): boolean {
  if (!def.repairsNames) return false
  if (!isRecord(doc)) return true
  const { version: _, ...stored } = doc
  return !sameJson(stored, def.toDoc(value))
}

export function mapStores(fn: <N extends StoreName>(name: N, def: StoreDef<AppData[N]>) => AppData[N]): AppData {
  const at = <N extends StoreName>(name: N): AppData[N] => fn(name, storeDef(name))
  return { exercises: at('exercises'), workoutPlans: at('workoutPlans'), workoutSessions: at('workoutSessions'), equipment: at('equipment'), settings: at('settings') }
}

type ReferringStore = 'workoutPlans' | 'workoutSessions'

interface ExerciseMiss {
  readonly store: ReferringStore
  readonly id: ExerciseId
}

export function exerciseMisses(data: Pick<AppData, 'exercises' | ReferringStore>): readonly ExerciseMiss[] {
  const firsts = [
    { store: 'workoutPlans', id: unknownExerciseId(data.exercises, planExerciseIds(data.workoutPlans.plans)) },
    { store: 'workoutSessions', id: unknownExerciseId(data.exercises, sessionExerciseIds(data.workoutSessions)) },
  ] as const
  return firsts.flatMap(({ store, id }) => (id === undefined ? [] : [{ store, id }]))
}

export const withoutStores = (data: AppData, misses: readonly ExerciseMiss[]): AppData =>
  misses.reduce<AppData>((d, { store }) => ({ ...d, [store]: STORES[store].fresh() }), data)

type PlansAndExercises = Pick<AppData, 'exercises' | 'workoutPlans'>

export function migratedAcrossStores<D extends PlansAndExercises>(data: D, plansDoc: unknown): D | null {
  const next = upperLowerPlans(plansDoc, data.workoutPlans, data.exercises)
  return next && { ...data, exercises: next.exercises, workoutPlans: { plans: next.plans, activePlanId: next.activePlanId } }
}

type DocumentRead<T> =
  | { readonly kind: 'absent'; readonly value: T }
  | { readonly kind: 'retired'; readonly value: T; readonly text: string }
  | { readonly kind: 'unreadable'; readonly text: string }
  | { readonly kind: 'read'; readonly doc: unknown; readonly value: T; readonly text: string; readonly migrated: boolean; readonly repaired: boolean }

function parsedJson(text: string): { readonly doc: unknown } | null {
  try {
    return { doc: JSON.parse(text) }
  } catch {
    return null
  }
}

function parseStoredText<T>(def: StoreDef<T>, stored: string | null): DocumentRead<T> {
  const text = presentText(stored)
  if (text === null) return { kind: 'absent', value: def.fresh() }
  const parsed = parsedJson(text)
  if (parsed === null) return { kind: 'unreadable', text }
  const { doc } = parsed
  if (def.isRetired(doc)) return { kind: 'retired', value: def.fresh(), text }
  const value = def.parse(doc)
  if (value === null) return { kind: 'unreadable', text }
  const migrated = isRecord(doc) && doc.version !== def.version
  return { kind: 'read', doc, value, text, migrated, repaired: !migrated && isRepaired(def, doc, value) }
}

export const readStoredDocument = <N extends StoreName>(name: N, text: string | null): DocumentRead<AppData[N]> => parseStoredText(storeDef(name), text)

export type StoreRead<T> = { readonly kind: 'failed' } | DocumentRead<T>

export function readStoreFrom<T>(storage: Pick<Storage, 'getItem'>, def: StoreDef<T>): StoreRead<T> {
  let text: string | null
  try {
    text = storedText(storage, def.address)
  } catch (error) {
    refusedByStorage(error)
    return { kind: 'failed' }
  }
  return parseStoredText(def, text)
}

export interface OpenedStores {
  readonly data: AppData
  readonly migrated: readonly StoreName[]
}
