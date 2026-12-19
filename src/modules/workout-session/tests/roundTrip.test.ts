import { describe, expect, it } from 'vitest'
import { at, date, done, ids, note, pending, REMO, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { WorkoutSession } from '../../../domain/workouts.ts'
import { changeSession } from '../sessionChange.ts'
import type { SessionChange, SessionHistory } from '../sessionChange.ts'
import { sessionsToDoc, WORKOUT_SESSIONS_SCHEMA_VERSION } from '../sessionsDocument.ts'
import { sessionsRead } from '../testing.ts'
import { on, S1 } from './sessionFixtures.ts'

const readBack = (session: WorkoutSession) => sessionsRead(JSON.parse(JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, ...sessionsToDoc([session]) })))

const AGACHAMENTO = ids.exercise('ex-agachamento')
const s = { sessionId: S1 }
const supino = { ...s, exerciseId: SUPINO }
const now = at('2026-10-06T21:00:00')

const bare = on([])
const rich: WorkoutSession = {
  ...on([
    { exerciseId: SUPINO, sets: [done(8, 60, 2), pending(8, 60)], target: { kg: 60, reps: 8, rir: 1, rirMax: 3, light: true }, reason: 'Faz 8 com 60 kg.', note: note('Ombro'), rir: 3, pain: 7, lowerLoad: true },
    { exerciseId: REMO, sets: [pending(null, null)] },
  ]),
  cardio: { done: true, minutes: 20, at: 1 },
  supersets: [[{ exerciseId: SUPINO, offset: 1 }, { exerciseId: REMO, offset: 0 }]],
  note: note('Bom treino'),
  feel: 4,
  after: [{ date: date('2026-10-07'), exerciseId: SUPINO, note: note('Pulso') }],
}
const history: SessionHistory = { exercises: [{ id: SUPINO, name: 'Supino' }, { id: REMO, name: 'Remo' }], sessions: [] }

const changes = {
  addSessionExercise: [
    { type: 'addSessionExercise', ...s, name: 'Agachamento', newExerciseId: AGACHAMENTO },
    { type: 'addSessionExercise', ...s, name: 'Supino', newExerciseId: AGACHAMENTO },
    { type: 'addSessionExercise', ...s, name: ' ', newExerciseId: AGACHAMENTO },
  ],
  removeSessionExercise: [
    { type: 'removeSessionExercise', ...supino },
    { type: 'removeSessionExercise', ...s, exerciseId: AGACHAMENTO },
  ],
  addSet: [{ type: 'addSet', ...supino }],
  setSetKg: [
    { type: 'setSetKg', ...supino, index: 0, kg: 62.555 },
    { type: 'setSetKg', ...supino, index: 1, kg: null },
    { type: 'setSetKg', ...supino, index: 0, kg: 10000 },
  ],
  setSetReps: [
    { type: 'setSetReps', ...supino, index: 0, reps: null },
    { type: 'setSetReps', ...supino, index: 1, reps: 6 },
    { type: 'setSetReps', ...supino, index: 0, reps: 2.5 },
  ],
  setSetRir: [
    { type: 'setSetRir', ...supino, index: 0, rir: 3 },
    { type: 'setSetRir', ...supino, index: 1, rir: 0 },
    { type: 'setSetRir', ...supino, index: 0, rir: null },
    { type: 'setSetRir', ...supino, index: 0, rir: 11 },
  ],
  setExerciseRir: [
    { type: 'setExerciseRir', ...supino, rir: 1 },
    { type: 'setExerciseRir', ...supino, rir: null },
    { type: 'setExerciseRir', ...supino, rir: 11 },
  ],
  setExercisePain: [
    { type: 'setExercisePain', ...supino, pain: 6 },
    { type: 'setExercisePain', ...supino, pain: 0 },
    { type: 'setExercisePain', ...supino, pain: null },
    { type: 'setExercisePain', ...supino, pain: 11 },
  ],
  lowerLoadAfterPain: [
    { type: 'lowerLoadAfterPain', ...supino },
    { type: 'lowerLoadAfterPain', ...s, exerciseId: AGACHAMENTO },
  ],
  setSetDone: [
    { type: 'setSetDone', ...supino, index: 1, done: true },
    { type: 'setSetDone', ...supino, index: 0, done: false },
  ],
  removeSet: [
    { type: 'removeSet', ...supino, index: 0 },
    { type: 'removeSet', ...supino, index: 9 },
  ],
  setExerciseNote: [
    { type: 'setExerciseNote', ...supino, text: 'Pulso dir.', now },
    { type: 'setExerciseNote', ...supino, text: ' ', now },
  ],
  setSessionNote: [
    { type: 'setSessionNote', ...s, text: 'Cansado', now },
    { type: 'setSessionNote', ...s, text: '', now },
  ],
  setSessionFeel: [
    { type: 'setSessionFeel', ...s, feel: 2 },
    { type: 'setSessionFeel', ...s, feel: null },
  ],
  setAfterEffect: [
    { type: 'setAfterEffect', ...s, date: date('2026-10-08'), exerciseId: null, text: 'Pernas pesadas', now },
    { type: 'setAfterEffect', ...supino, date: date('2026-10-07'), text: '', now },
    { type: 'setAfterEffect', ...supino, date: date('2026-10-06'), text: 'Hoje', now },
  ],
  appendNote: [
    { type: 'appendNote', ...s, target: { kind: 'session' }, text: 'dois ovos', now },
    { type: 'appendNote', ...supino, target: { kind: 'exercise', exerciseId: supino.exerciseId }, text: 'dois ovos', now },
    { type: 'appendNote', ...supino, target: { kind: 'after', date: date('2026-10-06'), exerciseId: supino.exerciseId }, text: 'dois ovos', now },
  ],
  addSessionCardio: [{ type: 'addSessionCardio', ...s }],
  setSessionCardio: [
    { type: 'setSessionCardio', ...s, minutes: 30 },
    { type: 'setSessionCardio', ...s, minutes: null },
    { type: 'setSessionCardio', ...s, minutes: -1 },
  ],
  setSessionCardioDone: [
    { type: 'setSessionCardioDone', ...s, done: false },
    { type: 'setSessionCardioDone', ...s, done: true },
  ],
  removeSessionCardio: [{ type: 'removeSessionCardio', ...s }],
  joinSuperset: [
    { type: 'joinSuperset', ...supino, joining: [REMO] },
    { type: 'joinSuperset', ...supino, joining: [AGACHAMENTO] },
  ],
  leaveSuperset: [{ type: 'leaveSuperset', ...supino }],
  setSupersets: [
    { type: 'setSupersets', ...s, supersets: [[{ exerciseId: SUPINO, offset: 1 }, { exerciseId: REMO, offset: -1 }]] },
    { type: 'setSupersets', ...s, supersets: [] },
    { type: 'setSupersets', ...s, supersets: [[{ exerciseId: SUPINO, offset: 0 }, { exerciseId: AGACHAMENTO, offset: 0 }]] },
  ],
} satisfies { [T in SessionChange['type']]: Extract<SessionChange, { type: T }>[] }

const everyChange: SessionChange[] = Object.values(changes).flat()

describe('a session change and the sessions document', () => {
  it('reads back every fixture as it is', () => {
    for (const session of [bare, rich]) expect(readBack(session)).toEqual([session])
  })

  it.each([
    ['an empty session', bare],
    ['a session with every optional key', rich],
  ])('every kind of change to %s is either refused or reads back as it is', (_, session: WorkoutSession) => {
    let accepted = 0
    for (const change of everyChange) {
      const result = changeSession(session, change, history)
      if (result.kind !== 'accepted') continue
      accepted++
      expect(readBack(result.session), change.type).toEqual([result.session])
    }
    expect(accepted).toBeGreaterThan(0)
  })

  it('reads back a run of changes as it is after each one', () => {
    let session = rich
    let exercises = history.exercises
    for (const change of everyChange) {
      const next = changeSession(session, change, { ...history, exercises })
      if (next.kind === 'accepted') ({ session, exercises } = next)
      expect(readBack(session), change.type).toEqual([session])
    }
  })
})
