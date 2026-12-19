import { hasId } from '../../../domain/ids.ts'
import type { Progression } from '../../../domain/progression.ts'
import type { IsoDate, WorkoutDayId, WorkoutSessionId } from '../../../domain/types.ts'
import type { WorkoutState } from '../../../domain/workouts.ts'
import { changePlans } from '../../workout-plan/planChange.ts'
import type { PlanChange } from '../../workout-plan/planChange.ts'
import { newSession } from '../../workout-session/newSession.ts'
import { changeSession } from '../../workout-session/sessionChange.ts'
import type { SessionChange, SessionRule } from '../../workout-session/sessionChange.ts'

export type WorkoutAction =
  | PlanChange
  | SessionChange
  | { type: 'startSession'; sessionId: WorkoutSessionId; date: IsoDate; dayId: WorkoutDayId | null }
  | { type: 'deleteSession'; sessionId: WorkoutSessionId }

const SESSION_LIST_RULES = {
  knownSession: 'the session exists',
  sessionIdTaken: 'a new session id is not taken',
} as const

type SessionListRule = (typeof SESSION_LIST_RULES)[keyof typeof SESSION_LIST_RULES]

function refused(state: WorkoutState, change: WorkoutAction['type'], rule: SessionListRule | SessionRule): WorkoutState {
  console.error(`Session change ${change} refused`, rule)
  return state
}

function changeOneSession(state: WorkoutState, change: SessionChange): WorkoutState {
  const session = state.sessions.find((s) => s.id === change.sessionId)
  if (!session) return refused(state, change.type, SESSION_LIST_RULES.knownSession)
  const next = changeSession(session, change, state)
  switch (next.kind) {
    case 'accepted':
      return { ...state, exercises: next.exercises, sessions: state.sessions.map((s) => (s === session ? next.session : s)) }
    case 'unchanged':
      return state
    case 'refused':
      return refused(state, next.reason.change, next.reason.rule)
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

export function workoutReducer(state: WorkoutState, action: WorkoutAction, progression: Progression): WorkoutState {
  switch (action.type) {
    case 'startSession': {
      if (hasId(state.sessions, action.sessionId)) return refused(state, action.type, SESSION_LIST_RULES.sessionIdTaken)
      const started = newSession(state, action.dayId, action.date, action.sessionId, progression)
      if (started.kind === 'refused') return refused(state, action.type, started.rule)
      return { ...state, sessions: [...state.sessions, started.session] }
    }
    case 'deleteSession':
      if (!hasId(state.sessions, action.sessionId)) return refused(state, action.type, SESSION_LIST_RULES.knownSession)
      return { ...state, sessions: state.sessions.filter((s) => s.id !== action.sessionId) }
    case 'addSessionExercise':
    case 'removeSessionExercise':
    case 'addSet':
    case 'setSetKg':
    case 'setSetReps':
    case 'setSetRir':
    case 'setExerciseRir':
    case 'setExercisePain':
    case 'lowerLoadAfterPain':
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
    case 'joinSuperset':
    case 'leaveSuperset':
    case 'setSupersets':
      return changeOneSession(state, action)
    case 'appendNote':
      return state.sessions.some((x) => x.id === action.sessionId) ? changeOneSession(state, action) : state
    case 'createPlan':
    case 'renamePlan':
    case 'deletePlan':
    case 'activatePlan':
    case 'addBlock':
    case 'renameBlock':
    case 'setBlockWeeks':
    case 'setBlockLightEvery':
    case 'removeBlock':
    case 'setCycleStart':
    case 'startEarlyLightWeek':
    case 'cancelEarlyLightWeek':
    case 'addPlannedExercise':
    case 'swapPlannedExercise':
    case 'setPlannedExercise':
    case 'setExerciseRunWeeks':
    case 'keepExerciseRun':
    case 'swapExerciseRun':
    case 'removePlannedExercise':
    case 'joinPlannedSuperset':
    case 'leavePlannedSuperset':
    case 'addPlannedCardio':
    case 'setPlannedCardio':
    case 'removePlannedCardio':
      return changeAllPlans(state, action)
  }
}
