import { ids, session } from '../../../domain/workoutFixtures.ts'
import type { WorkoutSession } from '../../../domain/workouts.ts'
import { changeSession } from '../sessionChange.ts'
import type { SessionChange, SessionChanged, SessionHistory } from '../sessionChange.ts'

export const S1 = ids.session('s1')

const NO_HISTORY: SessionHistory = { exercises: [], sessions: [] }

export const logged = (from: WorkoutSession, changes: readonly SessionChange[], history: SessionHistory = NO_HISTORY): SessionChanged =>
  changes.reduce<SessionChanged>((now, change) => changeSession(now.session, change, { ...history, exercises: now.exercises }), { session: from, exercises: history.exercises })

export const log = (from: WorkoutSession, changes: readonly SessionChange[], history: SessionHistory = NO_HISTORY): WorkoutSession => logged(from, changes, history).session

export const on = (exercises: WorkoutSession['exercises']): WorkoutSession => session('s1', '2026-10-06', exercises)
