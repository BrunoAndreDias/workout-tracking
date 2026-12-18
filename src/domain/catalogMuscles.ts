import type { CatalogId } from './catalogEntries.ts'
import { CHEST_MUSCLES } from './catalog/chest.ts'
import { BACK_MUSCLES } from './catalog/back.ts'
import { SHOULDERS_MUSCLES } from './catalog/shoulders.ts'
import { QUADRICEPS_MUSCLES } from './catalog/quadriceps.ts'
import { POSTERIOR_MUSCLES } from './catalog/posterior.ts'
import { ARMS_MUSCLES } from './catalog/arms.ts'
import { CORE_MUSCLES } from './catalog/core.ts'
import type { Activation } from './catalog/activation.ts'

export { REGION_IDS } from './catalog/activation.ts'
export type { Activation, Region } from './catalog/activation.ts'

export const CATALOG_MUSCLES: Readonly<Record<CatalogId, Activation>> = {
  ...CHEST_MUSCLES,
  ...BACK_MUSCLES,
  ...SHOULDERS_MUSCLES,
  ...QUADRICEPS_MUSCLES,
  ...POSTERIOR_MUSCLES,
  ...ARMS_MUSCLES,
  ...CORE_MUSCLES,
}
