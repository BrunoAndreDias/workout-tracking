import { describe, expect, it, vi } from 'vitest'
import { STORE_ADDRESS } from '../../storage/addresses.ts'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { ids } from '../../../domain/workoutFixtures.ts'
import { open, serverWithData } from './fakeBrowser.ts'

describe('browser events', () => {
  it.each([
    ['online', 'window'],
    ['visibilitychange', 'document'],
  ] as const)('sends pending changes when the %s event fires', async (event, target) => {
    const server = serverWithData()
    const opened = open(memoryStorage({}), server)
    const page = await opened.opening
    server.down = true
    page.changeEquipment({ type: 'addGym', gymId: ids.gym('gym-rua'), name: 'Rua' })
    await vi.waitFor(() => expect(page.access.kind === 'synced' && page.access.sync.status()).toBe('offline'))
    server.down = false
    expect(server.saves).toEqual([])
    opened[target].dispatchEvent(new Event(event))
    await vi.waitFor(() => expect(server.saves).toEqual([STORE_ADDRESS.equipment]))
    expect(server.stores.get(STORE_ADDRESS.equipment)?.doc).toContain('Rua')
  })
})
