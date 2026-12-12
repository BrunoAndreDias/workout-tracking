import { note } from '../../../domain/workoutFixtures.ts'
import { readWorkoutSessions } from '../sessionsDocument.ts'
import { storedSessions } from '../testing.ts'

export function readSessions(raw: unknown) {
  const read = readWorkoutSessions(raw)
  return read.kind === 'read' ? read.sessions : null
}

export const SET = { done: true, kg: 62.5, reps: 8, rir: 2 }

export const NOTE = { text: 'Ombro ok', createdAt: '2026-10-06T19:30:00', updatedAt: '2026-10-06T19:41:00' }

export const SESSION = {
  id: 's1',
  date: '2026-10-06',
  workoutDayId: 'd1',
  exercises: [
    {
      exerciseId: 'e1',
      sets: [SET, { done: true, kg: null, reps: 10, rir: null }, { done: false, kg: 60, reps: 8, rir: null }],
      target: { kg: 62.5, reps: 8, rir: 2 },
      note: { text: 'Pulso dir. a doer na última', createdAt: '2026-10-06T19:12:00', updatedAt: '2026-10-06T19:12:00' },
    },
  ],
  note: NOTE,
}

export const AFTER = [
  { date: '2026-10-07', exerciseId: null, note: { text: 'Pernas pesadas', createdAt: '2026-10-07T08:10:00', updatedAt: '2026-10-07T08:10:00' } },
  { date: '2026-10-08', exerciseId: 'e1', note: { text: 'Pulso ainda dói', createdAt: '2026-10-08T09:00:00', updatedAt: '2026-10-08T09:20:00' } },
]

export const FULL = {
  id: 's1',
  date: '2026-10-06',
  workoutDayId: 'd1',
  exercises: [
    {
      exerciseId: 'e1',
      sets: [{ done: true, kg: 10, reps: 12, rir: 2 }],
      target: { kg: 10, reps: 12, rir: 3, rirMax: 5, light: true },
      reason: 'Última: 10 kg × 12 · RIR 2, alvo 3–5. Faz 12 com 10 kg.',
      note: note('Pulso', '2026-10-06T19:12:00'),
    },
  ],
  note: note('Bom treino', '2026-10-06T19:30:00'),
  feel: 4,
  after: [{ date: '2026-10-07', exerciseId: 'e1', note: note('Pulso ainda dói', '2026-10-07T08:10:00') }],
}

export const sessions = (...list: unknown[]) => storedSessions(list)

export const withSets = (sets: unknown[]) => sessions({ ...SESSION, exercises: [{ exerciseId: 'e1', sets }] })

export const withExercise = (keys: object) => ({ ...SESSION, exercises: [{ ...SESSION.exercises[0], ...keys }] })

export const withCardio = (cardio: unknown) => sessions({ ...SESSION, cardio })
