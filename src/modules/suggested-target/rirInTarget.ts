import type { RirTargets } from '../../domain/progression.ts'
import { aimedAt } from '../../domain/workouts.ts'
import type { RirRange, RirTarget, Role, SetTarget } from '../../domain/workouts.ts'
import { fixedRoleRir, inTarget, roleRir } from './lib/rir.ts'

export const rirInTarget = (rir: number, target: RirRange): boolean => inTarget(rir, target)

export const aimedRir = (target: SetTarget | undefined, role: Role | null, light: boolean, targets: RirTargets): RirTarget | null =>
  target ? aimedAt(target) : role === null ? null : roleRir(role, light, targets)

export const keptOrFixedRir = (target: SetTarget | undefined, role: Role | null): RirTarget | null => (target ? aimedAt(target) : role === null ? null : fixedRoleRir(role, false))
