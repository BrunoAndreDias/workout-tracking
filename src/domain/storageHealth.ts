import type { DeviceKey, StoreKey } from './storeKeys.ts'

export type SaveTarget = StoreKey | DeviceKey | `${StoreKey}:take`

const failing = new Set<SaveTarget>()
const unread = new Set<StoreKey>()
let unreadKeys: readonly StoreKey[] = []
const listeners = new Set<() => void>()

const notify = () => {
  for (const listener of listeners) listener()
}

export function reportSave(key: SaveTarget, saved: boolean): void {
  if (saved === !failing.has(key)) return
  if (saved) failing.delete(key)
  else failing.add(key)
  notify()
}

export function reportUnread(key: StoreKey): void {
  if (unread.has(key)) return
  unread.add(key)
  unreadKeys = [...unread]
  notify()
}

export const storageFull = (): boolean => failing.size > 0

export const unreadStores = (): readonly StoreKey[] => unreadKeys

export function subscribeStorageHealth(listener: () => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
