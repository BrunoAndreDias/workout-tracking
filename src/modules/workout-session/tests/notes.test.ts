import { describe, expect, it } from 'vitest'
import { at, date, ids, REMO, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import type { SessionChange } from '../sessionChange.ts'
import { log, on, refusal, S1 } from './sessionFixtures.ts'

const start = on([{ exerciseId: SUPINO, sets: [] }, { exerciseId: REMO, sets: [] }])

describe('exercise notes', () => {
  it('gives one exercise its own note with when it was written and last edited, leaving the others alone', () => {
    const s = log(start, [
      { type: 'setExerciseNote', sessionId: S1, exerciseId: SUPINO, text: 'Ombro esq. a picar', now: at('2026-10-06T18:40:00') },
      { type: 'setExerciseNote', sessionId: S1, exerciseId: SUPINO, text: 'Ombro esq. a picar na 3.ª série', now: at('2026-10-06T18:47:30') },
    ])
    expect(s.exercises).toEqual([
      { exerciseId: SUPINO, sets: [], note: { text: 'Ombro esq. a picar na 3.ª série', createdAt: '2026-10-06T18:40:00', updatedAt: '2026-10-06T18:47:30' } },
      { exerciseId: REMO, sets: [] },
    ])
  })

  it('changes nothing for a note left as it was, and refuses one on an Exercise the session does not have', () => {
    const note = (exerciseId: ExerciseId, text: string): SessionChange => ({ type: 'setExerciseNote', sessionId: S1, exerciseId, text, now: at('2026-10-06T18:40:00') })
    const s = log(start, [note(SUPINO, 'Bem')])
    expect(log(s, [note(SUPINO, 'Bem'), note(REMO, '')])).toBe(s)
    expect(refusal(s, note(ids.exercise('agachamento'), 'Bem'))).toBe('the Exercise is in the session')
  })

  it('removes the note, key and all, when cleared to blank', () => {
    const s = log(start, [
      { type: 'setExerciseNote', sessionId: S1, exerciseId: REMO, text: 'Bem', now: at('2026-10-06T18:40:00') },
      { type: 'setExerciseNote', sessionId: S1, exerciseId: REMO, text: '', now: at('2026-10-06T18:41:00') },
    ])
    expect(Object.keys(s.exercises[1])).toEqual(['exerciseId', 'sets'])
  })
})

describe('the session note', () => {
  it('keeps when it was written and last edited, and a blank one removes the key', () => {
    const s = log(start, [
      { type: 'setSessionNote', sessionId: S1, text: 'Pouco tempo', now: at('2026-10-06T19:00:00') },
      { type: 'setSessionNote', sessionId: S1, text: 'Pouco tempo, cortei o remo', now: at('2026-10-06T19:10:00') },
    ])
    expect(s.note).toEqual({ text: 'Pouco tempo, cortei o remo', createdAt: '2026-10-06T19:00:00', updatedAt: '2026-10-06T19:10:00' })
    expect(log(s, [{ type: 'setSessionNote', sessionId: S1, text: ' ', now: at('2026-10-06T19:20:00') }])).not.toHaveProperty('note')
  })
})

describe('end feel and After-effects', () => {
  const after = (day: string, exerciseId: ExerciseId | null, text: string, now: string): SessionChange => ({ type: 'setAfterEffect', sessionId: S1, date: date(day), exerciseId, text, now: at(now) })

  it('rates how the session felt at its end, and null removes the key', () => {
    const rated = log(start, [
      { type: 'setSessionFeel', sessionId: S1, feel: 2 },
      { type: 'setSessionFeel', sessionId: S1, feel: 4 },
    ])
    expect(rated.feel).toBe(4)
    expect(Object.keys(log(rated, [{ type: 'setSessionFeel', sessionId: S1, feel: null }]))).toEqual(['id', 'date', 'workoutDayId', 'exercises'])
  })

  it('keeps one After-effect per later date and Exercise, with when it was written and last edited', () => {
    const s = log(start, [
      after('2026-10-07', null, 'Pernas pesadas', '2026-10-07T08:00:00'),
      after('2026-10-07', SUPINO, 'Ombro dói', '2026-10-07T08:05:00'),
      after('2026-10-08', SUPINO, 'Ombro melhor', '2026-10-08T09:00:00'),
      after('2026-10-07', SUPINO, 'Ombro dói ao levantar o braço', '2026-10-07T21:30:00'),
    ])
    expect(s.after).toEqual([
      { date: '2026-10-07', exerciseId: null, note: { text: 'Pernas pesadas', createdAt: '2026-10-07T08:00:00', updatedAt: '2026-10-07T08:00:00' } },
      { date: '2026-10-07', exerciseId: SUPINO, note: { text: 'Ombro dói ao levantar o braço', createdAt: '2026-10-07T08:05:00', updatedAt: '2026-10-07T21:30:00' } },
      { date: '2026-10-08', exerciseId: SUPINO, note: { text: 'Ombro melhor', createdAt: '2026-10-08T09:00:00', updatedAt: '2026-10-08T09:00:00' } },
    ])
  })

  it('removes an After-effect cleared to blank, and the key with the last one', () => {
    const two = log(start, [after('2026-10-07', null, 'Pernas pesadas', '2026-10-07T08:00:00'), after('2026-10-08', REMO, 'Costas ok', '2026-10-08T08:00:00')])
    const one = log(two, [after('2026-10-07', null, ' ', '2026-10-07T09:00:00')])
    expect(one.after?.map((a) => a.note.text)).toEqual(['Costas ok'])
    expect(log(one, [after('2026-10-08', REMO, '', '2026-10-08T09:00:00')])).not.toHaveProperty('after')
  })

  it('refuses an After-effect on the session’s own date or on an Exercise it does not have', () => {
    for (const change of [after('2026-10-06', null, 'Hoje', '2026-10-06T20:00:00'), after('2026-10-07', ids.exercise('ex-outro'), 'Outro', '2026-10-07T08:00:00')])
      expect(refusal(start, change)).toBe('an After-effect is dated after its session, on the session or one of its Exercises')
  })
})

describe('a dictated note', () => {
  const append = (target: Extract<SessionChange, { type: 'appendNote' }>['target'], text: string, now: string): SessionChange => ({ type: 'appendNote', sessionId: S1, target, text, now: at(now) })

  it('is added after whatever the note holds when it arrives, keeping the edits made meanwhile', () => {
    const typed = log(start, [
      { type: 'setExerciseNote', sessionId: S1, exerciseId: SUPINO, text: 'A', now: at('2026-10-06T18:40:00') },
      { type: 'setExerciseNote', sessionId: S1, exerciseId: SUPINO, text: 'A joelho', now: at('2026-10-06T18:41:00') },
    ])
    const s = log(typed, [append({ kind: 'exercise', exerciseId: SUPINO }, 'dois ovos', '2026-10-06T18:42:00')])
    expect(s.exercises[0].note).toEqual({ text: 'A joelho dois ovos', createdAt: '2026-10-06T18:40:00', updatedAt: '2026-10-06T18:42:00' })
    const session = log(start, [append({ kind: 'session' }, 'dois ovos', '2026-10-06T19:00:00')])
    expect(session.note?.text).toBe('dois ovos')
    const effect = log(start, [append({ kind: 'after', date: date('2026-10-07'), exerciseId: null }, 'dois ovos', '2026-10-07T08:00:00')])
    expect(effect.after?.[0].note.text).toBe('dois ovos')
  })

  it('changes nothing for a blank text or an Exercise the session no longer has, and logs no refusal', () => {
    const s = log(start, [append({ kind: 'exercise', exerciseId: SUPINO }, 'Bem', '2026-10-06T18:40:00')])
    expect(log(s, [append({ kind: 'exercise', exerciseId: SUPINO }, '  ', '2026-10-06T18:41:00')])).toBe(s)
    expect(log(s, [append({ kind: 'exercise', exerciseId: ids.exercise('agachamento') }, 'Bem', '2026-10-06T18:41:00')])).toBe(s)
    expect(log(s, [append({ kind: 'after', date: date('2026-10-07'), exerciseId: ids.exercise('agachamento') }, 'Bem', '2026-10-07T08:00:00')])).toBe(s)
  })
})
