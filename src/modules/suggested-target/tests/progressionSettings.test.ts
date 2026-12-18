import { describe, expect, it } from 'vitest'
import { DEFAULT_BANDS, DEFAULT_PROGRESSION, NIVEIS } from '../../../domain/progression.ts'
import type { Progression } from '../../../domain/progression.ts'
import { done, planned, session, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { LoggedSet, RepRange, SessionExercise, SetTarget } from '../../../domain/workouts.ts'
import { startAt } from './fixtures.ts'

const MAIN: RepRange = { min: 6, max: 8 }
const TWO: SetTarget = { kg: 60, reps: 8, rir: 2 }
const three = (kg: number | null, reps: number): LoggedSet[] => [done(reps, kg, 2), done(reps, kg, 2), done(reps, kg, 2)]

const withBands = (bands: Progression['bands']): Progression => ({ ...DEFAULT_PROGRESSION, bands })
const FROM_100 = withBands([...DEFAULT_BANDS, { from: 100, step: 5 }])

const startFrom = (exercise: Pick<SessionExercise, 'sets'> & Partial<Pick<SessionExercise, 'pain' | 'lowerLoad' | 'target'>>, progression: Progression, light = false) => {
  const last = session('s1', '2026-10-01', [{ exerciseId: SUPINO, target: TWO, ...exercise }])
  const found = startAt('2026-10-06', [planned(SUPINO, 'main', 3, MAIN)], [last], light, progression)[0]
  return found && { kg: found.target.kg, reps: found.target.reps, reason: found.reason }
}

describe('the load step follows the band of the current load', () => {
  it('raises by the step of the band the load sits in: 100 kg is in the 100 kg band', () => {
    expect(startFrom({ sets: three(100, 8) }, FROM_100)?.kg).toBe(105)
  })

  it('drops by the step of the band of the current load, not of the load it lands on', () => {
    expect(startFrom({ sets: three(102.5, 8), pain: 7, lowerLoad: true }, FROM_100)?.kg).toBe(97.5)
  })

  it('raises 24 kg to 25 kg and 25 kg to 27,5 kg, as the default bands did', () => {
    expect(startFrom({ sets: three(24, 8) }, FROM_100)?.kg).toBe(25)
    expect(startFrom({ sets: three(25, 8) }, FROM_100)?.kg).toBe(27.5)
  })

  it('holds the load when a one-step drop would reach 0 kg', () => {
    const coarse = withBands([{ from: 0, step: 2.5 }])
    const held = startFrom({ sets: three(2, 8), pain: 7, lowerLoad: true }, coarse)
    expect(held?.kg).toBe(2)
  })

  it('adds the first band step to a bodyweight Exercise past its range', () => {
    expect(startFrom({ sets: three(null, 8) }, DEFAULT_PROGRESSION)?.kg).toBe(1)
    expect(startFrom({ sets: three(null, 8) }, withBands([{ from: 0, step: 2.5 }, { from: 25, step: 5 }]))?.kg).toBe(2.5)
  })

  it('warns of a held drop with the step of the band', () => {
    const below = (kg: number) => ({ sets: [done(5, kg, 0), done(5, kg, 0), done(5, kg, 0)] })
    expect(startFrom(below(100), FROM_100)?.reason).toContain('desce para 95 kg')
    expect(startFrom(below(100), DEFAULT_PROGRESSION)?.reason).toContain('desce para 97,5 kg')
  })
})

describe('the Nível sets the RIR Target of a new session', () => {
  const [beginner, , advanced] = NIVEIS
  const at = (rir: Progression['rir']): Progression => ({ ...DEFAULT_PROGRESSION, rir })

  it('starts a Principal at the range of the Nível, and keeps the target with its numbers', () => {
    expect(startAt('2026-10-06', [planned(SUPINO, 'main', 3, MAIN)], [session('s1', '2026-10-01', [{ exerciseId: SUPINO, sets: three(60, 8), target: TWO }])], false, at(advanced?.rir ?? DEFAULT_PROGRESSION.rir))[0]?.target).toMatchObject({ rir: 1, rirMax: 2 })
    expect(startAt('2026-10-06', [planned(SUPINO, 'main', 3, MAIN)], [session('s1', '2026-10-01', [{ exerciseId: SUPINO, sets: three(60, 8), target: TWO }])], false, at(beginner?.rir ?? DEFAULT_PROGRESSION.rir))[0]?.target).toMatchObject({ rir: 2, rirMax: 3 })
  })

  it('reads a last session that kept no target against the fixed Intermédio value, and names the new target', () => {
    const noTarget = { sets: three(60, 8), target: undefined }
    const first = startFrom(noTarget, at(advanced?.rir ?? DEFAULT_PROGRESSION.rir))
    expect(first?.reason).toContain('Novo alvo: RIR 1–2')
    expect(startFrom(noTarget, DEFAULT_PROGRESSION)?.reason).not.toContain('Novo alvo')
  })

  it('shifts the reps by the change of the lower end of the target', () => {
    const base = startFrom({ sets: three(60, 6) }, DEFAULT_PROGRESSION)
    const lower = startFrom({ sets: three(60, 6) }, at(advanced?.rir ?? DEFAULT_PROGRESSION.rir))
    expect([base?.reps, lower?.reps]).toEqual([7, 8])
  })
})
