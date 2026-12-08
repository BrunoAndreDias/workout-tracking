import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../../storage/addresses.ts'
import { failingStorage, memoryStorage } from '../../storage/memoryStorage.ts'
import { ids } from '../../../domain/workoutFixtures.ts'
import { openPage, P1, P2, PLANS_DOC, serverWithData } from './fakeBrowser.ts'

function recordWrites(storage: Pick<Storage, 'setItem'>): string[] {
  const writes: string[] = []
  const write = storage.setItem.bind(storage)
  storage.setItem = (key: string, text: string) => {
    writes.push(key)
    write(key, text)
  }
  return writes
}

const storeWrites = (writes: readonly string[]) => writes.filter((key) => Object.values(STORE_ADDRESS).some((address) => address === key))

describe('saving after a change', () => {
  it('saves only the Store that changed', async () => {
    const storage = memoryStorage()
    const page = await openPage(storage, serverWithData())
    const writes = recordWrites(storage)
    page.changeEquipment({ type: 'addGym', gymId: ids.gym('gym-rua'), name: 'Rua' })
    expect(storeWrites(writes)).toEqual([STORE_ADDRESS.equipment])
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    expect(storeWrites(writes)).toEqual([STORE_ADDRESS.equipment, STORE_ADDRESS.workoutPlans])
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutPlans]).activePlanId).toBe(P2)
  })

  it('writes nothing when a change leaves every Store value as it was opened', async () => {
    const storage = memoryStorage()
    const page = await openPage(storage, serverWithData())
    const writes = recordWrites(storage)
    page.changeWorkouts({ type: 'activatePlan', planId: P1 })
    page.changeWorkouts({ type: 'renamePlan', planId: P1, name: '   ' })
    expect(storeWrites(writes)).toEqual([])
  })

  it('writes the very text a Store was read from when a change returns it to how it opened, and sends nothing for it', async () => {
    const storage = memoryStorage()
    const server = serverWithData()
    const page = await openPage(storage, server)
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    page.changeWorkouts({ type: 'activatePlan', planId: P1 })
    expect(storage.data[STORE_ADDRESS.workoutPlans]).toBe(PLANS_DOC)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(server.stores.get(STORE_ADDRESS.workoutPlans)).toEqual({ doc: PLANS_DOC, rev: 1 })
  })

  it('tells its listeners about each change', async () => {
    const page = await openPage(memoryStorage(), serverWithData())
    let told = 0
    const stop = page.subscribe(() => told++)
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    stop()
    page.changeWorkouts({ type: 'activatePlan', planId: P1 })
    expect(told).toBe(1)
    expect(page.current().workouts.activePlanId).toBe(P1)
  })

  it('never saves a Store the browser refused to read', async () => {
    const storage = failingStorage()
    storage.failRead(STORE_ADDRESS.equipment, 'always')
    const page = await openPage(storage, serverWithData())
    const writes = recordWrites(storage)
    page.changeEquipment({ type: 'addGym', gymId: ids.gym('gym-rua'), name: 'Rua' })
    expect(page.current().equipment.gyms.map((gym) => gym.name)).toEqual(['Rua'])
    expect(storeWrites(writes)).toEqual([])
    expect(page.storage.unreadStores()).toEqual([STORE_ADDRESS.equipment])
  })
})
