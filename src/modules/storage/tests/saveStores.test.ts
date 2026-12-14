import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { fullStorage } from '../testing.ts'
import type { AppData, StoreName } from '../session.ts'
import { openOn } from './pages.ts'
import { casaWith, MY_SETTINGS, PEITO, SUPINO_EXERCISE, workout } from './backupFixtures.ts'
import { SUPINO } from '../../../domain/workoutFixtures.ts'

const DATA: AppData = {
  exercises: [SUPINO_EXERCISE],
  workoutPlans: { plans: [PEITO], activePlanId: PEITO.id },
  workoutSessions: [workout('ws-1', SUPINO)],
  equipment: casaWith(),
  settings: MY_SETTINGS,
}
const IN_ORDER: readonly StoreName[] = ['exercises', 'workoutPlans', 'workoutSessions', 'equipment', 'settings']
const ALL = IN_ORDER.toReversed()

function savedRefusing(refused: StoreName) {
  const storage = fullStorage({})
  storage.refuse = (key) => key === STORE_ADDRESS[refused]
  const unsaved = openOn(storage).saveStores(DATA, ALL)
  const written = IN_ORDER.filter((name) => storage.data[STORE_ADDRESS[name]] !== undefined)
  return { unsaved, written }
}

describe('saving several Stores at once', () => {
  it('writes every Store it is given and leaves none unsaved', () => {
    const storage = fullStorage({})
    expect(openOn(storage).saveStores(DATA, ALL)).toEqual([])
    expect(Object.keys(storage.data).toSorted()).toEqual(Object.values(STORE_ADDRESS).toSorted())
  })

  it('holds back the plans and the sessions after a refused Exercises write, and still saves Material and Settings', () => {
    expect(savedRefusing('exercises')).toEqual({ unsaved: ['exercises', 'workoutPlans', 'workoutSessions'], written: ['equipment', 'settings'] })
  })

  it.each<[StoreName, StoreName[]]>([
    ['workoutPlans', ['exercises', 'workoutSessions', 'equipment', 'settings']],
    ['workoutSessions', ['exercises', 'workoutPlans', 'equipment', 'settings']],
    ['equipment', ['exercises', 'workoutPlans', 'workoutSessions', 'settings']],
  ])('holds back nothing else after a refused %s write', (refused, written) => {
    expect(savedRefusing(refused)).toEqual({ unsaved: [refused], written })
  })

  it('saves the plans when the Exercises are not among the Stores to save', () => {
    const storage = fullStorage({})
    storage.refuse = (key) => key === STORE_ADDRESS.exercises
    expect(openOn(storage).saveStores(DATA, ['workoutPlans'])).toEqual([])
    expect(storage.data[STORE_ADDRESS.workoutPlans]).toBeDefined()
  })
})
