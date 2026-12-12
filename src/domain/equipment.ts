import { catalogEntry } from './exerciseCatalog.ts'
import { nameKey } from './names.ts'
import { hasId } from './ids.ts'
import type { CatalogId } from './catalogEntries.ts'
import { brandGuard, mint } from './brands.ts'
import type { CustomEquipmentId, GymId } from './types.ts'

const EQUIPMENT = [
  { id: 'barbell', label: 'Barra' },
  { id: 'dumbbells', label: 'Halteres' },
  { id: 'bench', label: 'Banco plano' },
  { id: 'adjustable-bench', label: 'Banco ajustável' },
  { id: 'rack', label: 'Suporte de barra (rack)' },
  { id: 'smith-machine', label: 'Máquina Smith' },
  { id: 'cable', label: 'Polia' },
  { id: 'pull-up-bar', label: 'Barra de elevações' },
  { id: 'dip-bars', label: 'Paralelas' },
  { id: 'box', label: 'Caixa ou step' },
  { id: 'ab-wheel', label: 'Roda abdominal' },
  { id: 'preacher-bench', label: 'Banco Scott' },
  { id: 'hyperextension-bench', label: 'Banco de hiperextensões' },
  { id: 'ghd', label: 'GHD' },
  { id: 'landmine', label: 'Remo em T (landmine)' },
  { id: 'leg-press', label: 'Leg press' },
  { id: 'hack-squat', label: 'Hack squat' },
  { id: 'leg-extension', label: 'Cadeira extensora' },
  { id: 'leg-curl', label: 'Máquina de femorais' },
  { id: 'calf-raise-machine', label: 'Máquina de gémeos' },
  { id: 'chest-press-machine', label: 'Máquina de supino' },
  { id: 'pec-deck', label: 'Peck deck' },
  { id: 'lat-pulldown', label: 'Máquina de puxada' },
  { id: 'assisted-pull-up', label: 'Elevações assistidas' },
  { id: 'row-machine', label: 'Máquina de remo' },
  { id: 'shoulder-press-machine', label: 'Máquina de press de ombros' },
  { id: 'lateral-raise-machine', label: 'Máquina de elevações laterais' },
  { id: 'biceps-curl-machine', label: 'Máquina de bíceps' },
] as const

type BuiltInEquipmentId = (typeof EQUIPMENT)[number]['id']
export type EquipmentId = BuiltInEquipmentId | CustomEquipmentId

const DEFAULT_NEEDS = {
  'flat-barbell-bench-press': ['barbell', 'bench', 'rack'],
  'flat-dumbbell-bench-press': ['dumbbells', 'bench'],
  'incline-barbell-bench-press': ['barbell', 'adjustable-bench', 'rack'],
  'incline-dumbbell-bench-press': ['dumbbells', 'adjustable-bench'],
  'decline-barbell-bench-press': ['barbell', 'adjustable-bench', 'rack'],
  'decline-dumbbell-bench-press': ['dumbbells', 'adjustable-bench'],
  'flat-chest-press-machine': ['chest-press-machine'],
  'incline-chest-press-machine': ['chest-press-machine'],
  'decline-chest-press-machine': ['chest-press-machine'],
  'dips-parallel-bars-slight-forward-lean': ['dip-bars'],
  'push-ups': [],
  'flat-dumbbell-flyes': ['dumbbells', 'bench'],
  'incline-dumbbell-flyes': ['dumbbells', 'adjustable-bench'],
  'decline-dumbbell-flyes': ['dumbbells', 'adjustable-bench'],
  'pec-deck-machine': ['pec-deck'],
  'cable-crossovers-cable-flyes': ['cable'],
  'pull-ups': ['pull-up-bar'],
  'chin-ups': ['pull-up-bar'],
  'lat-pull-downs': ['lat-pulldown'],
  'neutral-grip-pulldown': ['lat-pulldown'],
  'assisted-pull-up': ['assisted-pull-up'],
  'wide-grip-lat-pulldown': ['lat-pulldown'],
  'close-grip-lat-pulldown': ['lat-pulldown'],
  'reverse-grip-lat-pulldown': ['lat-pulldown'],
  'close-neutral-grip-pulldown': ['lat-pulldown'],
  'medium-grip-lat-pulldown': ['lat-pulldown'],
  'bent-over-barbell-rows': ['barbell'],
  'bent-over-dumbbell-rows': ['dumbbells'],
  't-bar-rows': ['landmine'],
  'seated-cable-rows': ['cable'],
  'chest-supported-barbell-rows': ['barbell', 'bench'],
  'chest-supported-dumbbell-rows': ['dumbbells', 'adjustable-bench'],
  'chest-supported-machine-rows': ['row-machine'],
  'inverted-rows': ['barbell', 'rack'],
  'barbell-shrugs': ['barbell'],
  'dumbbell-shrugs': ['dumbbells'],
  'machine-shrugs': ['smith-machine'],
  'seated-overhead-barbell-press': ['barbell', 'adjustable-bench', 'rack'],
  'seated-overhead-dumbbell-press': ['dumbbells', 'adjustable-bench'],
  'standing-overhead-barbell-press': ['barbell', 'rack'],
  'standing-overhead-dumbbell-press': ['dumbbells'],
  'overhead-machine-press': ['shoulder-press-machine'],
  'arnold-press': ['dumbbells', 'adjustable-bench'],
  'barbell-upright-rows': ['barbell'],
  'dumbbell-upright-rows': ['dumbbells'],
  'machine-upright-rows': ['smith-machine'],
  'dumbbell-lateral-raises': ['dumbbells'],
  'cable-lateral-raises': ['cable'],
  'machine-lateral-raises': ['lateral-raise-machine'],
  'dumbbell-front-raises': ['dumbbells'],
  'cable-front-raises': ['cable'],
  'machine-front-raises': ['shoulder-press-machine'],
  'barbell-rear-delt-rows': ['barbell'],
  'dumbbell-rear-delt-rows': ['dumbbells'],
  'machine-rear-delt-rows': ['row-machine'],
  'dumbbell-rear-delt-raises': ['dumbbells'],
  'machine-rear-delt-raises': ['pec-deck'],
  'dumbbell-rear-delt-flyes': ['dumbbells'],
  'machine-rear-delt-flyes': ['pec-deck'],
  'barbell-squats': ['barbell', 'rack'],
  'dumbbell-squats': ['dumbbells'],
  'barbell-front-squats': ['barbell', 'rack'],
  'dumbbell-front-squats': ['dumbbells'],
  'barbell-split-squats': ['barbell', 'rack'],
  'dumbbell-split-squats': ['dumbbells'],
  'barbell-lunges': ['barbell', 'rack'],
  'dumbbell-lunges': ['dumbbells'],
  'barbell-step-ups': ['barbell', 'rack', 'box'],
  'dumbbell-step-ups': ['dumbbells', 'box'],
  'leg-press': ['leg-press'],
  'single-leg-press': ['leg-press'],
  'machine-squat-hack-squat': ['hack-squat'],
  'leg-extensions': ['leg-extension'],
  'barbell-romanian-deadlifts': ['barbell'],
  'dumbbell-romanian-deadlifts': ['dumbbells'],
  'barbell-straight-leg-deadlifts': ['barbell'],
  'dumbbell-straight-leg-deadlifts': ['dumbbells'],
  'barbell-sumo-deadlifts': ['barbell'],
  'dumbbell-sumo-deadlifts': ['dumbbells'],
  'glute-ham-raises': ['ghd'],
  hyperextensions: ['hyperextension-bench'],
  'cable-pull-throughs': ['cable'],
  'good-mornings': ['barbell', 'rack'],
  'leg-curls': ['leg-curl'],
  'standing-calf-raises': ['calf-raise-machine'],
  'standing-barbell-curls': ['barbell'],
  'standing-dumbbell-curls': ['dumbbells'],
  'barbell-preacher-curls': ['barbell', 'preacher-bench'],
  'dumbbell-preacher-curls': ['dumbbells', 'preacher-bench'],
  'seated-dumbbell-curls': ['dumbbells', 'bench'],
  'incline-dumbbell-curls': ['dumbbells', 'adjustable-bench'],
  'hammer-curls': ['dumbbells'],
  'concentration-curls': ['dumbbells', 'bench'],
  'cable-curls': ['cable'],
  'biceps-curl-machine': ['biceps-curl-machine'],
  'dips-elbows-close-no-forward-lean': ['dip-bars'],
  'flat-close-grip-bench-press': ['barbell', 'bench', 'rack'],
  'decline-close-grip-bench-press': ['barbell', 'adjustable-bench', 'rack'],
  'close-grip-push-ups': [],
  'laying-barbell-triceps-extensions': ['barbell', 'bench'],
  'laying-dumbbell-triceps-extensions': ['dumbbells', 'bench'],
  'skull-crushers': ['barbell', 'bench'],
  'overhead-barbell-triceps-extensions': ['barbell'],
  'overhead-dumbbell-triceps-extensions': ['dumbbells'],
  'cable-press-downs': ['cable'],
  'bench-dips': ['bench'],
  'cable-crunches': ['cable'],
  'hanging-leg-raises': ['pull-up-bar'],
  planks: [],
  'ab-wheel-rollouts': ['ab-wheel'],
  'dead-bugs': [],
  'reverse-crunches': [],
  'side-planks': [],
  'hollow-holds': [],
} as const satisfies Record<CatalogId, readonly BuiltInEquipmentId[]>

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

export function equipmentLabel(state: EquipmentState, id: EquipmentId): string {
  const label = BUILT_IN.get(id) ?? state.custom.find((c) => c.id === id)?.name
  if (label === undefined) throw new Error(`Unknown Material ${id}`)
  return label
}

const defaultNeeds = (name: string): readonly EquipmentId[] => {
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

export function mergeEquipment(current: EquipmentState, incoming: EquipmentState): EquipmentState {
  const customIds = new Set(current.custom.map((c) => c.id))
  const gymIds = new Set(current.gyms.map((g) => g.id))
  const toMine = new Map<EquipmentId, EquipmentId>()
  const added: CustomEquipment[] = []
  for (const theirs of incoming.custom) {
    if (customIds.has(theirs.id)) continue
    const mine = current.custom.find((c) => nameKey(c.name) === nameKey(theirs.name))
    if (mine) toMine.set(theirs.id, mine.id)
    else added.push(theirs)
  }
  const mapIds = (ids: readonly EquipmentId[]) => [...new Set(ids.map((id) => toMine.get(id) ?? id))]
  const incomingNeeds = Object.fromEntries(Object.entries(incoming.needs).map(([key, ids]) => [key, mapIds(ids)]))
  return {
    custom: [...current.custom, ...added],
    gyms: [...current.gyms, ...incoming.gyms.filter((g) => !gymIds.has(g.id)).map((g) => ({ ...g, has: mapIds(g.has) }))],
    activeGymId: current.activeGymId ?? incoming.activeGymId,
    needs: { ...incomingNeeds, ...current.needs },
  }
}
