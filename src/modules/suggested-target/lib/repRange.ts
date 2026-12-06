import { ROLE_REPS, isRole } from '../../../domain/splits.ts'
import { isRepRange } from '../../../domain/workouts.ts'
import type { PlannedExercise, RepRange } from '../../../domain/workouts.ts'

export const repRangeOf = (planned: PlannedExercise): RepRange => (isRepRange(planned.reps) ? planned.reps : isRole(planned.role) ? ROLE_REPS[planned.role] : ROLE_REPS.isolation)
