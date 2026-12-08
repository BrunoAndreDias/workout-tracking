import { describe, expect, it } from 'vitest'
import { at, date, done, ids, pending, REMO, session, SUPINO } from '../../../domain/workoutFixtures.ts'
import { log, logged, on, S1 } from './sessionFixtures.ts'

describe('the Exercises of a session', () => {
  const start = on([{ exerciseId: SUPINO, sets: [pending(8, 60)] }])
  const add = (name: string, newExerciseId = REMO) => ({ type: 'addSessionExercise' as const, sessionId: S1, name, newExerciseId })

  it('an Exercise added to a session copies its last done sets, pending', () => {
    const earlier = session('s0', '2026-10-01', [{ exerciseId: REMO, sets: [done(10, 40, 1), pending(10, 40)] }])
    const s = log(start, [add('Remo')], { exercises: [{ id: REMO, name: 'Remo' }], sessions: [earlier, start] })
    expect(s.exercises[1]).toEqual({ exerciseId: REMO, sets: [pending(10, 40)] })
    expect(s.exercises[1]).not.toHaveProperty('reason')
  })

  it('an Exercise never done before starts with one empty set, and a new name joins the Exercises', () => {
    const s = logged(start, [add('  Remo ')])
    expect(s.session.exercises[1]).toEqual({ exerciseId: REMO, sets: [pending(null, null)] })
    expect(s.exercises).toEqual([{ id: REMO, name: 'Remo' }])
  })

  it('adding an Exercise the session already has, or a blank name, does nothing', () => {
    const history = { exercises: [{ id: SUPINO, name: 'Supino' }], sessions: [] }
    expect(log(start, [add('supino'), add('  ')], history)).toBe(start)
  })

  it('refuses a new Exercise whose id is taken', () => {
    const history = { exercises: [{ id: SUPINO, name: 'Supino' }], sessions: [] }
    expect(logged(start, [add('Exercício novo', SUPINO)], history)).toEqual({ session: start, exercises: history.exercises })
  })

  it('removing an Exercise from the session removes its After-effects, and the key with the last', () => {
    const two = on([{ exerciseId: SUPINO, sets: [] }, { exerciseId: REMO, sets: [] }])
    const after = (exerciseId: typeof SUPINO, text: string) => ({ type: 'setAfterEffect' as const, sessionId: S1, date: date('2026-10-07'), exerciseId, text, now: at('2026-10-07T08:00:00') })
    const s = log(two, [after(SUPINO, 'Ombro dói'), after(REMO, 'Costas ok'), { type: 'removeSessionExercise', sessionId: S1, exerciseId: SUPINO }])
    expect(s.after?.map((a) => [a.exerciseId, a.note.text])).toEqual([[REMO, 'Costas ok']])
    expect(log(s, [{ type: 'removeSessionExercise', sessionId: S1, exerciseId: REMO }])).not.toHaveProperty('after')
  })

  it('removing an Exercise the session does not have changes nothing', () => {
    expect(log(start, [{ type: 'removeSessionExercise', sessionId: S1, exerciseId: ids.exercise('ex-outro') }])).toBe(start)
  })
})
