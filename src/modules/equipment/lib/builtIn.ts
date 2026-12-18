import type { CatalogId } from '../../../domain/catalogEntries.ts'
import { CHEST_NEEDS } from './needs/chest.ts'
import { BACK_NEEDS } from './needs/back.ts'
import { SHOULDERS_NEEDS } from './needs/shoulders.ts'
import { QUADRICEPS_NEEDS } from './needs/quadriceps.ts'
import { POSTERIOR_NEEDS } from './needs/posterior.ts'
import { ARMS_NEEDS } from './needs/arms.ts'
import { CORE_NEEDS } from './needs/core.ts'
import type { BuiltInEquipmentId } from './materials.ts'

export { EQUIPMENT } from './materials.ts'
export type { BuiltInEquipmentId } from './materials.ts'

export const DEFAULT_NEEDS = {
  ...CHEST_NEEDS,
  ...BACK_NEEDS,
  ...SHOULDERS_NEEDS,
  ...QUADRICEPS_NEEDS,
  ...POSTERIOR_NEEDS,
  ...ARMS_NEEDS,
  ...CORE_NEEDS,
} as const satisfies Record<CatalogId, readonly BuiltInEquipmentId[]>
