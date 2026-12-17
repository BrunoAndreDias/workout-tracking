import { nameKey } from '../../../domain/names.ts'
import { fail, succeed } from '../../../domain/outcome.ts'
import type { Outcome } from '../../../domain/outcome.ts'
import type { GymId } from '../../../domain/types.ts'
import type { EquipmentAction } from './change.ts'
import { activeGym, allEquipment } from './state.ts'
import type { CustomEquipment, CustomEquipmentId, EquipmentId, EquipmentState } from './state.ts'

export const NEW_GYM_NAME = 'Casa'

const EMPTY_LIST = 'A lista não tem nenhum nome.'

export interface MaterialListReview {
  readonly added: readonly string[]
  readonly removed: readonly string[]
  readonly novel: readonly string[]
  readonly action: EquipmentAction | null
}

interface ListIds {
  readonly gymId: GymId
  readonly materialId: () => CustomEquipmentId
}

const BULLET = /^(?:-|•)(?:\s+|$)/

export function listedNames(text: string): readonly string[] {
  const seen = new Set<string>()
  const names: string[] = []
  for (const line of text.split(/\r\n|\r|\n/)) {
    const name = line.trim().replace(BULLET, '').trim()
    if (name === '' || seen.has(nameKey(name))) continue
    seen.add(nameKey(name))
    names.push(name)
  }
  return names
}

export function materialListText(state: EquipmentState): string {
  const has = activeGym(state)?.has ?? []
  return allEquipment(state)
    .filter((e) => has.includes(e.id))
    .map((e) => e.label)
    .join('\n')
}

export function reviewMaterialList(state: EquipmentState, text: string, ids: ListIds): Outcome<MaterialListReview> {
  const names = listedNames(text)
  if (names.length === 0) return fail(EMPTY_LIST)
  const known = allEquipment(state)
  const custom: CustomEquipment[] = []
  const wanted: EquipmentId[] = []
  for (const name of names) {
    const match = known.find((e) => nameKey(e.label) === nameKey(name))
    if (match) {
      wanted.push(match.id)
    } else {
      const own = { id: ids.materialId(), name }
      custom.push(own)
      wanted.push(own.id)
    }
  }
  const gym = activeGym(state)
  const had = gym?.has ?? []
  const labelOf = (id: EquipmentId) => [...known, ...custom.map((c) => ({ id: c.id, label: c.name }))].find((e) => e.id === id)?.label ?? id
  const added = wanted.filter((id) => !had.includes(id)).map(labelOf)
  const removed = had.filter((id) => !wanted.includes(id)).map(labelOf)
  const unchanged = gym !== undefined && added.length === 0 && removed.length === 0
  const action: EquipmentAction | null = unchanged
    ? null
    : { type: 'replaceHas', gymId: gym?.id ?? ids.gymId, createAs: gym ? null : NEW_GYM_NAME, custom, has: wanted }
  return succeed({ added, removed, novel: custom.map((c) => c.name), action })
}
