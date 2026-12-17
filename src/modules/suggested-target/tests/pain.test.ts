import { describe, expect, it } from 'vitest'
import type { LoggedSet, RepRange, SessionExercise, SetTarget } from '../../../domain/workouts.ts'
import { done, pending, planned, session, SUPINO } from '../../../domain/workoutFixtures.ts'
import { startAt } from './fixtures.ts'

const MAIN: RepRange = { min: 6, max: 8 }
const TWO: SetTarget = { kg: 60, reps: 8, rir: 2 }
const three = (kg: number | null, reps: number, rir: number | null = 2): LoggedSet[] => [done(reps, kg, rir), done(reps, kg, rir), done(reps, kg, rir)]

type Logged = Pick<SessionExercise, 'sets'> & Partial<Pick<SessionExercise, 'pain' | 'lowerLoad'>>

const logged = (id: string, on: string, exercise: Logged) => session(id, on, [{ exerciseId: SUPINO, target: TWO, ...exercise }])

function startFrom(sessions: ReturnType<typeof logged>[], light = false) {
  const found = startAt('2026-10-06', [planned(SUPINO, 'main', 3, MAIN)], sessions, light)[0]
  return found && { kg: found.target.kg, reps: found.target.reps, reason: found.reason }
}

describe('pain in the latest session of an Exercise', () => {
  it('holds the load past the top of the range, with the reps at the top, and names the pain', () => {
    expect(startFrom([logged('s1', '2026-10-01', { sets: three(60, 8), pain: 6 })])).toEqual({
      kg: 60,
      reps: 8,
      reason: 'Última: 60 kg × 8/8/8 · RIR 2, alvo 2. Dor 6 no último treino: mantém 60 kg × 8.',
    })
  })

  it('changes nothing at 5 or less, or with no score', () => {
    const rises = { kg: 62.5, reps: 6, reason: 'Última: 60 kg × 8/8/8 · RIR 2, alvo 2. Sobram repetições acima de 6–8, por isso sobe para 62,5 kg e faz 6.' }
    for (const pain of [0, 5]) expect(startFrom([logged('s1', '2026-10-01', { sets: three(60, 8), pain })])).toEqual(rises)
    expect(startFrom([logged('s1', '2026-10-01', { sets: three(60, 8) })])).toEqual(rises)
  })

  it('lets the reps rise inside the range under the hold', () => {
    expect(startFrom([logged('s1', '2026-10-01', { sets: three(60, 6), pain: 7 })])).toMatchObject({ kg: 60, reps: 7 })
  })

  it('never adds the first kilo to a bodyweight Exercise', () => {
    expect(startFrom([logged('s1', '2026-10-01', { sets: three(null, 8), pain: 6 })])).toEqual({
      kg: null,
      reps: 8,
      reason: 'Última: peso corporal × 8/8/8 · RIR 2, alvo 2. Dor 6 no último treino: mantém peso corporal × 8.',
    })
  })

  it('counts a session with a score and no set done, taking the kg and reps from the session before', () => {
    const before = logged('s1', '2026-09-28', { sets: three(60, 8) })
    const stopped = logged('s2', '2026-10-01', { sets: [pending(8, 62.5)], pain: 7 })
    expect(startFrom([before, stopped])).toEqual({ kg: 60, reps: 8, reason: 'Última: 60 kg × 8/8/8 · RIR 2, alvo 2. Dor 7 no último treino: mantém 60 kg × 8.' })
  })

  it('reads only the latest session, so a later one with no pain lifts the hold', () => {
    const painful = logged('s1', '2026-09-28', { sets: three(60, 7), pain: 7 })
    expect(startFrom([painful, logged('s2', '2026-10-01', { sets: three(60, 8) })])).toMatchObject({ kg: 62.5 })
  })

  it('keeps a drop after two sessions below the range, and names the pain', () => {
    const below = (id: string, on: string, pain?: number) => logged(id, on, { sets: three(80, 5, 0), ...(pain !== undefined && { pain }) })
    expect(startFrom([below('s0', '2026-09-28'), below('s1', '2026-10-01', 6)])?.reason).toBe(
      'Última: 80 kg × 5/5/5 · RIR 0, alvo 2. Dor 6 no último treino. Com este esforço ficarias abaixo de 6–8 pela segunda vez, por isso desce para 77,5 kg e faz 6.',
    )
  })

  it('names the pain in a Light Week, where the change of target brings the load down anyway', () => {
    const reason = startFrom([logged('s1', '2026-10-01', { sets: three(60, 6), pain: 6 })], true)?.reason
    expect(reason).toMatch(/^Última: 60 kg × 6\/6\/6 · RIR 2, alvo 2\. Semana leve: alvo RIR 4\. Dor 6 no último treino\. Com este esforço ficarias abaixo de 6–8, por isso desce para 57,5 kg e faz \d\.$/)
  })

  it('brings the load down one step after "Baixar carga", with the reps worked out again', () => {
    const marked = logged('s1', '2026-10-01', { sets: three(60, 8), pain: 7, lowerLoad: true })
    expect(startFrom([marked])).toEqual({ kg: 57.5, reps: 8, reason: 'Última: 60 kg × 8/8/8 · RIR 2, alvo 2. Dor 7 no último treino e escolheste baixar a carga: desce para 57,5 kg e faz 8.' })
    const light = logged('s1', '2026-10-01', { sets: three(20, 8), pain: 7, lowerLoad: true })
    expect(startFrom([light])).toMatchObject({ kg: 19 })
  })

  it('reads the lower-load mark only on the latest session', () => {
    const marked = logged('s1', '2026-09-28', { sets: three(60, 7), pain: 7, lowerLoad: true })
    expect(startFrom([marked, logged('s2', '2026-10-01', { sets: three(60, 7), pain: 6 })])).toMatchObject({ kg: 60, reps: 8 })
  })
})
