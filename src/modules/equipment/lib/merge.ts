import { nameKey } from '../../../domain/names.ts'
import type { CustomEquipment, EquipmentId, EquipmentState } from './state.ts'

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
