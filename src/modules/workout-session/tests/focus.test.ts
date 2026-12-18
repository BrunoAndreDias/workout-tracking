import { describe, expect, it } from 'vitest'
import { done, pending, REMO, session, SQUAT, SUPINO } from '../../../domain/workoutFixtures.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import type { SessionExercise, WorkoutSession } from '../../../domain/workouts.ts'
import { nextSet, wentUp } from '../sessionFocus.ts'

const NAMES = new Map<ExerciseId, string>([
  [SUPINO, 'Supino'],
  [REMO, 'Remo'],
  [SQUAT, 'Agachamento'],
])
const nameOf = (id: ExerciseId) => NAMES.get(id) ?? '?'

const on = (date: string, exercises: readonly SessionExercise[], id = `s-${date}`): WorkoutSession => session(id, date, exercises)

describe('the next set of a session', () => {
  const mid = on('2026-10-06', [
    { exerciseId: SUPINO, sets: [done(8, 60), pending(8, 60), pending(8, 60)] },
    { exerciseId: REMO, sets: [pending(10, 40), pending(10, 40)] },
  ])

  it('is the first pending set in the session order when nothing was ticked', () => {
    expect(nextSet(mid, null, nameOf)).toEqual({ exerciseId: SUPINO, name: 'Supino', setNumber: 2, kg: 60, reps: 8, canTick: true })
  })

  it('stays in the Exercise last ticked while it has a pending set', () => {
    expect(nextSet(mid, REMO, nameOf)).toMatchObject({ exerciseId: REMO, setNumber: 1, kg: 40, reps: 10 })
  })

  it('goes back to the session order once the Exercise last ticked is complete', () => {
    const rowed = on('2026-10-06', [mid.exercises[0] ?? { exerciseId: SUPINO, sets: [] }, { exerciseId: REMO, sets: [done(10, 40), done(10, 40)] }])
    expect(nextSet(rowed, REMO, nameOf)).toMatchObject({ exerciseId: SUPINO, setNumber: 2 })
  })

  it('cannot be ticked while it has no reps, and says so through canTick', () => {
    const blank = on('2026-10-06', [{ exerciseId: SQUAT, sets: [pending(null, 100)] }])
    expect(nextSet(blank, null, nameOf)).toMatchObject({ setNumber: 1, kg: 100, reps: null, canTick: false })
  })

  it('has a bodyweight set with no kg', () => {
    const bodyweight = on('2026-10-06', [{ exerciseId: SQUAT, sets: [pending(6, null)] }])
    expect(nextSet(bodyweight, null, nameOf)).toMatchObject({ kg: null, reps: 6 })
  })

  it('is none once every set is done, and for a session with no sets', () => {
    expect(nextSet(on('2026-10-06', [{ exerciseId: SUPINO, sets: [done(8, 60)] }]), SUPINO, nameOf)).toBeNull()
    expect(nextSet(on('2026-10-06', []), null, nameOf)).toBeNull()
  })
})

describe('the Exercises that went up', () => {
  const earlier = on('2026-10-01', [{ exerciseId: SUPINO, sets: [done(8, 60), done(6, 60)] }])
  const now = (exercises: readonly SessionExercise[]) => on('2026-10-08', exercises)
  const up = (current: WorkoutSession, history: readonly WorkoutSession[] = [earlier]) => wentUp([...history, current], current, nameOf)

  it('counts more kg, with the difference in kg', () => {
    expect(up(now([{ exerciseId: SUPINO, sets: [done(5, 62.5)] }]))).toEqual([{ exerciseId: SUPINO, name: 'Supino', kg: 62.5, reps: 5, gain: { unit: 'kg', by: 2.5 } }])
  })

  it('counts more reps at the same kg, with the difference in reps', () => {
    expect(up(now([{ exerciseId: SUPINO, sets: [done(9, 60)] }]))).toMatchObject([{ kg: 60, reps: 9, gain: { unit: 'reps', by: 1 } }])
  })

  it('ignores less kg, and the same kg with the same or fewer reps', () => {
    expect(up(now([{ exerciseId: SUPINO, sets: [done(12, 57.5)] }]))).toEqual([])
    expect(up(now([{ exerciseId: SUPINO, sets: [done(8, 60)] }]))).toEqual([])
    expect(up(now([{ exerciseId: SUPINO, sets: [done(7, 60)] }]))).toEqual([])
  })

  it('compares the best done set, ignoring a pending one', () => {
    expect(up(now([{ exerciseId: SUPINO, sets: [done(8, 60), pending(8, 70)] }]))).toEqual([])
  })

  it('does not count an Exercise with no earlier session, or one with no done set now', () => {
    expect(up(now([{ exerciseId: REMO, sets: [done(10, 40)] }]))).toEqual([])
    expect(up(now([{ exerciseId: SUPINO, sets: [pending(8, 80)] }]))).toEqual([])
  })

  it('compares with the last earlier session that holds the Exercise, not an older one or a later one', () => {
    const lighter = on('2026-10-04', [{ exerciseId: SUPINO, sets: [done(8, 50)] }])
    const later = on('2026-10-12', [{ exerciseId: SUPINO, sets: [done(8, 90)] }])
    const current = now([{ exerciseId: SUPINO, sets: [done(8, 55)] }])
    expect(up(current, [earlier, lighter, later])).toMatchObject([{ gain: { unit: 'kg', by: 5 } }])
  })

  it('skips an earlier session where the Exercise has no done set', () => {
    const skipped = on('2026-10-05', [{ exerciseId: SUPINO, sets: [pending(8, 100)] }])
    expect(up(now([{ exerciseId: SUPINO, sets: [done(5, 62.5)] }]), [earlier, skipped])).toMatchObject([{ gain: { unit: 'kg', by: 2.5 } }])
  })

  it('compares a bodyweight Exercise by its reps', () => {
    const before = on('2026-10-01', [{ exerciseId: SQUAT, sets: [done(10, null), done(8, null)] }])
    expect(up(now([{ exerciseId: SQUAT, sets: [done(12, null)] }]), [before])).toEqual([{ exerciseId: SQUAT, name: 'Agachamento', kg: null, reps: 12, gain: { unit: 'reps', by: 2 } }])
    expect(up(now([{ exerciseId: SQUAT, sets: [done(10, null)] }]), [before])).toEqual([])
  })

  it('compares with an earlier session of the same date placed before it, and lists in session order', () => {
    const morning = on('2026-10-08', [{ exerciseId: REMO, sets: [done(10, 40)] }], 'morning')
    const evening = on('2026-10-08', [{ exerciseId: SUPINO, sets: [done(9, 60)] }, { exerciseId: REMO, sets: [done(10, 42.5)] }], 'evening')
    expect(wentUp([earlier, morning, evening], evening, nameOf).map((e) => e.name)).toEqual(['Supino', 'Remo'])
    expect(wentUp([earlier, morning, evening], morning, nameOf)).toEqual([])
  })
})
