import { nameKey, trimmedName } from '../../../domain/names.ts'
import { EQUIPMENT } from './builtIn.ts'
import { isCustomEquipmentId, isKnownEquipment } from './state.ts'
import type { EquipmentId, EquipmentState } from './state.ts'

export const EQUIPMENT_RULES = {
  customIds: 'own Material ids are unique and start with mat:',
  gymIds: 'Local ids are unique',
  names: 'names are not blank',
  uniqueMaterial: 'Material names are unique, ignoring case',
  knownMaterial: 'material is built in or the user’s own',
  onceInAList: 'a Local or a correction lists a Material at most once',
  activeGym: 'the active Local exists, or is none',
  ids: 'a new id is not taken',
  knownGym: 'the Local exists',
  knownCustom: 'the Material is one of the user’s own',
} as const

export type EquipmentRule = (typeof EQUIPMENT_RULES)[keyof typeof EQUIPMENT_RULES]

const isUnique = (keys: readonly string[]) => new Set(keys).size === keys.length

const isBlank = (name: string) => trimmedName(name) === null

function listRule(state: EquipmentState, ids: readonly EquipmentId[]): EquipmentRule | null {
  if (!ids.every((id) => isKnownEquipment(state.custom, id))) return EQUIPMENT_RULES.knownMaterial
  return isUnique(ids) ? null : EQUIPMENT_RULES.onceInAList
}

export function brokenEquipmentRule(state: EquipmentState): EquipmentRule | null {
  const { custom, gyms, activeGymId, needs } = state
  if (!custom.every((c) => isCustomEquipmentId(c.id)) || !isUnique(custom.map((c) => c.id))) return EQUIPMENT_RULES.customIds
  if (!isUnique(gyms.map((g) => g.id))) return EQUIPMENT_RULES.gymIds
  if ([...custom, ...gyms].some((item) => isBlank(item.name))) return EQUIPMENT_RULES.names
  if (!isUnique([...EQUIPMENT.map((e) => e.label), ...custom.map((c) => c.name)].map(nameKey))) return EQUIPMENT_RULES.uniqueMaterial
  for (const ids of [...gyms.map((g) => g.has), ...Object.values(needs)]) {
    const broken = listRule(state, ids)
    if (broken) return broken
  }
  return activeGymId === null || gyms.some((g) => g.id === activeGymId) ? null : EQUIPMENT_RULES.activeGym
}
