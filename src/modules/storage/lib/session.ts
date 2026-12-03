import { preserveCopy, saveItem } from './persistence.ts'
import type { CopyReason, RemovableStorage } from './persistence.ts'
import { isRecord } from '../../../domain/records.ts'
import type { StorageHealth, StorageHealthReporter } from './warning.ts'
import type { DeviceAddress, StoreAddress } from '../addresses.ts'
import { exportBackupFrom, restoreBackup } from './backup.ts'
import type { ApplyMode, Exported } from './backup.ts'
import type { Outcome } from '../../../domain/outcome.ts'
import { mapStores, readStoreDocument, serializeStore, storeDef, STORE_NAMES, STORES } from './stores.ts'
import type { AppData, OpenedStores, StoreDef, StoreName, StoreRead } from './stores.ts'

export interface StorageSession extends Pick<StorageHealth, 'storageFull' | 'unreadStores' | 'subscribe'> {
  readonly openAll: () => OpenedStores
  readonly loadAll: () => AppData
  readonly saveStore: <N extends StoreName>(name: N, value: AppData[N]) => boolean
  readonly saveMigrated: (opened: OpenedStores) => void
  readonly saveDeviceValue: (address: DeviceAddress, text: string) => boolean
  readonly storeLabel: (address: StoreAddress) => string
  readonly exportBackup: () => Exported
  readonly restore: (incoming: AppData, mode: ApplyMode) => Outcome<void>
}

const LABELS = new Map<StoreAddress, string>(STORE_NAMES.map((name) => [STORES[name].key, STORES[name].label]))

export function createStorageSession(storage: RemovableStorage, warning: StorageHealthReporter): StorageSession {
  const readFrom = new WeakMap<object, string>()
  const uncopied = new Map<StoreAddress, { text: string; reason: CopyReason }>()

  function keepCopy(key: StoreAddress, text: string, reason: CopyReason): void {
    if (preserveCopy(storage, key, text, reason)) uncopied.delete(key)
    else uncopied.set(key, { text, reason })
  }

  function readStore<T>(def: StoreDef<T>): { value: T; migrated: boolean } {
    const read: StoreRead<T> = readStoreDocument(storage, def)
    if (read.kind === 'failed') {
      warning.reportUnread(def.key)
      return { value: def.fresh(), migrated: false }
    }
    uncopied.delete(def.key)
    switch (read.kind) {
      case 'absent':
        return { value: def.fresh(), migrated: false }
      case 'unreadable':
        keepCopy(def.key, read.text, 'unreadable')
        return { value: def.fresh(), migrated: false }
      case 'read': {
        const migrated = isRecord(read.doc) && read.doc.version !== def.version
        if (migrated) keepCopy(def.key, read.text, 'migrated')
        else if (typeof read.value === 'object' && read.value !== null) readFrom.set(read.value, read.text)
        return { value: read.value, migrated }
      }
    }
  }

  function keepCopyAndRead(key: StoreAddress): { text: string | null } | null {
    try {
      const original = uncopied.get(key)
      if (original && storage.getItem(key) === original.text && !preserveCopy(storage, key, original.text, original.reason)) return null
      uncopied.delete(key)
      return { text: storage.getItem(key) }
    } catch {
      return null
    }
  }

  function save<T>(def: StoreDef<T>, value: T): boolean {
    if (warning.unreadStores().includes(def.key)) return false
    const stored = keepCopyAndRead(def.key)
    if (stored === null) {
      warning.reportSave(def.key, false)
      return false
    }
    const remembers = typeof value === 'object' && value !== null
    const readText = remembers ? readFrom.get(value) : undefined
    if (readText !== undefined && stored.text === readText) {
      warning.reportSave(def.key, true)
      return true
    }
    const text = serializeStore(def, value)
    if (!saveItem(warning, storage, def.key, text)) return false
    if (remembers) readFrom.set(value, text)
    return true
  }

  const saveStore = <N extends StoreName>(name: N, value: AppData[N]): boolean => save(storeDef(name), value)

  function openAll(): OpenedStores {
    const migrated: StoreName[] = []
    const data = mapStores((name, def) => {
      const read = readStore(def)
      if (read.migrated) migrated.push(name)
      return read.value
    })
    return { data, migrated }
  }

  const loadAll = (): AppData => openAll().data

  return {
    storageFull: warning.storageFull,
    unreadStores: warning.unreadStores,
    subscribe: warning.subscribe,
    openAll,
    loadAll,
    saveStore,
    saveMigrated({ data, migrated }) {
      for (const name of migrated) saveStore(name, data[name])
    },
    saveDeviceValue: (address, text) => saveItem(warning, storage, address, text),
    storeLabel: (address) => LABELS.get(address) ?? address,
    exportBackup: () => exportBackupFrom(storage),
    restore: (incoming, mode) => restoreBackup({ storage, warning, loadAll, saveStore }, incoming, mode),
  }
}
