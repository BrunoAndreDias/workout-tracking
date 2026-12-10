import { hasId } from '../../../domain/ids.ts'
import type { IsoDate, WorkoutDayId, WorkoutSessionId } from '../../../domain/types.ts'
import { findDay } from '../../../domain/workouts.ts'
import type { WorkoutState } from '../../../domain/workouts.ts'
import { changePlans } from '../../workout-plan/planChange.ts'
import type { PlanChange } from '../../workout-plan/planChange.ts'
import { newSession } from '../../workout-session/newSession.ts'
import { changeSession } from '../../workout-session/sessionChange.ts'
import type { SessionChange } from '../../workout-session/sessionChange.ts'

export type WorkoutAction =
  | PlanChange
  | SessionChange
  | { type: 'startSession'; sessionId: WorkoutSessionId; date: IsoDate; dayId: WorkoutDayId | null }
  | { type: 'deleteSession'; sessionId: WorkoutSessionId }

function changeOneSession(state: WorkoutState, change: SessionChange): WorkoutState {
  const session = state.sessions.find((s) => s.id === change.sessionId)
  if (!session) return state
  const next = changeSession(session, change, state)
  switch (next.kind) {
    case 'accepted':
      return { ...state, exercises: next.exercises, sessions: state.sessions.map((s) => (s === session ? next.session : s)) }
    case 'unchanged':
      return state
    case 'refused':
      console.error(`Session change ${next.reason.change} refused`, next.reason.rule)
      return state
  }
}

function changeAllPlans(state: WorkoutState, change: PlanChange): WorkoutState {
  const next = changePlans(state, change)
  switch (next.kind) {
    case 'accepted':
      return { ...state, ...next.state }
    case 'unchanged':
      return state
    case 'refused':
      console.error(`Plan change ${next.reason.change} refused`, next.reason.rule)
      return state
  }
}

export function workoutReducer(state: WorkoutState, action: WorkoutAction): WorkoutState {
  switch (action.type) {
    case 'startSession': {
      if (hasId(state.sessions, action.sessionId)) return state
      const day = action.dayId === null ? null : (findDay(state.plans, action.dayId) ?? null)
      return { ...state, sessions: [...state.sessions, newSession(state, day, action.date, action.sessionId)] }
    }
    case 'deleteSession':
      return { ...state, sessions: state.sessions.filter((s) => s.id !== action.sessionId) }
    case 'addSessionExercise':
    case 'removeSessionExercise':
    case 'addSet':
    case 'setSetKg':
    case 'setSetReps':
    case 'tapSetRir':
    case 'setSetDone':
    case 'removeSet':
    case 'setExerciseNote':
    case 'setSessionNote':
    case 'setSessionFeel':
    case 'setAfterEffect':
    case 'addSessionCardio':
    case 'setSessionCardio':
    case 'setSessionCardioDone':
    case 'removeSessionCardio':
      return changeOneSession(state, action)
    case 'createPlan':
    case 'renamePlan':
    case 'deletePlan':
    case 'activatePlan':
    case 'addBlock':
    case 'renameBlock':
    case 'setBlockWeeks':
    case 'setBlockLight':
    case 'removeBlock':
    case 'setCycleStart':
    case 'addPlannedExercise':
    case 'swapPlannedExercise':
    case 'setPlannedExercise':
    case 'setExerciseRunWeeks':
    case 'swapExerciseRun':
    case 'removePlannedExercise':
    case 'addPlannedCardio':
    case 'setPlannedCardio':
    case 'removePlannedCardio':
      return changeAllPlans(state, action)
  }
}
