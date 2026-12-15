import { describe, expect, it } from 'vitest'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../addresses.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { fullStorage, saveStore } from '../testing.ts'
import { browserStorageOf, preserveCopy, refusedByStorage, saveItem } from '../storageText.ts'
import type { BrowserStorage } from '../storageText.ts'
import { createStorageWarning } from '../warning.ts'
import { exportBackupFrom } from '../session.ts'
import { openOn } from './pages.ts'
import { EMPTY } from './backupFixtures.ts'

const SESSIONS = STORE_ADDRESS.workoutSessions
const SESSIONS_V1 = JSON.stringify({ version: 1, sessions: [] })

const bug = () => {
  throw new TypeError('bug')
}

describe('a throw that is not the browser refusing', () => {
  it('is let through by refusedByStorage, which takes a DOMException as the refusal', () => {
    expect(() => refusedByStorage(new TypeError('bug'))).toThrow('bug')
    expect(() => refusedByStorage(new DOMException('full', 'QuotaExceededError'))).not.toThrow()
  })

  it('reaches the caller of a load instead of loading the store as unread', () => {
    const storage = memoryStorage({})
    storage.getItem = bug
    const page = openOn(storage)
    expect(() => page.loadAll()).toThrow('bug')
    expect(page.unreadStores()).toEqual([])
  })

  it('reaches the caller of an export instead of leaving the store out', () => {
    const storage = memoryStorage({})
    storage.getItem = bug
    expect(() => exportBackupFrom(storage, new Date())).toThrow('bug')
  })

  it('reaches the caller of a save instead of reporting a full storage', () => {
    const warning = createStorageWarning()
    const storage = memoryStorage({})
    storage.setItem = bug
    expect(() => saveItem(warning, storage, DEVICE_ADDRESS.theme, 'dark', DEVICE_ADDRESS.theme)).toThrow('bug')
    expect(warning.storageFull()).toBe(false)
  })

  it('reaches the caller of a store save when reading the store throws it', () => {
    const storage = memoryStorage({})
    const page = openOn(storage)
    const data = page.loadAll()
    storage.getItem = bug
    expect(() => saveStore(page, 'exercises', data.exercises)).toThrow('bug')
    expect(page.storageFull()).toBe(false)
  })

  it('reaches the caller of a store save when keeping the copy it still owes throws it', () => {
    const storage = fullStorage({ [SESSIONS]: SESSIONS_V1 })
    storage.refuse = (key) => key.startsWith(`${SESSIONS}:`)
    const page = openOn(storage)
    const loaded = page.loadAll().workoutSessions
    storage.refuse = () => false
    storage.key = bug
    expect(() => saveStore(page, 'workoutSessions', loaded)).toThrow('bug')
    expect(page.storageFull()).toBe(false)
  })

  it('reaches the caller of a copy when pruning the older copies throws it, and a refused prune keeps the copy', () => {
    const older = { [`${SESSIONS}:unsynced:2026-01-01T00:00:00.000Z`]: 'a', [`${SESSIONS}:unsynced:2026-01-02T00:00:00.000Z`]: 'b' }
    const buggy = memoryStorage(older)
    buggy.removeItem = bug
    expect(() => preserveCopy(buggy, SESSIONS, 'c', 'unsynced')).toThrow('bug')
    const refusing = memoryStorage(older)
    refusing.removeItem = () => {
      throw new DOMException('denied', 'SecurityError')
    }
    expect(preserveCopy(refusing, SESSIONS, 'c', 'unsynced')).toBe(true)
    expect(Object.values(refusing.data)).toContain('c')
  })

  it('reaches the caller of a restore instead of naming a store as unread', () => {
    const storage = memoryStorage({})
    const page = openOn(storage)
    page.loadAll()
    storage.getItem = bug
    expect(() => page.restore(EMPTY, 'replace')).toThrow('bug')
    expect(page.unreadStores()).toEqual([])
  })
})

describe('the browser storage', () => {
  const host = (read: () => BrowserStorage | undefined) => ({
    get localStorage() {
      return read()
    },
  })

  it('is the host storage, or none when the browser refuses it or has none', () => {
    const storage = memoryStorage({})
    expect(browserStorageOf({ localStorage: storage })).toBe(storage)
    expect(browserStorageOf(host(() => undefined))).toBeNull()
    expect(
      browserStorageOf(
        host(() => {
          throw new DOMException('The operation is insecure.', 'SecurityError')
        }),
      ),
    ).toBeNull()
  })

  it('lets a throw that is not the browser refusing reach the app', () => {
    expect(() => browserStorageOf(host(bug))).toThrow('bug')
  })
})
