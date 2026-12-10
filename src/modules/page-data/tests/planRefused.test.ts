import { describe, expect, it, vi } from 'vitest'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { ids } from '../../../domain/workoutFixtures.ts'
import { openPage, P1, P2, serverWithData } from './fakeBrowser.ts'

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
