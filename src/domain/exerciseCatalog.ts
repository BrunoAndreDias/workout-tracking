import { CATALOG } from './catalogEntries.ts'
import { CATALOG_MUSCLES } from './catalogMuscles.ts'
import type { Region } from './catalogMuscles.ts'
import type { CatalogEntry, CatalogId, Muscle } from './catalogEntries.ts'
import { nameKey, nameMatcher } from './names.ts'

export const MUSCLE_LABEL: Readonly<Record<Muscle, string>> = {
  chest: 'Peito',
  back: 'Costas',
  shoulders: 'Ombros',
  quadriceps: 'Quadríceps',
  hamstrings: 'Posteriores',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  forearms: 'Antebraços',
  abs: 'Abdominais',
  glutes: 'Glúteos',
  calves: 'Gémeos',
}

type CatalogItem = (typeof CATALOG)[number]

const byKey = new Map<string, CatalogItem>(CATALOG.map((e) => [nameKey(e.name), e]))
const byId = new Map<CatalogId, CatalogItem>(CATALOG.map((e) => [e.id, e]))

export const catalogEntry = (name: string): CatalogItem | undefined => byKey.get(nameKey(name))

export function catalogById(id: CatalogId): CatalogItem {
  const item = byId.get(id)
  if (!item) throw new Error(`No catalog Exercise has the id "${id}"`)
  return item
}

export type SwapOrder = 'sameMovement' | 'otherAngle'

interface PickerList {
  readonly angle: CatalogEntry[]
  readonly same: CatalogEntry[]
  readonly others: CatalogEntry[]
}

const targets = new Map<string, readonly Region[]>(CATALOG.map((e) => [e.id, CATALOG_MUSCLES[e.id].target]))

const sharesTarget = (a: CatalogEntry, b: CatalogEntry): boolean => (targets.get(a.id) ?? []).some((r) => targets.get(b.id)?.includes(r))

export function pickerList(query: string, muscle: Muscle | null, current: string | null, order: SwapOrder): PickerList {
  const matches = nameMatcher(query)
  const swapped = current === null ? undefined : catalogEntry(current)
  const found = CATALOG.filter((e: CatalogEntry) => e !== swapped && matches(e.name) && (muscle === null || e.muscle === muscle || e.primary.includes(muscle)))
  const same = swapped ? found.filter((e) => e.pattern === swapped.pattern) : []
  const angle = swapped && order === 'otherAngle' ? found.filter((e) => e.pattern !== swapped.pattern && sharesTarget(e, swapped)) : []
  return { angle, same, others: found.filter((e) => !same.includes(e) && !angle.includes(e)) }
}
