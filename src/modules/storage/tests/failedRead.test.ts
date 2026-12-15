import { describe, expect, it, vi } from 'vitest'
import { STORE_ADDRESS, STORE_ADDRESSES } from '../addresses.ts'
import { failingStorage, saveStore } from '../testing.ts'
import { session, ids } from '../../../domain/workoutFixtures.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../workout-session/sessionsDocument.ts'
import { openOn } from './pages.ts'

const ADDRESS = STORE_ADDRESS.exercises
const SESSIONS = STORE_ADDRESS.workoutSessions
const SAVED = `{"version":${EXERCISES_SCHEMA_VERSION},"exercises":[{"id":"x1","name":"Supino"}]}`
const bench = [{ id: ids.exercise('x1'), name: 'Supino' }]
const row = [{ id: ids.exercise('x2'), name: 'Remada' }]

describe('a store whose read throws', () => {
  it('loads as empty and keeps its text through every save of that page, even after a read that works; the next start loads it', () => {
    const storage = failingStorage({ [ADDRESS]: SAVED })
    const page = openOn(storage)
    storage.failRead(ADDRESS, 'always')
    expect(page.loadAll().exercises).toEqual([])
    storage.readWorks(ADDRESS)
    expect(page.loadAll().exercises).toEqual(bench)
    expect(page.unreadStores()).toEqual([ADDRESS])
    expect(saveStore(page, 'exercises', [])).toBe(false)
    expect(saveStore(page, 'exercises', row)).toBe(false)
    expect(storage.data[ADDRESS]).toBe(SAVED)
    expect(page.storageFull()).toBe(false)

    const next = openOn(storage)
    expect(next.loadAll().exercises).toEqual(bench)
    expect(next.unreadStores()).toEqual([])
    expect(saveStore(next, 'exercises', [...bench, ...row])).toBe(true)
    expect(JSON.parse(storage.data[ADDRESS]).exercises).toHaveLength(2)
  })

  it('keeps an older version in place when its copy found no room and a later read in that page throws', () => {
    const original = JSON.stringify({ version: 1, sessions: [{ id: 's1', date: '2026-10-05', workoutDayId: null, exercises: [], notes: 'Bom treino' }] })
    const storage = failingStorage({ [SESSIONS]: original })
    storage.refuse = (k) => k.startsWith(`${SESSIONS}:`)
    const page = openOn(storage)
    const loaded = page.loadAll().workoutSessions
    storage.failRead(SESSIONS, 'always')
    page.loadAll()
    storage.readWorks(SESSIONS)
    expect(saveStore(page, 'workoutSessions', loaded)).toBe(false)
    expect(storage.data).toEqual({ [SESSIONS]: original })
  })

  it('leaves the other stores to load and save as usual', () => {
    const storage = failingStorage({ [ADDRESS]: SAVED })
    const page = openOn(storage)
    storage.failRead(ADDRESS, 'always')
    page.loadAll()
    expect(page.loadAll().workoutSessions).toEqual([])
    const logged = session('s1', '2026-10-05', [])
    expect(saveStore(page, 'workoutSessions', [logged])).toBe(true)
    expect(storage.data[SESSIONS]).toBe(JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [logged] }))
  })

  it('is reported for every store when the browser refuses every read, logging each once', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const storage = failingStorage({})
    const errors = STORE_ADDRESSES.map((address) => storage.failRead(address, 'always'))
    const page = openOn(storage)
    page.loadAll()
    page.loadAll()
    expect(page.unreadStores()).toEqual(STORE_ADDRESSES)
    expect(logged.mock.calls).toEqual(STORE_ADDRESSES.map((address, i) => [`Reading ${address} failed`, errors[i]]))
    logged.mockRestore()
  })

  it('names a store unread when the read before a save is refused, never as no space, logging once', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const storage = failingStorage({ [ADDRESS]: SAVED })
    const page = openOn(storage)
    page.loadAll()
    const error = storage.failRead(ADDRESS, 'always')
    expect(saveStore(page, 'exercises', row)).toBe(false)
    expect(saveStore(page, 'exercises', bench)).toBe(false)
    expect(page.unreadStores()).toEqual([ADDRESS])
    expect(page.storageFull()).toBe(false)
    expect(storage.data[ADDRESS]).toBe(SAVED)
    expect(logged.mock.calls).toEqual([[`Reading ${ADDRESS} failed`, error]])
    logged.mockRestore()
  })

  it('does not log again when the store was already named unread as the page opened', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const storage = failingStorage({ [ADDRESS]: SAVED })
    storage.failRead(ADDRESS, 'always')
    const page = openOn(storage)
    page.loadAll()
    saveStore(page, 'exercises', row)
    expect(logged).toHaveBeenCalledTimes(1)
    logged.mockRestore()
  })

  it('stops a Backup from being applied in that page, changing nothing', () => {
    const storage = failingStorage({ [ADDRESS]: SAVED })
    const page = openOn(storage)
    storage.failRead(ADDRESS, 'always')
    const current = page.loadAll()
    storage.readWorks(ADDRESS)
    const result = page.restore({ ...current, exercises: row }, 'merge')
    expect(result).toEqual({ ok: false, error: 'Não foi possível ler os dados deste navegador. Recarrega a página antes de importar. Não foi alterado nada.' })
    expect(storage.data).toEqual({ [ADDRESS]: SAVED })
  })

  it('stops a Backup when the read just before its writes throws, changing nothing and naming the store', () => {
    const storage = failingStorage({ [ADDRESS]: SAVED })
    const page = openOn(storage)
    const current = page.loadAll()
    storage.failRead(ADDRESS, 'always')
    const result = page.restore({ ...current, exercises: row }, 'replace')
    expect(result).toEqual({ ok: false, error: 'Não foi possível ler os dados deste navegador. Recarrega a página antes de importar. Não foi alterado nada.' })
    expect(storage.data).toEqual({ [ADDRESS]: SAVED })
    expect(page.unreadStores()).toEqual([ADDRESS])
  })
})
