import { describe, expect, it } from 'vitest'
import type { LoggedSet, PlannedExercise, RepRange, SetTarget } from '../../../domain/workouts.ts'
import { SUPINO, REMO, done, planned, session, HISTORY, PEITO, ids } from '../../../domain/workoutFixtures.ts'
import { expectPresent } from '../../../domain/expectPresent.ts'
import { startAt, startFor } from './fixtures.ts'

const MAIN: RepRange = { min: 6, max: 8 }
const ISOLATION: RepRange = { min: 10, max: 15 }

function next(role: PlannedExercise['role'], range: RepRange, sets: LoggedSet[], aimed?: SetTarget) {
  const last = session('s0', '2026-10-01', [{ exerciseId: SUPINO, sets, ...(aimed && { target: aimed }) }])
  return expectPresent(startFor(role, range, [last]))
}

const TWO: SetTarget = { kg: 60, reps: 7, rir: 2 }
const ONE_TO_THREE: SetTarget = { kg: 10, reps: 12, rir: 1, rirMax: 3 }
const ZERO_TO_THREE: SetTarget = { kg: 10, reps: 12, rir: 0, rirMax: 3 }

describe('the Suggested Target follows the RIR table', () => {
  it('is unchanged by a Cardio, done alone in a later session or beside the sets', () => {
    const lifted = session('s0', '2026-10-01', [{ exerciseId: SUPINO, sets: [done(6, 60, 2), done(6, 60, 2)], target: TWO }])
    const mixed = { ...lifted, cardio: { done: true, minutes: 20, at: 1 } } as const
    const cardioOnly = { ...session('s1', '2026-10-03', []), cardio: { done: true, minutes: 60, at: 0 } } as const
    expect(startFor('main', MAIN, [mixed, cardioOnly])).toEqual(startFor('main', MAIN, [lifted]))
    expect(startFor('main', MAIN, [mixed, cardioOnly])).toEqual({ kg: 60, reps: 7 })
  })

  it('adds one rep at the same load for a set anywhere inside its RIR Target', () => {
    for (const rir of [0, 1, 2, 3]) expect(next('isolation', ISOLATION, [done(12, 10, rir)], ZERO_TO_THREE)).toEqual({ kg: 10, reps: 13 })
    expect(next('main', MAIN, [done(6, 60, 2), done(6, 60, 2)], TWO)).toEqual({ kg: 60, reps: 7 })
  })

  it('counts a set with no RIR logged as on target', () => {
    expect(next('main', MAIN, [done(6, 60), done(6, 60)], TWO)).toEqual({ kg: 60, reps: 7 })
    expect(next('isolation', ISOLATION, [done(12, 20)])).toEqual({ kg: 20, reps: 13 })
  })

  it('adds two reps at the same load when the sets were easier than the target', () => {
    expect(next('main', MAIN, [done(6, 60, 4), done(6, 60, 4)], TWO)).toEqual({ kg: 60, reps: 8 })
    expect(next('isolation', ISOLATION, [done(11, 10, 5)], ZERO_TO_THREE)).toEqual({ kg: 10, reps: 13 })
  })

  it('keeps the same kg × reps when a set was harder than the target but short of failure', () => {
    expect(next('main', MAIN, [done(7, 60, 1), done(7, 60, 1)], TWO)).toEqual({ kg: 60, reps: 7 })
  })

  it('backs off one rep at the same load after a set to failure', () => {
    expect(next('main', MAIN, [done(8, 60, 0)], TWO)).toEqual({ kg: 60, reps: 7 })
    expect(next('abs', ISOLATION, [done(12, 10, 0)], ONE_TO_THREE)).toEqual({ kg: 10, reps: 11 })
  })

  it('counts a set to failure as on target for Isolamento, whose RIR Target 0–3 lets the last set go to failure', () => {
    expect(next('isolation', ISOLATION, [done(12, 10, 2), done(12, 10, 0)], ZERO_TO_THREE)).toEqual({ kg: 10, reps: 13 })
  })

  it('adds one more rep to Isolamento the first time after a session that aimed at the old 1–3', () => {
    expect(next('isolation', ISOLATION, [done(12, 10, 1)], ONE_TO_THREE)).toEqual({ kg: 10, reps: 14 })
  })

  it('lets the hardest set decide, so every set gets its kg × reps', () => {
    expect(next('main', MAIN, [done(7, 60, 2), done(7, 60, 2), done(7, 60, 0)], TWO)).toEqual({ kg: 60, reps: 6 })
  })
  it('shifts the reps by the change of target, never rising more than 2 over the lowest done reps', () => {
    expect(next('isolation', ISOLATION, [done(12, 10, 4), done(13, 10, 4)], { kg: 10, reps: 12, rir: 4 })).toEqual({ kg: 10, reps: 14 })
    expect(next('main', MAIN, [done(7, 60, 0)], { kg: 60, reps: 7, rir: 0 })).toEqual({ kg: 60, reps: 6 })
  })
  it('goes up one load step past the top of the range: 1 kg under 25 kg, 2,5 kg from 25 kg', () => {
    const up = (kg: number) => next('isolation', ISOLATION, [done(15, kg, 2)], { ...ZERO_TO_THREE, kg }).kg
    expect([up(10), up(24), up(25)]).toEqual([11, 25, 27.5])
  })

  it('never goes up more than one load step, however easy the sets were, re-estimating the reps in the range', () => {
    const { kg, reps } = next('main', MAIN, [done(8, 80, 5), done(8, 80, 5)], TWO)
    expect(kg).toBe(82.5)
    expect(reps).toBeGreaterThanOrEqual(MAIN.min)
    expect(reps).toBeLessThanOrEqual(MAIN.max)
  })

  it('moves only the reps of a bodyweight Exercise within the range, and stays at bodyweight below it', () => {
    const bodyweight = { ...TWO, kg: null }
    expect(next('main', MAIN, [done(6, null, 2), done(6, null, 2)], bodyweight)).toEqual({ kg: null, reps: 7 })
    expect(next('main', MAIN, [done(7, null, 1)], bodyweight)).toEqual({ kg: null, reps: 7 })
    expect(next('main', MAIN, [done(6, null, 4)], bodyweight)).toEqual({ kg: null, reps: 8 })
    expect(next('main', MAIN, [done(5, null, 0)], bodyweight)).toEqual({ kg: null, reps: 6 })
  })

  it('adds 1 kg to a bodyweight Exercise past the top of the range, at the bottom of the range', () => {
    const bodyweight = { ...TWO, kg: null }
    expect(next('main', MAIN, [done(8, null, 2), done(8, null, 2), done(8, null, 2)], bodyweight)).toEqual({ kg: 1, reps: 6 })
    expect(next('main', MAIN, [done(8, null, 5)], bodyweight)).toEqual({ kg: 1, reps: 6 })
    expect(next('isolation', ISOLATION, [done(15, null, 2)], { ...ZERO_TO_THREE, kg: null })).toEqual({ kg: 1, reps: 10 })
  })

  it('steps an added load past the top of the range like any load', () => {
    expect(next('main', MAIN, [done(8, 1, 2), done(8, 1, 2), done(8, 1, 2)], { ...TWO, kg: 1 })).toEqual({ kg: 2, reps: 6 })
  })

  it('reads only the sets at the last set’s load', () => {
    expect(next('main', MAIN, [done(3, 60, 0), done(6, 80, 2), done(6, 80, 2)], { ...TWO, kg: 80 })).toEqual({ kg: 80, reps: 7 })
  })
})

describe('the Suggested Target below the bottom of the range', () => {
  const at = (on: string, sets: LoggedSet[]) => session(`s-${on}`, on, [{ exerciseId: SUPINO, sets, target: TWO }])
  const below = (kg: number) => [done(6, kg, 0), done(5, kg, 0)]
  const inRange = (kg: number) => [done(7, kg, 2), done(7, kg, 2)]

  it('repeats the load at the bottom of the range after one session below it', () => {
    expect(startFor('main', MAIN, [at('2026-10-01', below(80))])).toEqual({ kg: 80, reps: 6 })
    expect(startFor('main', MAIN, [at('2026-09-28', inRange(80)), at('2026-10-01', below(80))])).toEqual({ kg: 80, reps: 6 })
  })

  it('goes down one load step after two sessions in a row below it: 1 kg under 25 kg, 2,5 kg from 25 kg', () => {
    expect(startFor('main', MAIN, [at('2026-09-28', below(80)), at('2026-10-01', below(80))])).toEqual({ kg: 77.5, reps: 6 })
    expect(startFor('main', MAIN, [at('2026-10-01', below(20)), at('2026-09-28', below(20))])).toEqual({ kg: 19, reps: 6 })
  })

  it('does not go down when a session in the range came between two below it', () => {
    expect(startFor('main', MAIN, [at('2026-09-24', below(80)), at('2026-09-28', inRange(80)), at('2026-10-01', below(80))])).toEqual({ kg: 80, reps: 6 })
  })

  it('counts the session before only at the same load, so one session below a new load repeats it', () => {
    expect(startFor('main', MAIN, [at('2026-09-24', below(80)), at('2026-09-28', below(80)), at('2026-10-01', below(77.5))])).toEqual({ kg: 77.5, reps: 6 })
  })

  it('goes down 2,5 kg from 25 kg after two sessions below it', () => {
    expect(startFor('main', MAIN, [at('2026-09-28', below(25)), at('2026-10-01', below(25))])).toEqual({ kg: 22.5, reps: 6 })
  })

  it('reads a session before that kept no target against the Role’s normal target', () => {
    const unaimed = session('s-before', '2026-09-28', [{ exerciseId: SUPINO, sets: below(80) }])
    expect(startFor('main', MAIN, [unaimed, at('2026-10-01', below(80))])).toEqual({ kg: 77.5, reps: 6 })
  })

  it('goes down at once when only a light block’s target takes the reps below the range', () => {
    const bottom = session('s0', '2026-10-01', [{ exerciseId: SUPINO, sets: [done(6, 60, 2)], target: TWO }])
    expect(startAt('2026-10-06', [planned(SUPINO, 'main', 1, MAIN)], [bottom], true)[0]).toMatchObject({
      target: { kg: 57.5, reps: 6 },
      reason: 'Última: 60 kg × 6 · RIR 2, alvo 2. Semana leve: alvo RIR 4. Com este esforço ficarias abaixo de 6–8, por isso desce para 57,5 kg e faz 6.',
    })
  })

  it('goes down at once when the next target lowers the reps, even after a session below the range on its own', () => {
    const into = (reps: number, light: boolean) => {
      const last = session('s0', '2026-10-01', [{ exerciseId: SUPINO, sets: [done(reps, 60, 2)], target: TWO }])
      return startAt('2026-10-06', [planned(SUPINO, 'main', 1, MAIN)], [last], light)[0]
    }
    expect(into(4, true)).toMatchObject({ target: { kg: 57.5, reps: 6 }, reason: 'Última: 60 kg × 4 · RIR 2, alvo 2. Semana leve: alvo RIR 4. Com este esforço ficarias abaixo de 6–8, por isso desce para 57,5 kg e faz 6.' })
    expect(next('main', MAIN, [done(4, 60, 2)], ONE_TO_THREE)).toEqual({ kg: 57.5, reps: 6 })
  })

  it('never suggests a heavier load after a worse session under the same change of target', () => {
    const kgAfter = (reps: number, light: boolean) => {
      const last = session('s0', '2026-10-01', [{ exerciseId: SUPINO, sets: [done(reps, 60, 2)], target: TWO }])
      return startAt('2026-10-06', [planned(SUPINO, 'main', 1, MAIN)], [last], light)[0]?.target.kg
    }
    expect([6, 5, 4].map((reps) => kgAfter(reps, true))).toEqual([57.5, 57.5, 57.5])
    expect([7, 6, 5, 4].map((reps) => kgAfter(reps, false))).toEqual([60, 60, 60, 60])
  })

  it('counts a session only by its own sets against its own target, so a light block’s entry is not a session below the range', () => {
    const LIGHT: SetTarget = { kg: 60, reps: 6, rir: 4, light: true }
    const lightAt = (on: string, sets: LoggedSet[]) => session(`s-${on}`, on, [{ exerciseId: SUPINO, sets, target: { ...LIGHT, kg: sets[0]?.kg ?? null } }])
    const entry = at('2026-09-28', [done(6, 60, 2)])
    const lightStart = (sessions: ReturnType<typeof session>[]) => startAt('2026-10-06', [planned(SUPINO, 'main', 1, MAIN)], sessions, true)[0]?.target
    expect(lightStart([entry, lightAt('2026-10-01', [done(4, 60, 4)])])).toMatchObject({ kg: 60, reps: 6 })
    expect(lightStart([entry, lightAt('2026-10-01', [done(4, 57.5, 4)])])).toMatchObject({ kg: 57.5, reps: 6 })
  })

  it('takes the session before from the one logged before it on the same day', () => {
    const first = session('s1', '2026-10-01', [{ exerciseId: SUPINO, sets: below(80), target: TWO }])
    const second = session('s2', '2026-10-01', [{ exerciseId: SUPINO, sets: below(80), target: TWO }])
    expect(startFor('main', MAIN, [first, second])).toEqual({ kg: 77.5, reps: 6 })
  })
})

describe('the Suggested Target’s change of RIR Target', () => {
  const lightExercise = [planned(SUPINO, 'main', 1, MAIN)]
  const sets = (reps: number, rir: number) => [done(reps, 60, rir)]

  it('aims a light block 2 RIR further from failure and keeps it as light', () => {
    const before = session('s0', '2026-10-01', [{ exerciseId: SUPINO, sets: sets(7, 2), target: { kg: 60, reps: 7, rir: 2 } }])
    expect(startAt('2026-10-06', lightExercise, [before], true)[0]).toEqual({ exerciseId: SUPINO, target: { kg: 60, reps: 6, rir: 4, light: true }, reason: 'Última: 60 kg × 7 · RIR 2, alvo 2. Semana leve: alvo RIR 4. Faz 6 com 60 kg.' })
  })

  it('reads a session that kept no target as aiming at the Role’s normal RIR Target, even in a light block', () => {
    const unaimed = session('s0', '2026-10-01', [{ exerciseId: SUPINO, sets: sets(7, 2) }])
    expect(startAt('2026-10-06', lightExercise, [unaimed], true)[0]).toMatchObject({ target: { kg: 60, reps: 6 } })
  })

  it('returns to a normal block with the reps rising by at most 2', () => {
    const deload = session('s0', '2026-10-01', [{ exerciseId: SUPINO, sets: sets(6, 4), target: { kg: 60, reps: 6, rir: 4, light: true } }])
    expect(startAt('2026-10-06', lightExercise, [deload])[0]).toEqual({ exerciseId: SUPINO, target: { kg: 60, reps: 8, rir: 2 }, reason: 'Última: 60 kg × 6 · RIR 4, alvo 4. Volta ao alvo RIR 2. Faz 8 com 60 kg.' })
  })

  it('saves each Role’s own RIR Target and leaves out an Exercise never done', () => {
    const fresh = ids.exercise('ex-new')
    const last = [{ exerciseId: SUPINO, sets: [done(7, 60, 2)] }, { exerciseId: REMO, sets: [done(12, 10, 1)] }]
    const exercises = [planned(SUPINO, 'main', 3, MAIN), planned(REMO, 'isolation', 3, ISOLATION), planned(fresh, 'abs', 3, ISOLATION)]
    expect(startAt('2026-10-06', exercises, [session('s0', '2026-10-01', last)]).map((s) => s.target)).toEqual([{ kg: 60, reps: 8, rir: 2 }, { kg: 10, reps: 13, rir: 0, rirMax: 3 }])
  })

  it('aims Isolamento at RIR 2–5 in a light block', () => {
    const last = session('s0', '2026-10-01', [{ exerciseId: REMO, sets: [done(12, 10, 0)], target: { kg: 10, reps: 12, rir: 0, rirMax: 3 } }])
    expect(startAt('2026-10-06', [planned(REMO, 'isolation', 3, ISOLATION)], [last], true)[0]).toEqual({
      exerciseId: REMO,
      target: { kg: 10, reps: 11, rir: 2, rirMax: 5, light: true },
      reason: 'Última: 10 kg × 12 · RIR 0, alvo 0–3. Semana leve: alvo RIR 2–5. Faz 11 com 10 kg.',
    })
  })
})

describe('the Suggested Target’s rep range', () => {
  const last = [session('s0', '2026-10-01', [{ exerciseId: SUPINO, sets: [done(8, 60, 2), done(8, 60, 2)] }])]

  it('uses the Planned Exercise’s own range', () => {
    expect(startFor('main', { min: 8, max: 12 }, last)).toEqual({ kg: 60, reps: 9 })
    expect(startFor('main', MAIN, last)).toEqual({ kg: 62.5, reps: 6 })
  })
})

describe('the Suggested Target’s history', () => {
  it('suggests nothing for an Exercise never done, and for an Exercise with no done sets', () => {
    expect(startFor('main', MAIN, [])).toBeUndefined()
    expect(startFor('main', MAIN, [session('s0', '2026-10-01', [{ exerciseId: SUPINO, sets: [] }])])).toBeUndefined()
  })

  it('reads the latest earlier session that has done sets, and ignores later dates', () => {
    expect(startFor('main', MAIN, HISTORY, '2026-10-06')).toEqual({ kg: 62.5, reps: 8 })
    expect(startFor('main', MAIN, HISTORY, '2026-10-02')).toEqual({ kg: 60, reps: 8 })
    expect(startFor('main', MAIN, HISTORY, '2026-09-30')).toBeUndefined()
  })

  it('counts a session on the same day as history, the one logged last winning', () => {
    const first = session('s1', '2026-10-06', [{ exerciseId: SUPINO, sets: [done(7, 70, 2)] }])
    const second = session('s2', '2026-10-06', [{ exerciseId: SUPINO, sets: [done(7, 80, 2)] }])
    expect(startFor('main', MAIN, [first])).toEqual({ kg: 70, reps: 8 })
    expect(startFor('main', MAIN, [first, second])).toEqual({ kg: 80, reps: 8 })
  })

  it('starts a day from its Planned Exercises, never-done ones left out', () => {
    expect(startAt('2026-10-06', [...PEITO.exercises], HISTORY)).toEqual([{ exerciseId: SUPINO, target: { kg: 62.5, reps: 8, rir: 2 }, reason: 'Última: 62,5 kg × 7/7 · RIR 2, alvo 2. Faz 8 com 62,5 kg.' }])
  })
})

describe('the Suggested Target never steps the load past 9999 kg', () => {
  it('keeps the load and caps the reps', () => {
    expect(next('main', MAIN, [done(9, 9999)])).toEqual({ kg: 9999, reps: 8 })
  })
})
