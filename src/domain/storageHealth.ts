import type { DeviceKey, StoreKey } from './storeKeys.ts'

export type SaveTarget = StoreKey | DeviceKey | `${StoreKey}:take`

export interface SaveReport {
  readonly reportSave: (key: SaveTarget, saved: boolean) => void
}

export interface StorageHealth extends SaveReport {
  readonly storageFull: () => boolean
  readonly unreadStores: () => readonly StoreKey[]
  readonly subscribe: (listener: () => void) => () => void
}

export interface StorageReport extends SaveReport {
  readonly reportUnread: (key: StoreKey) => void
}

export type StorageHealthReporter = StorageHealth & StorageReport

export function createStorageHealth(): StorageHealthReporter {
  const failing = new Set<SaveTarget>()
  const unread = new Set<StoreKey>()
  let unreadKeys: readonly StoreKey[] = []
  const listeners = new Set<() => void>()
  const notify = () => {
    for (const listener of listeners) listener()
  }
  return {
    reportSave(key, saved) {
      if (saved === !failing.has(key)) return
      if (saved) failing.delete(key)
      else failing.add(key)
      notify()
    },
    reportUnread(key) {
      if (unread.has(key)) return
      unread.add(key)
      unreadKeys = [...unread]
      notify()
    },
    storageFull: () => failing.size > 0,
    unreadStores: () => unreadKeys,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}
