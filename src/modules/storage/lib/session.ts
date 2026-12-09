import { preserveCopy, refusedByStorage, saveItem } from './persistence.ts'
import type { CopyReason, BrowserStorage } from './persistence.ts'
import { isRecord } from '../../../domain/records.ts'
import type { StorageWarning, StorageWarningReporter } from './warning.ts'
import type { DeviceAddress, StoreAddress } from '../addresses.ts'
import { exportBackupFrom, restoreBackup } from './backup.ts'
import type { ApplyMode, Exported } from './backup.ts'
import type { Outcome } from '../../../domain/outcome.ts'
import { isRepaired, mapStores, readStoreDocument, serializeStore, storeDef, STORES } from './stores.ts'
import type { AppData, OpenedStores, StoreDef, StoreName, StoreRead } from './stores.ts'

export interface StorageSession extends Pick<StorageWarning, 'storageFull' | 'unreadStores' | 'subscribe'> {
  readonly openAll: () => OpenedStores
  readonly loadAll: () => AppData
  readonly saveStore: <N extends StoreName>(name: N, value: AppData[N]) => boolean
  readonly saveMigrated: (opened: OpenedStores) => void
  readonly saveDeviceValue: (address: DeviceAddress, text: string) => boolean
  readonly storeLabel: (address: StoreAddress) => string
  readonly exportBackup: (now: Date) => Exported
  readonly restore: (incoming: AppData, mode: ApplyMode) => Outcome<void>
}

const LABELS = new Map<StoreAddress, string>(Object.values(STORES).map((def) => [def.address, def.label]))

export function createStorageSession(storage: BrowserStorage, warning: StorageWarningReporter): StorageSession {
  const readFrom = new WeakMap<object, string>()
  const uncopied = new Map<StoreAddress, { text: string; reason: CopyReason }>()

  function keepCopy(address: StoreAddress, text: string, reason: CopyReason): void {
    if (preserveCopy(storage, address, text, reason)) uncopied.delete(address)
    else uncopied.set(address, { text, reason })
  }

  function readStore<T>(def: StoreDef<T>): { value: T; migrated: boolean } {
    const read: StoreRead<T> = readStoreDocument(storage, def)
    if (read.kind === 'failed') {
      warning.reportUnread(def.address)
      return { value: def.fresh(), migrated: false }
    }
    uncopied.delete(def.address)
    switch (read.kind) {
      case 'absent':
        return { value: def.fresh(), migrated: false }
      case 'unreadable':
        keepCopy(def.address, read.text, 'unreadable')
        return { value: def.fresh(), migrated: false }
      case 'read': {
        const migrated = isRecord(read.doc) && read.doc.version !== def.version
        if (migrated) keepCopy(def.address, read.text, 'migrated')
        else if (isRepaired(def, read.doc, read.value)) keepCopy(def.address, read.text, 'repaired')
        else if (typeof read.value === 'object' && read.value !== null) readFrom.set(read.value, read.text)
        return { value: read.value, migrated }
      }
    }
  }

  function keepCopyAndRead(address: StoreAddress): { text: string | null } | null {
    let text: string | null
    try {
      text = storage.getItem(address)
    } catch (error) {
      refusedByStorage(error)
      return null
    }
    const original = uncopied.get(address)
    if (original && text === original.text && !preserveCopy(storage, address, original.text, original.reason)) return null
    uncopied.delete(address)
    return { text }
  }

  function save<T>(def: StoreDef<T>, value: T): boolean {
    if (warning.unreadStores().includes(def.address)) return false
    const stored = keepCopyAndRead(def.address)
    if (stored === null) {
      warning.reportSave(def.address, false)
      return false
    }
    const remembers = typeof value === 'object' && value !== null
    const readText = remembers ? readFrom.get(value) : undefined
    if (readText !== undefined && stored.text === readText) {
      warning.reportSave(def.address, true)
      return true
    }
    const text = serializeStore(def, value)
    if (!saveItem(warning, storage, def.address, text, def.address)) return false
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
    saveDeviceValue: (address, text) => saveItem(warning, storage, address, text, address),
    storeLabel: (address) => LABELS.get(address) ?? address,
    exportBackup: (now) => exportBackupFrom(storage, now),
    restore: (incoming, mode) => restoreBackup({ storage, warning, loadAll, saveStore }, incoming, mode),
  }
}
