import type { MuscleGroup } from '../../../domain/anatomy.ts'
import type { ExerciseId, IsoDate, WorkoutSessionId } from '../../../domain/types.ts'
import type { RirTarget, Role } from '../../../domain/workouts.ts'

export interface StoredDocuments {
  readonly exercises: string | null
  readonly workoutPlans: string | null
  readonly workoutSessions: string | null
}

export interface SetRow {
  readonly sessionId: WorkoutSessionId
  readonly date: IsoDate
  readonly week: IsoDate
  readonly exerciseId: ExerciseId
  readonly exercise: string
  readonly catalog: boolean
  readonly day: string | null
  readonly role: Role | null
  readonly kg: number | null
  readonly reps: number
  readonly rir: number | null
  readonly rirTarget: RirTarget | null
  readonly oneRepMax: number | null
}

export interface MuscleRow {
  readonly sessionId: WorkoutSessionId
  readonly date: IsoDate
  readonly week: IsoDate
  readonly exerciseId: ExerciseId
  readonly muscle: MuscleGroup
  readonly sets: number
}

export interface PainRow {
  readonly sessionId: WorkoutSessionId
  readonly date: IsoDate
  readonly week: IsoDate
  readonly exerciseId: ExerciseId
  readonly exercise: string
  readonly pain: number
}

export interface PlannedRow {
  readonly week: IsoDate
  readonly exerciseId: ExerciseId
  readonly exercise: string
  readonly role: Role
  readonly sets: number
  readonly light: boolean
}

interface ExerciseRow {
  readonly id: ExerciseId
  readonly name: string
  readonly catalog: boolean
  readonly principal: boolean
}

export interface SessionRow {
  readonly sessionId: WorkoutSessionId
  readonly date: IsoDate
  readonly week: IsoDate
  readonly day: string | null
  readonly doneSets: number
  readonly cardioMinutes: number
}

export interface ChartRows {
  readonly sets: readonly SetRow[]
  readonly muscles: readonly MuscleRow[]
  readonly pains: readonly PainRow[]
  readonly planned: readonly PlannedRow[]
  readonly exercises: readonly ExerciseRow[]
  readonly sessions: readonly SessionRow[]
}
