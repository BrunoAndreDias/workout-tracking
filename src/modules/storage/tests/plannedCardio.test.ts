import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { parseWorkoutPlans } from '../../../domain/workoutStorage.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { exportBackupFrom } from '../session.ts'
import type { WorkoutPlan } from '../../../domain/workouts.ts'
import { PEITO, PEITO_DAY, SUPINO_EXERCISE, parsed, restDay } from './backupFixtures.ts'
import { openOn } from './pages.ts'

const CARDIO = { minutes: 20, at: 1 }
const REST = [restDay('wd-1b'), restDay('wd-1c')] as const
const WITH_CARDIO: WorkoutPlan = { ...PEITO, blocks: [{ ...PEITO.blocks[0], days: [{ ...PEITO_DAY, cardio: CARDIO }, ...REST] }] }
const doc = (version: number, plan: object) => ({ version, plans: [plan], activePlanId: PEITO.id })
const dayWith = (cardio: unknown) => doc(6, { ...PEITO, blocks: [{ ...PEITO.blocks[0], days: [{ ...PEITO_DAY, cardio }, ...REST] }] })

describe('a Workout Day’s planned Cardio in the plans document', () => {
  it('is saved at version 6 and reads back', () => {
    const storage = memoryStorage()
    const page = openOn(storage)
    page.saveStore('workoutPlans', { plans: [WITH_CARDIO], activePlanId: PEITO.id })
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutPlans])).toMatchObject({ version: 6 })
    expect(page.loadAll().workoutPlans).toEqual({ plans: [WITH_CARDIO], activePlanId: PEITO.id })
  })

  it('a version 5 plan loads unchanged, with no Cardio', () => {
    const read = parseWorkoutPlans(doc(5, PEITO))
    expect(read).toEqual({ plans: [PEITO], activePlanId: PEITO.id })
    expect(read?.plans[0].blocks[0].days[0]).not.toHaveProperty('cardio')
  })

  it('ignores a cardio key in a version 5 document', () => {
    expect(parseWorkoutPlans(doc(5, WITH_CARDIO))?.plans[0].blocks[0].days[0]).not.toHaveProperty('cardio')
  })

  it('a version 5 build, which knows no Cardio, refuses the version 6 document, as this one refuses version 7', () => {
    expect(parseWorkoutPlans(doc(7, PEITO))).toBeNull()
  })

  it.each([
    ['0 minutes', { minutes: 0, at: 0 }],
    ['a fraction of a minute', { minutes: 2.5, at: 0 }],
    ['text minutes', { minutes: '20', at: 0 }],
    ['a place past the last row', { minutes: 20, at: 2 }],
    ['a negative place', { minutes: 20, at: -1 }],
    ['no place', { minutes: 20 }],
    ['null', null],
  ])('refuses the document for a Cardio with %s', (_, cardio) => {
    expect(parseWorkoutPlans(dayWith(cardio))).toBeNull()
  })

  it('a Backup carries it, and restoring it brings it back', () => {
    const storage = memoryStorage()
    openOn(storage).saveStore('workoutPlans', { plans: [WITH_CARDIO], activePlanId: PEITO.id })
    const { file } = exportBackupFrom(storage, new Date('2026-06-01T10:00:00Z'))
    const target = memoryStorage()
    expect(openOn(target).restore({ ...parsed(JSON.parse(JSON.stringify(file))), exercises: [SUPINO_EXERCISE] }, 'replace')).toEqual({ ok: true })
    expect(openOn(target).loadAll().workoutPlans.plans[0].blocks[0].days[0].cardio).toEqual(CARDIO)
  })
})
