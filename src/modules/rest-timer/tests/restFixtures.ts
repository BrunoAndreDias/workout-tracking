import { block, cycle, date, ids, pending, planned, session, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { emptyWorkouts } from '../../../domain/workouts.ts'
import type { Exercise, SessionExercise, WorkoutDay, WorkoutSession, WorkoutState } from '../../../domain/workouts.ts'
import type { SessionChange } from '../../workout-session/sessionChange.ts'
import { freshSettings } from '../../settings/settings.ts'
import type { Rest, RestAfter, RestContext } from '../restTimer.ts'

const TODAY = date('2026-10-06')
export const NOW = Date.UTC(2026, 9, 6, 18, 0, 0)
export const S1 = ids.session('s1')

export const BENCH = ids.exercise('ex-bench')
export const CRUNCH = ids.exercise('ex-crunch')
export const RAISE = ids.exercise('ex-raise')

const EXERCISES: readonly Exercise[] = [
  { id: SUPINO, name: 'Supino' },
  { id: BENCH, name: 'Flat Barbell Bench Press' },
  { id: CRUNCH, name: 'Cable Crunches' },
  { id: RAISE, name: 'Dumbbell Lateral Raises' },
]

export const DAY: WorkoutDay = { id: ids.day('d-peito'), name: 'Peito', exercises: [planned(SUPINO, 'main'), planned(RAISE, 'secondary')] }

const days: [WorkoutDay, WorkoutDay, WorkoutDay] = [DAY, { id: ids.day('d2'), name: 'Dia 2', exercises: [] }, { id: ids.day('d3'), name: 'Dia 3', exercises: [] }]
const plan = cycle(null, [block('b', 8, days)], 'b')

export const threeSets = (exerciseId: ExerciseId): SessionExercise => ({ exerciseId, sets: [pending(8, 60), pending(8, 60), pending(8, 60)] })

export const onDay = (exercises: readonly SessionExercise[], dayId: string | null = DAY.id, on = '2026-10-06'): WorkoutSession => session('s1', on, exercises, dayId)

export const workouts = (s: WorkoutSession, withPlan = true): WorkoutState => ({
  ...emptyWorkouts(),
  exercises: EXERCISES,
  plans: withPlan ? [plan] : [],
  activePlanId: withPlan ? plan.id : null,
  sessions: [s],
})

export const contextFor = (s: WorkoutSession, over: Partial<RestContext> = {}): RestContext => ({
  today: TODAY,
  workouts: workouts(s),
  lengths: freshSettings().rest,
  automatic: true,
  readOnly: false,
  running: null,
  now: NOW,
  ...over,
})

export const tick = (exerciseId: ExerciseId, index: number, done = true): SessionChange => ({ type: 'setSetDone', sessionId: S1, exerciseId, index, done })

export const KEEP: RestAfter = { kind: 'keep' }
export const CANCEL: RestAfter = { kind: 'cancel' }

export const started = (rest: Rest): RestAfter => ({ kind: 'start', rest })

export const seconds = (next: RestAfter): number | string => (next.kind === 'start' ? (next.rest.endsAt - next.rest.startedAt) / 1000 : next.kind)
