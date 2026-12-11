import { describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { date, ids } from '../../../domain/workoutFixtures.ts'
import { BENCH, EARLIER, LATER, openPage, P1, P2, serverWithData, serverWithSessions } from './fakeBrowser.ts'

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
    page.changeEquipment({ type: 'addCustom', id: ids.material('mat:barra'), name: 'barra' })
    page.changeSettings({ type: 'setRestLength', role: 'main', seconds: 615 })
    expect(page.current()).toBe(before)
    expect(logged).toEqual([
      ['Session change addSessionExercise refused', 'an Exercise name is not blank'],
      ['Material change addCustom refused', 'Material names are unique, ignoring case'],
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
    page.changeEquipment({ type: 'removeCustom', id: ids.material('mat:gone') })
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
