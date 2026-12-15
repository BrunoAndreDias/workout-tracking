import { describe, expect, it } from 'vitest'
import { aimedAt } from '../../../domain/workouts.ts'
import type { DoneSet, RepRange, RirTarget, SessionExercise, SetTarget } from '../../../domain/workouts.ts'
import { SUPINO, planned, session } from '../../../domain/workoutFixtures.ts'
import { aimedRir, rirInTarget } from '../rirInTarget.ts'
import { startAt } from './fixtures.ts'

const MAIN = { min: 6, max: 8 }
const ISOLATION = { min: 10, max: 15 }
const TWO: RirTarget = { min: 2, max: 2, light: false }
const ONE_TO_THREE: RirTarget = { min: 1, max: 3, light: false }
const ZERO_TO_THREE: RirTarget = { min: 0, max: 3, light: false }
const done = (reps: number, kg: number | null, rir: number | null): DoneSet => ({ done: true, kg, reps, rir })
const sets = (kg: number | null, reps: number[], rir: number | null): DoneSet[] => reps.map((r) => done(r, kg, rir))

const targetOf = (t: RirTarget): SetTarget => ({ kg: 0, reps: 0, rir: t.min, ...(t.max > t.min && { rirMax: t.max }), ...(t.light && { light: true as const }) })

function reasonOf(last: SessionExercise['sets'], previous: RirTarget | null, range: RepRange, next: RirTarget) {
  const before = session('s0', '2026-10-01', [{ exerciseId: SUPINO, sets: last, ...(previous && { target: targetOf(previous) }) }])
  const role = next.max > next.min ? 'isolation' : 'main'
  return startAt('2026-10-06', [planned(SUPINO, role, 3, range)], [before], next.light)[0]?.reason ?? null
}

const note = (last: DoneSet[], previous: RirTarget, range: RepRange, next = previous) => reasonOf(last, previous, range, next)

describe('the Suggested Target’s reason line', () => {
  it('names the hardest logged RIR and the target, and the cause when it decided', () => {
    expect(note(sets(60, [8], 1), TWO, MAIN)).toBe('Última: 60 kg × 8 · RIR 1, alvo 2. Mais duro do que o alvo: mantém 60 kg × 8.')
    expect(note(sets(60, [8], 0), TWO, { min: 6, max: 10 })).toBe('Última: 60 kg × 8 · RIR 0, alvo 2. Chegou à falha: faz 7 com 60 kg.')
    expect(note(sets(10, [11], 5), ZERO_TO_THREE, ISOLATION)).toBe('Última: 10 kg × 11 · RIR 5, alvo 0–3. Sobraram repetições: faz 13 com 10 kg.')
    expect(note(sets(10, [12], 0), ZERO_TO_THREE, ISOLATION)).toBe('Última: 10 kg × 12 · RIR 0, alvo 0–3. Faz 13 com 10 kg.')
    expect(note(sets(60, [8, 8], 2), TWO, { min: 8, max: 10 })).toBe('Última: 60 kg × 8/8 · RIR 2, alvo 2. Faz 9 com 60 kg.')
    expect(note(sets(60, [8, 8, 8], 2), TWO, MAIN)).toBe('Última: 60 kg × 8/8/8 · RIR 2, alvo 2. Sobram repetições acima de 6–8, por isso sobe para 62,5 kg e faz 6.')
  })

  it('names the RIR of the set that decided, not the lowest RIR logged', () => {
    expect(note([done(6, 60, 2), done(8, 60, 1)], TWO, MAIN)).toBe('Última: 60 kg × 6/8 · RIR 2, alvo 2. Faz 7 com 60 kg.')
  })

  it('names only the target when the deciding set has no RIR logged, and names a bodyweight load', () => {
    expect(note(sets(62.5, [7], null), TWO, MAIN)).toBe('Última: 62,5 kg × 7 · alvo 2. Faz 8 com 62,5 kg.')
    expect(note(sets(null, [7], 1), TWO, MAIN)).toBe('Última: peso corporal × 7 · RIR 1, alvo 2. Mais duro do que o alvo: mantém peso corporal × 7.')
  })

  it('says when a bodyweight Exercise takes its first added load', () => {
    expect(note(sets(null, [8, 8, 8], 2), TWO, MAIN)).toBe('Última: peso corporal × 8/8/8 · RIR 2, alvo 2. Sobram repetições acima de 6–8, por isso junta 1 kg ao peso corporal e faz 6.')
  })

  it('says when one session below the range keeps the load, and when a second one brings it down', () => {
    expect(note(sets(80, [6, 5], 0), TWO, MAIN)).toBe('Última: 80 kg × 6/5 · RIR 0, alvo 2. Chegou à falha: faz 6 com 80 kg. Se o próximo treino também ficar abaixo de 6–8, desce para 77,5 kg.')
    const below = (id: string, on: string) => session(id, on, [{ exerciseId: SUPINO, sets: sets(80, [6, 5], 0), target: targetOf(TWO) }])
    expect(startAt('2026-10-06', [planned(SUPINO, 'main', 3, MAIN)], [below('s0', '2026-09-28'), below('s1', '2026-10-01')])[0]?.reason).toBe(
      'Última: 80 kg × 6/5 · RIR 0, alvo 2. Com este esforço ficarias abaixo de 6–8 pela segunda vez, por isso desce para 77,5 kg e faz 6.',
    )
  })

  it('names a light week’s target on the way in and the normal target on the way back', () => {
    const LIGHT_MAIN: RirTarget = { min: 4, max: 4, light: true }
    expect(note(sets(60, [7], 2), TWO, MAIN, LIGHT_MAIN)).toBe('Última: 60 kg × 7 · RIR 2, alvo 2. Semana leve: alvo RIR 4. Faz 6 com 60 kg.')
    expect(note(sets(12, [11], 4), { min: 2, max: 5, light: true }, ISOLATION, ZERO_TO_THREE)).toBe('Última: 12 kg × 11 · RIR 4, alvo 2–5. Volta ao alvo RIR 0–3. Faz 13 com 12 kg.')
  })

  it('calls any other change of target a new target, such as a session from before RIR Targets that aimed at its single old RIR', () => {
    expect(note(sets(60, [7], 0), { min: 0, max: 0, light: false }, MAIN, TWO)).toBe('Última: 60 kg × 7 · RIR 0, alvo 0. Novo alvo: RIR 2. Faz 6 com 60 kg.')
    expect(note(sets(60, [7], 3), { min: 3, max: 3, light: false }, MAIN, TWO)).toBe('Última: 60 kg × 7 · RIR 3, alvo 3. Novo alvo: RIR 2. Sobram repetições acima de 6–8, por isso sobe para 62,5 kg e faz 6.')
    expect(note(sets(60, [7], 2), ONE_TO_THREE, MAIN, TWO)).toBe('Última: 60 kg × 7 · RIR 2, alvo 1–3. Novo alvo: RIR 2. Mantém 60 kg × 7.')
    expect(note(sets(10, [12], 1), ONE_TO_THREE, ISOLATION, ZERO_TO_THREE)).toBe('Última: 10 kg × 12 · RIR 1, alvo 1–3. Novo alvo: RIR 0–3. Faz 14 com 10 kg.')
  })

  it('reads a session that kept no target as the Role’s normal target, so a light block calls it a new target', () => {
    expect(reasonOf(sets(60, [7], 4), null, MAIN, { min: 4, max: 4, light: true })).toBe('Última: 60 kg × 7 · RIR 4, alvo 2. Semana leve: alvo RIR 4. Sobraram repetições: mantém 60 kg × 7.')
  })

  it('reads an Exercise RIR as the RIR of every done set with none of its own, and a set’s own RIR wins', () => {
    const logged = (sets: DoneSet[], rir: number) => {
      const before = session('s0', '2026-10-01', [{ exerciseId: SUPINO, sets, target: targetOf(TWO), rir }])
      return startAt('2026-10-06', [planned(SUPINO, 'main', 3, MAIN)], [before])[0]?.reason ?? null
    }
    expect(logged(sets(60, [7, 7], null), 0)).toBe('Última: 60 kg × 7/7 · RIR 0, alvo 2. Chegou à falha: faz 6 com 60 kg.')
    expect(logged([done(7, 60, null), done(7, 60, 2)], 1)).toBe('Última: 60 kg × 7/7 · RIR 1, alvo 2. Mais duro do que o alvo: mantém 60 kg × 7.')
    expect(logged(sets(60, [7, 7], 2), 0)).toBe('Última: 60 kg × 7/7 · RIR 2, alvo 2. Faz 8 com 60 kg.')
  })

  it('re-estimates the reps at a new load from the Exercise RIR', () => {
    const before = session('s0', '2026-10-01', [{ exerciseId: SUPINO, sets: sets(60, [8, 8, 8], null), target: targetOf(TWO), rir: 4 }])
    expect(startAt('2026-10-06', [planned(SUPINO, 'main', 3, MAIN)], [before])[0]?.reason).toBe('Última: 60 kg × 8/8/8 · RIR 4, alvo 2. Sobram repetições acima de 6–8, por isso sobe para 62,5 kg e faz 8.')
  })

  it('names kg with up to two decimals, trimmed', () => {
    expect(note(sets(61.25, [7], null), TWO, MAIN)).toBe('Última: 61,25 kg × 7 · alvo 2. Faz 8 com 61,25 kg.')
    expect(note(sets(61.25, [8, 8, 8], 2), TWO, MAIN)).toBe('Última: 61,25 kg × 8/8/8 · RIR 2, alvo 2. Sobram repetições acima de 6–8, por isso sobe para 63,75 kg e faz 6.')
    expect(note(sets(61.257, [7], null), TWO, MAIN)).toBe('Última: 61,26 kg × 7 · alvo 2. Faz 8 com 61,26 kg.')
  })

  it('gives no reason without done sets', () => {
    expect(note([], TWO, MAIN)).toBeNull()
  })
})

describe('the RIR inside the aimed target', () => {
  it('is inside a single RIR Target only at that RIR, and across a range between its ends', () => {
    expect([0, 1, 2, 3].map((r) => rirInTarget(r, aimedAt({ kg: 60, reps: 8, rir: 2 })))).toEqual([false, false, true, false])
    expect([0, 1, 2, 3, 4].map((r) => rirInTarget(r, aimedAt({ kg: 10, reps: 12, rir: 1, rirMax: 3 })))).toEqual([false, true, true, true, false])
    expect([0, 1, 2, 3, 4].map((r) => rirInTarget(r, aimedAt({ kg: 10, reps: 12, rir: 0, rirMax: 3 })))).toEqual([true, true, true, true, false])
  })

  it('is the kept target, or the Role’s target for the block when the session kept none', () => {
    expect(aimedRir({ kg: 10, reps: 12, rir: 2, rirMax: 5, light: true }, 'isolation', false)).toEqual({ min: 2, max: 5, light: true })
    expect(aimedRir(undefined, 'isolation', false)).toEqual({ min: 0, max: 3, light: false })
    expect(aimedRir(undefined, 'isolation', true)).toEqual({ min: 2, max: 5, light: true })
    expect(aimedRir(undefined, null, true)).toBeNull()
  })
})
