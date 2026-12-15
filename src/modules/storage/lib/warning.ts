import type { DeviceAddress, StoreAddress } from '../addresses.ts'

export type SaveTarget = StoreAddress | DeviceAddress | `${StoreAddress}:take`

export interface SaveReport {
  readonly reportSave: (address: SaveTarget, saved: boolean) => void
}

export interface StorageWarning extends SaveReport {
  readonly storageFull: () => boolean
  readonly unreadStores: () => readonly StoreAddress[]
  readonly subscribe: (listener: () => void) => () => void
}

export interface StorageReport extends SaveReport {
  readonly reportUnread: (address: StoreAddress, error: unknown) => void
}

export type StorageWarningReporter = StorageWarning & StorageReport & { readonly markUnread: (address: StoreAddress) => void }

export function createStorageWarning(): StorageWarningReporter {
  const failing = new Set<SaveTarget>()
  const unread = new Set<StoreAddress>()
  let unreadAddresses: readonly StoreAddress[] = []
  const listeners = new Set<() => void>()
  const notify = () => {
    for (const listener of listeners) listener()
  }
  const markUnread = (address: StoreAddress) => {
    if (unread.has(address)) return
    unread.add(address)
    unreadAddresses = [...unread]
    notify()
  }
  return {
    reportSave(address, saved) {
      if (saved === !failing.has(address)) return
      if (saved) failing.delete(address)
      else failing.add(address)
      notify()
    },
    reportUnread(address, error) {
      if (unread.has(address)) return
      console.error(`Reading ${address} failed`, error)
      markUnread(address)
    },
    markUnread,
    storageFull: () => failing.size > 0,
    unreadStores: () => unreadAddresses,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}
