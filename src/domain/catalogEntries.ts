import { CHEST } from './catalog/chest.ts'
import { BACK } from './catalog/back.ts'
import { SHOULDERS } from './catalog/shoulders.ts'
import { QUADRICEPS } from './catalog/quadriceps.ts'
import { POSTERIOR } from './catalog/posterior.ts'
import { ARMS } from './catalog/arms.ts'
import { CORE } from './catalog/core.ts'
import type { CatalogEntry } from './catalog/types.ts'

export { MUSCLES } from './catalog/types.ts'
export type { CatalogEntry, Muscle } from './catalog/types.ts'

export const CATALOG = [...CHEST, ...BACK, ...SHOULDERS, ...QUADRICEPS, ...POSTERIOR, ...ARMS, ...CORE] as const satisfies readonly CatalogEntry[]

export type CatalogId = (typeof CATALOG)[number]['id']
