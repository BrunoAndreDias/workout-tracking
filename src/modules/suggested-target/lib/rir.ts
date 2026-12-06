import { LIGHT_RIR_EXTRA } from '../../../domain/splits.ts'
import type { RirRange, RirTarget, Role } from '../../../domain/workouts.ts'

const ROLE_RIR: { readonly [R in Role]: RirRange } = {
  main: { min: 2, max: 2 },
  secondary: { min: 2, max: 2 },
  isolation: { min: 1, max: 3 },
  abs: { min: 1, max: 3 },
}

export const inTarget = (rir: number, target: RirRange): boolean => rir >= target.min && rir <= target.max

export function withLight(target: RirTarget, light: boolean): RirTarget {
  if (target.light === light) return target
  const shift = light ? LIGHT_RIR_EXTRA : -LIGHT_RIR_EXTRA
  return { min: target.min + shift, max: target.max + shift, light }
}

export const roleRir = (role: Role, light: boolean): RirTarget => withLight({ ...ROLE_RIR[role], light: false }, light)
