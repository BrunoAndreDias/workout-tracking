import { LIGHT_RIR_EXTRA } from '../../../domain/splits.ts'
import { INTERMEDIATE_RIR } from '../../../domain/progression.ts'
import type { RirTargets } from '../../../domain/progression.ts'
import type { RirRange, RirTarget, Role } from '../../../domain/workouts.ts'

export const inTarget = (rir: number, target: RirRange): boolean => rir >= target.min && rir <= target.max

function withLight(target: RirTarget, light: boolean): RirTarget {
  if (target.light === light) return target
  const shift = light ? LIGHT_RIR_EXTRA : -LIGHT_RIR_EXTRA
  return { min: target.min + shift, max: target.max + shift, light }
}

export const roleRir = (role: Role, light: boolean, targets: RirTargets): RirTarget => withLight({ ...targets[role], light: false }, light)

export const fixedRoleRir = (role: Role, light: boolean): RirTarget => roleRir(role, light, INTERMEDIATE_RIR)
