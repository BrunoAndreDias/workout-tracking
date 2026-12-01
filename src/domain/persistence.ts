import { reportSave } from './storageHealth.ts'
import type { SaveTarget } from './storageHealth.ts'
import type { DeviceKey, StoreKey } from './storeKeys.ts'

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'> & Partial<Pick<Storage, 'key' | 'length'>>
export type RemovableStorage = StorageLike & Pick<Storage, 'removeItem'>

export type BrowserStorage = RemovableStorage & Pick<Storage, 'key' | 'length'>

let installed: BrowserStorage | null = null

export function installStorage(storage: BrowserStorage): void {
  installed = storage
}

export function defaultStorage(): BrowserStorage | null {
  if (installed) return installed
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

export function readItem(storage: StorageLike | null, key: string): { text: string | null } | null {
  try {
    return storage && { text: storage.getItem(key) }
  } catch {
    return null
  }
}

export const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0

export type CopyReason = 'unreadable' | 'unsynced' | 'migrated'

export function preserveCopy(storage: StorageLike, key: string, text: string, reason: CopyReason): boolean {
  try {
    const prefix = `${key}:${reason}:`
    for (let i = 0; i < (storage.length ?? 0); i++) {
      const other = storage.key?.(i)
      if (other?.startsWith(prefix) && storage.getItem(other) === text) return true
    }
    const base = `${prefix}${new Date().toISOString()}`
    let copyKey = base
    for (let n = 2; storage.getItem(copyKey) !== null; n++) copyKey = `${base}#${n}`
    storage.setItem(copyKey, text)
    return true
  } catch {
    return false
  }
}

export function saveItem(storage: StorageLike | null, key: StoreKey | DeviceKey, text: string, reportAs: SaveTarget = key): boolean {
  if (!storage) {
    reportSave(reportAs, false)
    return false
  }
  try {
    storage.setItem(key, text)
    reportSave(reportAs, true)
    return true
  } catch {
    reportSave(reportAs, false)
    return false
  }
}
