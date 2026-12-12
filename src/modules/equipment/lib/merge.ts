import { nameKey } from '../../../domain/names.ts'
import { brokenEquipmentRule } from './check.ts'
import type { EquipmentRule } from './check.ts'
import { needsByName } from './state.ts'
import type { CustomEquipment, EquipmentId, EquipmentState } from './state.ts'

type EquipmentMerged = { readonly kind: 'accepted'; readonly equipment: EquipmentState } | { readonly kind: 'refused'; readonly rule: EquipmentRule }

export function mergeEquipment(current: EquipmentState, incoming: EquipmentState): EquipmentMerged {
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
  const incomingNeeds = needsByName(Object.entries(incoming.needs).map(([name, ids]) => [name, mapIds(ids)]))
  const equipment = {
    custom: [...current.custom, ...added],
    gyms: [...current.gyms, ...incoming.gyms.filter((g) => !gymIds.has(g.id)).map((g) => ({ ...g, has: mapIds(g.has) }))],
    activeGymId: current.activeGymId ?? incoming.activeGymId,
    needs: { ...incomingNeeds, ...needsByName(Object.entries(current.needs)) },
  }
  const rule = brokenEquipmentRule(equipment)
  return rule === null ? { kind: 'accepted', equipment } : { kind: 'refused', rule }
}
