import { hasId } from '../../../domain/ids.ts'
import { planReducer } from '../../../domain/planReducer.ts'
import type { PlanAction } from '../../../domain/planReducer.ts'
import { startSession } from '../../../domain/sessions.ts'
import type { ExerciseSuggestion } from '../../../domain/sessions.ts'
import type { IsoDate, WorkoutDayId, WorkoutSessionId } from '../../../domain/types.ts'
import { findDay } from '../../../domain/workouts.ts'
import type { WorkoutState } from '../../../domain/workouts.ts'
import { changeSession } from '../../workout-session/sessionChange.ts'
import type { SessionChange } from '../../workout-session/sessionChange.ts'

export type WorkoutAction =
  | PlanAction
  | SessionChange
  | { type: 'startSession'; sessionId: WorkoutSessionId; date: IsoDate; dayId: WorkoutDayId | null; suggestions: readonly ExerciseSuggestion[] }
  | { type: 'deleteSession'; sessionId: WorkoutSessionId }

function changeOneSession(state: WorkoutState, change: SessionChange): WorkoutState {
  const session = state.sessions.find((s) => s.id === change.sessionId)
  if (!session) return state
  const next = changeSession(session, change, state)
  if (next.session === session && next.exercises === state.exercises) return state
  return { ...state, exercises: next.exercises, sessions: state.sessions.map((s) => (s === session ? next.session : s)) }
}

export function workoutReducer(state: WorkoutState, action: WorkoutAction): WorkoutState {
  switch (action.type) {
    case 'startSession': {
      if (hasId(state.sessions, action.sessionId)) return state
      const day = action.dayId === null ? null : (findDay(state.plans, action.dayId) ?? null)
      return { ...state, sessions: [...state.sessions, startSession(action.sessionId, action.date, day, action.suggestions)] }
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
      return planReducer(state, action)
  }
}
