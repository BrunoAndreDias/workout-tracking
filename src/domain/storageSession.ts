import { preserveCopy } from './persistence.ts'
import type { CopyReason, StorageLike } from './persistence.ts'
import { isRecord } from './records.ts'
import { createStorageHealth } from './storageHealth.ts'
import type { StorageHealth, StorageReport } from './storageHealth.ts'
import type { StoreKey } from './storeKeys.ts'
import { mapStores, readStoreDocument, serializeStore, storeDef } from './stores.ts'
import type { AppData, OpenedStores, StoreDef, StoreName, StoreRead } from './stores.ts'

export interface StorageSession extends StorageHealth, StorageReport {
  readonly loadStore: <T>(def: StoreDef<T>, storage: StorageLike | null) => T
  readonly saveStore: <T>(def: StoreDef<T>, value: T, storage: StorageLike | null) => boolean
  readonly openAll: (storage: StorageLike | null) => OpenedStores
  readonly loadAll: (storage: StorageLike | null) => AppData
  readonly saveMigrated: (opened: OpenedStores, storage: StorageLike | null) => void
}

function writeItem(storage: StorageLike, key: StoreKey, text: string): boolean {
  try {
    storage.setItem(key, text)
    return true
  } catch {
    return false
  }
}

export function createStorageSession(): StorageSession {
  const health = createStorageHealth()
  const readFrom = new WeakMap<object, string>()
  const uncopied = new Map<StoreKey, { text: string; reason: CopyReason }>()

  function keepCopy(storage: StorageLike, key: StoreKey, text: string, reason: CopyReason): void {
    if (preserveCopy(storage, key, text, reason)) uncopied.delete(key)
    else uncopied.set(key, { text, reason })
  }

  function readStore<T>(def: StoreDef<T>, storage: StorageLike | null): { value: T; migrated: boolean } {
    const read: StoreRead<T> = storage ? readStoreDocument(storage, def) : { kind: 'failed' }
    if (!storage || read.kind === 'failed') {
      health.reportUnread(def.key)
      return { value: def.fresh(), migrated: false }
    }
    uncopied.delete(def.key)
    switch (read.kind) {
      case 'absent':
        return { value: def.fresh(), migrated: false }
      case 'unreadable':
        keepCopy(storage, def.key, read.text, 'unreadable')
        return { value: def.fresh(), migrated: false }
      case 'read': {
        const migrated = isRecord(read.doc) && read.doc.version !== def.version
        if (migrated) keepCopy(storage, def.key, read.text, 'migrated')
        else if (typeof read.value === 'object' && read.value !== null) readFrom.set(read.value, read.text)
        return { value: read.value, migrated }
      }
    }
  }

  function failSave(key: StoreKey): false {
    health.reportSave(key, false)
    return false
  }

  function keepCopyAndRead(storage: StorageLike, key: StoreKey): { text: string | null } | null {
    try {
      const original = uncopied.get(key)
      if (original && storage.getItem(key) === original.text && !preserveCopy(storage, key, original.text, original.reason)) return null
      uncopied.delete(key)
      return { text: storage.getItem(key) }
    } catch {
      return null
    }
  }

  function saveStore<T>(def: StoreDef<T>, value: T, storage: StorageLike | null): boolean {
    if (health.unreadStores().includes(def.key)) return false
    if (!storage) return failSave(def.key)
    const stored = keepCopyAndRead(storage, def.key)
    if (stored === null) return failSave(def.key)
    const remembers = typeof value === 'object' && value !== null
    const readText = remembers ? readFrom.get(value) : undefined
    if (readText === undefined || stored.text !== readText) {
      const text = serializeStore(def, value)
      if (!writeItem(storage, def.key, text)) return failSave(def.key)
      if (remembers) readFrom.set(value, text)
    }
    health.reportSave(def.key, true)
    return true
  }

  function openAll(storage: StorageLike | null): OpenedStores {
    const migrated: StoreName[] = []
    const data = mapStores((name, def) => {
      const read = readStore(def, storage)
      if (read.migrated) migrated.push(name)
      return read.value
    })
    return { data, migrated }
  }

  return {
    reportSave: health.reportSave,
    reportUnread: health.reportUnread,
    storageFull: health.storageFull,
    unreadStores: health.unreadStores,
    subscribe: health.subscribe,
    loadStore: (def, storage) => readStore(def, storage).value,
    saveStore,
    openAll,
    loadAll: (storage) => openAll(storage).data,
    saveMigrated({ data, migrated }, storage) {
      for (const name of migrated) saveStore(storeDef(name), data[name], storage)
    },
  }
}
