import { describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { date, ids } from '../../../domain/workoutFixtures.ts'
import { EQUIPMENT_RULES } from '../../equipment/equipmentChange.ts'
import { CASA, materialId } from '../../equipment/testing.ts'
import { STORE_ADDRESS } from '../../storage/addresses.ts'
import { BENCH, EARLIER, GINASIO, LATER, openPage, P1, P2, serverWithData, serverWithSessions } from './fakeBrowser.ts'

describe('a refused plan change', () => {
  it('keeps the state as it was and logs one error naming the change and the rule', async () => {
    const page = await openPage(memoryStorage({}), serverWithData())
    const before = page.current()
    const logged: unknown[][] = []
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => void logged.push(args))
    page.changeWorkouts({ type: 'activatePlan', planId: ids.plan('p9') })
    expect(page.current()).toBe(before)
    expect(logged).toEqual([['Plan change activatePlan refused', 'the active plan exists, or is none when there are no plans']])
  })

  it('logs nothing for an accepted plan change', async () => {
    const page = await openPage(memoryStorage({}), serverWithData())
    const error = vi.spyOn(console, 'error')
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    page.changeWorkouts({ type: 'activatePlan', planId: P1 })
    expect(page.current().workouts.activePlanId).toBe(P1)
    expect(error).not.toHaveBeenCalled()
  })
})

describe('a refused session, Material or settings change', () => {
  it('keeps the state as it was and logs one error naming the change and the rule', async () => {
    const page = await openPage(memoryStorage({}), serverWithSessions())
    const before = page.current()
    const logged: unknown[][] = []
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => void logged.push(args))
    page.changeWorkouts({ type: 'addSessionExercise', sessionId: EARLIER, name: '  ', newExerciseId: ids.exercise('e-new') })
    page.changeEquipment({ type: 'renameGym', gymId: CASA, name: '  ' })
    page.changeSettings({ type: 'setRestLength', role: 'main', seconds: 615 })
    expect(page.current()).toBe(before)
    expect(logged).toEqual([
      ['Session change addSessionExercise refused', 'an Exercise name is not blank'],
      ['Material change renameGym refused', 'names are not blank'],
      ['Settings change setRestLength refused', 'a rest is a multiple of 15 s from 15 s to 10 min'],
    ])
  })

  it('logs a change to a session, a set, a Local or Material no one has, and a session started under a taken id', async () => {
    const page = await openPage(memoryStorage({}), serverWithSessions())
    const before = page.current()
    const logged: unknown[][] = []
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => void logged.push(args))
    const gone = ids.session('gone')
    page.changeWorkouts({ type: 'setSessionFeel', sessionId: gone, feel: 3 })
    page.changeWorkouts({ type: 'deleteSession', sessionId: gone })
    page.changeWorkouts({ type: 'startSession', sessionId: EARLIER, date: date('2026-10-07'), dayId: null })
    page.changeWorkouts({ type: 'removeSet', sessionId: LATER, exerciseId: BENCH, index: 5 })
    page.changeEquipment({ type: 'clearHas', gymId: ids.gym('gym-gone') })
    page.changeEquipment({ type: 'removeCustom', id: materialId('mat:gone') })
    expect(page.current()).toBe(before)
    expect(logged).toEqual([
      ['Session change setSessionFeel refused', 'the session exists'],
      ['Session change deleteSession refused', 'the session exists'],
      ['Session change startSession refused', 'a new session id is not taken'],
      ['Session change removeSet refused', 'the set is in its Exercise'],
      ['Material change clearHas refused', 'the Local exists'],
      ['Material change removeCustom refused', 'the Material is one of the user’s own'],
    ])
  })
})

describe('a Material change', () => {
  it('returns accepted with the state the page now shows', async () => {
    const page = await openPage(memoryStorage({}), serverWithData())
    const changed = page.changeEquipment({ type: 'setActiveGym', gymId: GINASIO })
    expect(changed).toEqual({ kind: 'accepted', state: page.current().equipment })
    expect(page.current().equipment.activeGymId).toBe(GINASIO)
  })

  it('returns unchanged for a change that leaves the Material as it was', async () => {
    const page = await openPage(memoryStorage({}), serverWithData())
    const before = page.current()
    expect(page.changeEquipment({ type: 'setActiveGym', gymId: CASA })).toEqual({ kind: 'unchanged' })
    expect(page.current()).toBe(before)
  })

  it('returns a taken Material name as refused with its rule, logs nothing, and leaves the state and the Store as they were', async () => {
    const storage = memoryStorage({})
    const page = await openPage(storage, serverWithData())
    const before = page.current()
    const stored = storage.getItem(STORE_ADDRESS.equipment)
    const error = vi.spyOn(console, 'error')
    const changed = page.changeEquipment({ type: 'addCustom', id: materialId('mat:barra'), name: 'BARRA' })
    expect(changed).toEqual({ kind: 'refused', reason: { change: 'addCustom', rule: EQUIPMENT_RULES.uniqueMaterial } })
    expect(page.current()).toBe(before)
    expect(storage.getItem(STORE_ADDRESS.equipment)).toBe(stored)
    expect(error).not.toHaveBeenCalled()
  })

  it('returns any other refusal with its rule after logging it once, and leaves the state and the Store as they were', async () => {
    const storage = memoryStorage({})
    const page = await openPage(storage, serverWithData())
    const before = page.current()
    const stored = storage.getItem(STORE_ADDRESS.equipment)
    const logged: unknown[][] = []
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => void logged.push(args))
    const changed = page.changeEquipment({ type: 'removeGym', gymId: ids.gym('gym-gone') })
    expect(changed).toEqual({ kind: 'refused', reason: { change: 'removeGym', rule: EQUIPMENT_RULES.knownGym } })
    expect(page.current()).toBe(before)
    expect(storage.getItem(STORE_ADDRESS.equipment)).toBe(stored)
    expect(logged).toEqual([['Material change removeGym refused', 'the Local exists']])
  })
})
