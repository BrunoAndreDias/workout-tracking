import { nameKey } from '../../../domain/names.ts'
import { hasId } from '../../../domain/ids.ts'
import type { GymId } from '../../../domain/types.ts'
import { allEquipment, defaultNeeds, isKnownEquipment } from './state.ts'
import type { CustomEquipmentId, EquipmentId, EquipmentState, Gym } from './state.ts'

export type EquipmentAction =
  | { type: 'addGym'; gymId: GymId; name: string }
  | { type: 'renameGym'; gymId: GymId; name: string }
  | { type: 'removeGym'; gymId: GymId }
  | { type: 'setActiveGym'; gymId: GymId }
  | { type: 'toggleHas'; gymId: GymId; equipmentId: EquipmentId }
  | { type: 'setAllHas'; gymId: GymId }
  | { type: 'clearHas'; gymId: GymId }
  | { type: 'addCustom'; id: CustomEquipmentId; name: string }
  | { type: 'renameCustom'; id: CustomEquipmentId; name: string }
  | { type: 'removeCustom'; id: CustomEquipmentId }
  | { type: 'setNeeds'; name: string; needs: readonly EquipmentId[] }
  | { type: 'resetNeeds'; name: string }

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x))

const withoutKey = <V>(record: Readonly<Record<string, V>>, key: string): Record<string, V> => Object.fromEntries(Object.entries(record).filter(([k]) => k !== key))

export const EQUIPMENT_RULES = {
  names: 'names are not blank',
  uniqueMaterial: 'Material names are unique, ignoring case',
  ids: 'a new id is not taken',
  knownMaterial: 'material is built in or the user’s own',
  activeGym: 'the active Local exists',
  knownGym: 'the Local exists',
  knownCustom: 'the Material is one of the user’s own',
} as const

type EquipmentRule = (typeof EQUIPMENT_RULES)[keyof typeof EQUIPMENT_RULES]

interface EquipmentRefusal {
  readonly change: EquipmentAction['type']
  readonly rule: EquipmentRule
}

type EquipmentChanged =
  | { readonly kind: 'accepted'; readonly state: EquipmentState }
  | { readonly kind: 'unchanged' }
  | { readonly kind: 'refused'; readonly reason: EquipmentRefusal }

type Applied = { readonly kind: 'applied'; readonly state: EquipmentState } | { readonly kind: 'refused'; readonly rule: EquipmentRule }

const applied = (state: EquipmentState): Applied => ({ kind: 'applied', state })

const refusedBy = (rule: EquipmentRule): Applied => ({ kind: 'refused', rule })

const nameTaken = (state: EquipmentState, name: string, except: EquipmentId | null) => allEquipment(state).some((e) => e.id !== except && nameKey(e.label) === nameKey(name))

function applyChange(state: EquipmentState, action: EquipmentAction): Applied {
  const editGym = (gymId: GymId, edit: (gym: Gym) => Gym) => {
    const gym = state.gyms.find((g) => g.id === gymId)
    if (!gym) return refusedBy(EQUIPMENT_RULES.knownGym)
    const next = edit(gym)
    return applied(next === gym ? state : { ...state, gyms: state.gyms.map((g) => (g === gym ? next : g)) })
  }
  const isOwn = (id: EquipmentId) => state.custom.some((c) => c.id === id)
  const name = 'name' in action ? action.name.trim() : ''
  switch (action.type) {
    case 'addGym':
      if (!name) return refusedBy(EQUIPMENT_RULES.names)
      if (hasId(state.gyms, action.gymId)) return refusedBy(EQUIPMENT_RULES.ids)
      return applied({ ...state, gyms: [...state.gyms, { id: action.gymId, name, has: [] }], activeGymId: action.gymId })
    case 'renameGym':
      if (!name) return refusedBy(EQUIPMENT_RULES.names)
      return editGym(action.gymId, (g) => (g.name === name ? g : { ...g, name }))
    case 'removeGym': {
      if (!hasId(state.gyms, action.gymId)) return refusedBy(EQUIPMENT_RULES.knownGym)
      const gyms = state.gyms.filter((g) => g.id !== action.gymId)
      return applied({ ...state, gyms, activeGymId: state.activeGymId === action.gymId ? (gyms[0]?.id ?? null) : state.activeGymId })
    }
    case 'setActiveGym':
      if (!hasId(state.gyms, action.gymId)) return refusedBy(EQUIPMENT_RULES.activeGym)
      return applied(state.activeGymId === action.gymId ? state : { ...state, activeGymId: action.gymId })
    case 'toggleHas':
      if (!isKnownEquipment(state.custom, action.equipmentId)) return refusedBy(EQUIPMENT_RULES.knownMaterial)
      return editGym(action.gymId, (g) => ({ ...g, has: g.has.includes(action.equipmentId) ? g.has.filter((id) => id !== action.equipmentId) : [...g.has, action.equipmentId] }))
    case 'setAllHas': {
      const all = allEquipment(state).map((e) => e.id)
      return editGym(action.gymId, (g) => (sameSet(g.has, all) ? g : { ...g, has: all }))
    }
    case 'clearHas':
      return editGym(action.gymId, (g) => (g.has.length === 0 ? g : { ...g, has: [] }))
    case 'addCustom':
      if (!name) return refusedBy(EQUIPMENT_RULES.names)
      if (allEquipment(state).some((e) => e.id === action.id)) return refusedBy(EQUIPMENT_RULES.ids)
      if (nameTaken(state, name, null)) return refusedBy(EQUIPMENT_RULES.uniqueMaterial)
      return applied({ ...state, custom: [...state.custom, { id: action.id, name }] })
    case 'renameCustom': {
      if (!name) return refusedBy(EQUIPMENT_RULES.names)
      const own = state.custom.find((c) => c.id === action.id)
      if (!own) return refusedBy(EQUIPMENT_RULES.knownCustom)
      if (nameTaken(state, name, action.id)) return refusedBy(EQUIPMENT_RULES.uniqueMaterial)
      return applied(own.name === name ? state : { ...state, custom: state.custom.map((c) => (c === own ? { ...c, name } : c)) })
    }
    case 'removeCustom': {
      if (!isOwn(action.id)) return refusedBy(EQUIPMENT_RULES.knownCustom)
      const drop = (ids: readonly EquipmentId[]) => ids.filter((id) => id !== action.id)
      return applied({
        ...state,
        custom: state.custom.filter((c) => c.id !== action.id),
        gyms: state.gyms.map((g) => ({ ...g, has: drop(g.has) })),
        needs: Object.fromEntries(Object.entries(state.needs).map(([key, ids]) => [key, drop(ids)])),
      })
    }
    case 'setNeeds': {
      if (!action.needs.every((id) => isKnownEquipment(state.custom, id))) return refusedBy(EQUIPMENT_RULES.knownMaterial)
      const key = nameKey(action.name)
      const needs = [...new Set(action.needs)]
      if (sameSet(needs, defaultNeeds(action.name))) return applied(key in state.needs ? { ...state, needs: withoutKey(state.needs, key) } : state)
      return applied({ ...state, needs: { ...state.needs, [key]: needs } })
    }
    case 'resetNeeds':
      return applied(nameKey(action.name) in state.needs ? { ...state, needs: withoutKey(state.needs, nameKey(action.name)) } : state)
  }
}

export function changeEquipment(state: EquipmentState, action: EquipmentAction): EquipmentChanged {
  const after = applyChange(state, action)
  switch (after.kind) {
    case 'refused':
      return { kind: 'refused', reason: { change: action.type, rule: after.rule } }
    case 'applied':
      return after.state === state ? { kind: 'unchanged' } : { kind: 'accepted', state: after.state }
  }
}

