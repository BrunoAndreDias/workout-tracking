import { nameKey } from '../../../domain/names.ts'
import { hasId } from '../../../domain/ids.ts'
import { mapSame } from '../../../domain/mapSame.ts'
import type { GymId } from '../../../domain/types.ts'
import { brokenEquipmentRule, EQUIPMENT_RULES } from './check.ts'
import type { EquipmentRule } from './check.ts'
import { allEquipment, defaultNeeds } from './state.ts'
import type { CustomEquipment, CustomEquipmentId, EquipmentId, EquipmentState, Gym } from './state.ts'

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
  | { type: 'replaceHas'; gymId: GymId; createAs: string | null; custom: readonly CustomEquipment[]; has: readonly EquipmentId[] }

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x))

const withoutKey = <V>(record: Readonly<Record<string, V>>, key: string): Record<string, V> => Object.fromEntries(Object.entries(record).filter(([k]) => k !== key))

interface EquipmentRefusal {
  readonly change: EquipmentAction['type']
  readonly rule: EquipmentRule
}

export type EquipmentChanged =
  | { readonly kind: 'accepted'; readonly state: EquipmentState }
  | { readonly kind: 'unchanged' }
  | { readonly kind: 'refused'; readonly reason: EquipmentRefusal }

export const EQUIPMENT_UNCHANGED: EquipmentChanged = { kind: 'unchanged' }

export const isNameTaken = (changed: EquipmentChanged): boolean => changed.kind === 'refused' && changed.reason.rule === EQUIPMENT_RULES.uniqueMaterial

type Applied = { readonly kind: 'applied'; readonly state: EquipmentState } | { readonly kind: 'refused'; readonly rule: EquipmentRule }

const applied = (state: EquipmentState): Applied => ({ kind: 'applied', state })

const refusedBy = (rule: EquipmentRule): Applied => ({ kind: 'refused', rule })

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
      if (hasId(state.gyms, action.gymId)) return refusedBy(EQUIPMENT_RULES.ids)
      return applied({ ...state, gyms: [...state.gyms, { id: action.gymId, name, has: [] }], activeGymId: action.gymId })
    case 'renameGym':
      return editGym(action.gymId, (g) => (g.name === name ? g : { ...g, name }))
    case 'removeGym': {
      if (!hasId(state.gyms, action.gymId)) return refusedBy(EQUIPMENT_RULES.knownGym)
      const gyms = state.gyms.filter((g) => g.id !== action.gymId)
      return applied({ ...state, gyms, activeGymId: state.activeGymId === action.gymId ? (gyms[0]?.id ?? null) : state.activeGymId })
    }
    case 'setActiveGym':
      return applied(state.activeGymId === action.gymId ? state : { ...state, activeGymId: action.gymId })
    case 'toggleHas':
      return editGym(action.gymId, (g) => ({ ...g, has: g.has.includes(action.equipmentId) ? g.has.filter((id) => id !== action.equipmentId) : [...g.has, action.equipmentId] }))
    case 'setAllHas': {
      const all = allEquipment(state).map((e) => e.id)
      return editGym(action.gymId, (g) => (sameSet(g.has, all) ? g : { ...g, has: all }))
    }
    case 'clearHas':
      return editGym(action.gymId, (g) => (g.has.length === 0 ? g : { ...g, has: [] }))
    case 'addCustom':
      if (allEquipment(state).some((e) => e.id === action.id)) return refusedBy(EQUIPMENT_RULES.ids)
      return applied({ ...state, custom: [...state.custom, { id: action.id, name }] })
    case 'renameCustom': {
      const own = state.custom.find((c) => c.id === action.id)
      if (!own) return refusedBy(EQUIPMENT_RULES.knownCustom)
      return applied(own.name === name ? state : { ...state, custom: state.custom.map((c) => (c === own ? { ...c, name } : c)) })
    }
    case 'removeCustom': {
      if (!isOwn(action.id)) return refusedBy(EQUIPMENT_RULES.knownCustom)
      const drop = (ids: readonly EquipmentId[]) => (ids.includes(action.id) ? ids.filter((id) => id !== action.id) : ids)
      const dropped = Object.entries(state.needs).map(([key, ids]) => [key, drop(ids)] as const)
      return applied({
        ...state,
        custom: state.custom.filter((c) => c.id !== action.id),
        gyms: mapSame(state.gyms, (g) => {
          const has = drop(g.has)
          return has === g.has ? g : { ...g, has }
        }),
        needs: dropped.some(([key, ids]) => ids !== state.needs[key]) ? Object.fromEntries(dropped) : state.needs,
      })
    }
    case 'setNeeds': {
      const key = nameKey(action.name)
      const needs = [...new Set(action.needs)]
      if (sameSet(needs, defaultNeeds(action.name))) return applied(key in state.needs ? { ...state, needs: withoutKey(state.needs, key) } : state)
      return applied({ ...state, needs: { ...state.needs, [key]: needs } })
    }
    case 'replaceHas': {
      const ownIds = action.custom.map((c) => c.id)
      if (new Set(ownIds).size !== ownIds.length || ownIds.some((id) => allEquipment(state).some((e) => e.id === id))) return refusedBy(EQUIPMENT_RULES.ids)
      const creating = action.createAs !== null
      if (creating && hasId(state.gyms, action.gymId)) return refusedBy(EQUIPMENT_RULES.ids)
      const gyms = action.createAs === null ? state.gyms : [...state.gyms, { id: action.gymId, name: action.createAs.trim(), has: [] }]
      const gym = gyms.find((g) => g.id === action.gymId)
      if (!gym) return refusedBy(EQUIPMENT_RULES.knownGym)
      const next = sameSet(gym.has, action.has) ? gym : { ...gym, has: action.has }
      if (next === gym && !creating && action.custom.length === 0) return applied(state)
      return applied({ ...state, custom: [...state.custom, ...action.custom], gyms: gyms.map((g) => (g === gym ? next : g)), activeGymId: creating ? action.gymId : state.activeGymId })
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
    case 'applied': {
      if (after.state === state) return EQUIPMENT_UNCHANGED
      const rule = brokenEquipmentRule(after.state)
      return rule === null ? { kind: 'accepted', state: after.state } : { kind: 'refused', reason: { change: action.type, rule } }
    }
  }
}

