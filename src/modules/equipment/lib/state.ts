import { catalogEntry } from '../../../domain/exerciseCatalog.ts'
import { nameKey } from '../../../domain/names.ts'
import { brandGuard, mint } from '../../../domain/brands.ts'
import type { GymId } from '../../../domain/types.ts'
import { DEFAULT_NEEDS, EQUIPMENT } from './builtIn.ts'
import type { BuiltInEquipmentId } from './builtIn.ts'

export type CustomEquipmentId = `mat:${string}` & { readonly __brand: 'CustomEquipmentId' }

export type EquipmentId = BuiltInEquipmentId | CustomEquipmentId

export interface CustomEquipment {
  readonly id: CustomEquipmentId
  readonly name: string
}

export interface Gym {
  readonly id: GymId
  readonly name: string
  readonly has: readonly EquipmentId[]
}

export interface EquipmentState {
  readonly custom: readonly CustomEquipment[]
  readonly gyms: readonly Gym[]
  readonly activeGymId: GymId | null
  readonly needs: Readonly<Record<string, readonly EquipmentId[]>>
}

export const freshEquipment = (): EquipmentState => ({ custom: [], gyms: [], activeGymId: null, needs: {} })

const BUILT_IN = new Map<string, string>(EQUIPMENT.map((e) => [e.id, e.label]))

const isBuiltIn = (id: string): id is BuiltInEquipmentId => BUILT_IN.has(id)

const CUSTOM_PREFIX = 'mat:'
export const isCustomEquipmentId = brandGuard<CustomEquipmentId>((text) => text.startsWith(CUSTOM_PREFIX) && text.length > CUSTOM_PREFIX.length)
export const newCustomEquipmentId = (): CustomEquipmentId => mint(`${CUSTOM_PREFIX}${crypto.randomUUID()}`, isCustomEquipmentId)

export const isKnownEquipment = (custom: readonly CustomEquipment[], id: unknown): id is EquipmentId => typeof id === 'string' && (isBuiltIn(id) || custom.some((c) => c.id === id))

export const isEquipmentList = (custom: readonly CustomEquipment[], v: unknown): v is EquipmentId[] =>
  Array.isArray(v) && v.every((id) => isKnownEquipment(custom, id)) && new Set(v).size === v.length

export const allEquipment = (state: EquipmentState): readonly { id: EquipmentId; label: string }[] => [
  ...EQUIPMENT,
  ...state.custom.map((c) => ({ id: c.id, label: c.name })),
]

export const equipmentLabel = (state: EquipmentState, id: EquipmentId): string =>
  BUILT_IN.get(id) ?? state.custom.find((c) => c.id === id)?.name ?? 'Material desconhecido'

export const defaultNeeds = (name: string): readonly EquipmentId[] => {
  const entry = catalogEntry(name)
  return (entry && DEFAULT_NEEDS[entry.id]) ?? []
}

export const needsOf = (state: EquipmentState, name: string): readonly EquipmentId[] => state.needs[nameKey(name)] ?? defaultNeeds(name)

export const isChanged = (state: EquipmentState, name: string): boolean => nameKey(name) in state.needs

export const activeGym = (state: EquipmentState): Gym | undefined => state.gyms.find((g) => g.id === state.activeGymId)

export function missingAt(state: EquipmentState, name: string): readonly EquipmentId[] {
  const gym = activeGym(state)
  if (!gym) return []
  return needsOf(state, name).filter((id) => !gym.has.includes(id))
}

export function readyFirst<T>(state: EquipmentState, items: readonly T[], nameOf: (item: T) => string): readonly T[] {
  if (!activeGym(state)) return items
  const ready = items.filter((item) => missingAt(state, nameOf(item)).length === 0)
  return [...ready, ...items.filter((item) => !ready.includes(item))]
}

