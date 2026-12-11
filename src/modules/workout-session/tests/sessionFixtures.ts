import { ids, session } from '../../../domain/workoutFixtures.ts'
import type { WorkoutSession } from '../../../domain/workouts.ts'
import { changeSession } from '../sessionChange.ts'
import type { SessionAfter, SessionChange, SessionHistory } from '../sessionChange.ts'

export const S1 = ids.session('s1')

const NO_HISTORY: SessionHistory = { exercises: [], sessions: [] }

function withChange(now: SessionAfter, change: SessionChange, history: SessionHistory): SessionAfter {
  const next = changeSession(now.session, change, { ...history, exercises: now.exercises })
  switch (next.kind) {
    case 'accepted':
      return { session: next.session, exercises: next.exercises }
    case 'unchanged':
      return now
    case 'refused':
      throw new Error(`Session change ${next.reason.change} refused: ${next.reason.rule}`)
  }
}

export const logged = (from: WorkoutSession, changes: readonly SessionChange[], history: SessionHistory = NO_HISTORY): SessionAfter =>
  changes.reduce<SessionAfter>((now, change) => withChange(now, change, history), { session: from, exercises: history.exercises })

export const log = (from: WorkoutSession, changes: readonly SessionChange[], history: SessionHistory = NO_HISTORY): WorkoutSession => logged(from, changes, history).session

export function refusal(from: WorkoutSession, change: SessionChange, history: SessionHistory = NO_HISTORY): string {
  const next = changeSession(from, change, history)
  return next.kind === 'refused' ? next.reason.rule : next.kind
}

export const on = (exercises: WorkoutSession['exercises']): WorkoutSession => session('s1', '2026-10-06', exercises)
