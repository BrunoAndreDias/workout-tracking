import { aimedAt } from '../../domain/workouts.ts'
import type { SetTarget } from '../../domain/workouts.ts'
import { inTarget } from './lib/rir.ts'

export const rirInTarget = (rir: number, target: SetTarget): boolean => inTarget(rir, aimedAt(target))
