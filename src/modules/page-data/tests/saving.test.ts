import { describe, expect, it, vi } from 'vitest'
import { STORE_ADDRESS } from '../../storage/addresses.ts'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { failingStorage, fullStorage, recordWrites } from '../../storage/testing.ts'
import { ids } from '../../../domain/workoutFixtures.ts'
import { open, openPage, P1, P2, PLANS_DOC, serverWithData } from './fakeBrowser.ts'

const storeWrites = (writes: readonly string[]) => writes.filter((key) => Object.values(STORE_ADDRESS).some((address) => address === key))

describe('saving after a change', () => {
  it('saves only the Store that changed', async () => {
    const storage = memoryStorage({})
    const page = await openPage(storage, serverWithData())
    const writes = recordWrites(storage)
    page.changeEquipment({ type: 'addGym', gymId: ids.gym('gym-rua'), name: 'Rua' })
    expect(storeWrites(writes)).toEqual([STORE_ADDRESS.equipment])
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    expect(storeWrites(writes)).toEqual([STORE_ADDRESS.equipment, STORE_ADDRESS.workoutPlans])
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutPlans]).activePlanId).toBe(P2)
  })

  it('saves the settings Store alone after a settings change, and writes nothing for a change to the length it has', async () => {
    const storage = memoryStorage({})
    const page = await openPage(storage, serverWithData())
    const writes = recordWrites(storage)
    page.changeSettings({ type: 'setRestLength', role: 'main', seconds: 240 })
    expect(storeWrites(writes)).toEqual([])
    page.changeSettings({ type: 'setRestLength', role: 'abs', seconds: 45 })
    expect(storeWrites(writes)).toEqual([STORE_ADDRESS.settings])
    expect(JSON.parse(storage.data[STORE_ADDRESS.settings]).rest).toEqual({ main: 240, secondary: 120, isolation: 90, abs: 45 })
    page.changeSettings({ type: 'resetRestLength', role: 'main' })
    expect(page.current().settings.rest.main).toBe(180)
    page.changeSettings({ type: 'setSound', sound: false })
    expect(JSON.parse(storage.data[STORE_ADDRESS.settings]).sound).toBe(false)
  })

  it('writes nothing when a change leaves every Store value as it was opened', async () => {
    const storage = memoryStorage({})
    const page = await openPage(storage, serverWithData())
    const writes = recordWrites(storage)
    page.changeWorkouts({ type: 'activatePlan', planId: P1 })
    page.changeWorkouts({ type: 'renamePlan', planId: P1, name: '   ' })
    expect(storeWrites(writes)).toEqual([])
  })

  it('writes the very text a Store was read from when a change returns it to how it opened, and the server keeps its revision', async () => {
    const storage = memoryStorage({})
    const server = serverWithData()
    const page = await openPage(storage, server)
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    page.changeWorkouts({ type: 'activatePlan', planId: P1 })
    expect(storage.data[STORE_ADDRESS.workoutPlans]).toBe(PLANS_DOC)
    page.changeEquipment({ type: 'addGym', gymId: ids.gym('gym-rua'), name: 'Rua' })
    const laterSaveLanded = () => expect(server.stores.get(STORE_ADDRESS.equipment)?.rev).toBe(2)
    await vi.waitFor(laterSaveLanded)
    expect(server.stores.get(STORE_ADDRESS.workoutPlans)).toEqual({ doc: PLANS_DOC, rev: 1 })
  })

  it('tells its listeners about each change', async () => {
    const page = await openPage(memoryStorage({}), serverWithData())
    let told = 0
    const stop = page.subscribe(() => told++)
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    stop()
    page.changeWorkouts({ type: 'activatePlan', planId: P1 })
    expect(told).toBe(1)
    expect(page.current().workouts.activePlanId).toBe(P1)
  })

  it('never saves a Store the browser refused to read', async () => {
    const storage = failingStorage({})
    storage.failRead(STORE_ADDRESS.equipment, 'always')
    const page = await openPage(storage, serverWithData())
    const writes = recordWrites(storage)
    page.changeEquipment({ type: 'addGym', gymId: ids.gym('gym-rua'), name: 'Rua' })
    expect(page.current().equipment.gyms.map((gym) => gym.name)).toEqual(['Rua'])
    expect(storeWrites(writes)).toEqual([])
    expect(page.storage.unreadStores()).toEqual([STORE_ADDRESS.equipment])
  })
})

describe('saving after the frame is painted', () => {
  async function openLater() {
    const storage = memoryStorage({})
    const scheduled: (() => void)[] = []
    const { opening, document, window } = open(storage, serverWithData(), (run) => scheduled.push(run))
    const page = await opening
    const writes = recordWrites(storage)
    return { storage, page, writes, scheduled, document, window }
  }

  it('tells its listeners at once and writes the Store only when the scheduled save runs', async () => {
    const { page, writes, scheduled } = await openLater()
    let told = 0
    page.subscribe(() => told++)
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    expect(told).toBe(1)
    expect(storeWrites(writes)).toEqual([])
    for (const run of scheduled) run()
    expect(storeWrites(writes)).toEqual([STORE_ADDRESS.workoutPlans])
  })

  it('writes several changes made before the save runs once', async () => {
    const { storage, page, writes, scheduled } = await openLater()
    page.changeEquipment({ type: 'addGym', gymId: ids.gym('gym-rua'), name: 'Rua' })
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    page.changeWorkouts({ type: 'renamePlan', planId: P2, name: 'Volume 2' })
    expect(scheduled).toHaveLength(1)
    for (const run of scheduled) run()
    expect(storeWrites(writes).toSorted()).toEqual([STORE_ADDRESS.equipment, STORE_ADDRESS.workoutPlans].toSorted())
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutPlans]).activePlanId).toBe(P2)
  })

  it('saves before the page is hidden or left', async () => {
    const { page, writes, document, window } = await openLater()
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(storeWrites(writes)).toEqual([STORE_ADDRESS.workoutPlans])
    page.changeWorkouts({ type: 'activatePlan', planId: P1 })
    window.dispatchEvent(new Event('pagehide'))
    expect(storeWrites(writes)).toEqual([STORE_ADDRESS.workoutPlans, STORE_ADDRESS.workoutPlans])
  })

  it('retries a Store whose save failed when the page is hidden or left, with no change in between', async () => {
    const storage = fullStorage({})
    const scheduled: (() => void)[] = []
    const { opening, document, window } = open(storage, serverWithData(), (run) => scheduled.push(run))
    const page = await opening
    storage.refuse = (key) => key === STORE_ADDRESS.workoutPlans
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    for (const run of scheduled.splice(0)) run()
    expect(page.storage.storageFull()).toBe(true)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(page.storage.storageFull()).toBe(true)

    storage.refuse = () => false
    window.dispatchEvent(new Event('pagehide'))
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutPlans]).activePlanId).toBe(P2)
    expect(page.storage.storageFull()).toBe(false)
    const writes = recordWrites(storage)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(storeWrites(writes)).toEqual([])
  })

  it('retries a Store whose save failed together with a later change to another Store', async () => {
    const storage = fullStorage({})
    const page = await openPage(storage, serverWithData())
    storage.refuse = (key) => key === STORE_ADDRESS.workoutPlans
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    expect(page.storage.storageFull()).toBe(true)

    storage.refuse = () => false
    const writes = recordWrites(storage)
    page.changeEquipment({ type: 'addGym', gymId: ids.gym('gym-rua'), name: 'Rua' })
    expect(storeWrites(writes).toSorted()).toEqual([STORE_ADDRESS.equipment, STORE_ADDRESS.workoutPlans].toSorted())
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutPlans]).activePlanId).toBe(P2)
    expect(page.storage.storageFull()).toBe(false)
  })

  it('opens as usual when the page is hidden or left while it is still opening', async () => {
    const storage = memoryStorage({})
    const { opening, document, window } = open(storage, serverWithData())
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('pagehide'))
    const page = await opening
    expect(page.current().workouts.activePlanId).toBe(P1)
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutPlans]).activePlanId).toBe(P2)
  })

  it('saves before reading the stores back, exporting or importing', async () => {
    const { storage, page, scheduled } = await openLater()
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    expect(page.stored().workoutPlans.activePlanId).toBe(P2)
    page.changeWorkouts({ type: 'activatePlan', planId: P1 })
    page.exportBackup(new Date())
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutPlans]).activePlanId).toBe(P1)
    const backup = page.stored()
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    page.importBackup(backup, 'replace')
    for (const run of scheduled) run()
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutPlans]).activePlanId).toBe(P1)
  })
})
