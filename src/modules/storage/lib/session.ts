import { preserveCopy, refusedByStorage, saveItem } from './persistence.ts'
import type { CopyReason, BrowserStorage } from './persistence.ts'
import type { StorageWarning, StorageWarningReporter } from './warning.ts'
import type { DeviceAddress, StoreAddress } from '../addresses.ts'
import { exportBackupFrom, restoreBackup } from './backup.ts'
import type { ApplyMode, Exported } from './backup.ts'
import type { Outcome } from '../../../domain/outcome.ts'
import { mapStores, migratedAcrossStores, readStoreFrom, serializeStore, storeDef, STORE_NAMES, STORES, exerciseMisses, withoutStores } from './stores.ts'
import { expectPresent } from '../../../domain/expectPresent.ts'
import type { AppData, OpenedStores, StoreDef, StoreName, StoreRead } from './stores.ts'

export interface StorageSession extends Pick<StorageWarning, 'storageFull' | 'unreadStores' | 'subscribe'> {
  readonly openAll: () => OpenedStores
  readonly loadAll: () => AppData
  readonly saveStore: <N extends StoreName>(name: N, value: AppData[N]) => boolean
  readonly saveMigrated: (opened: OpenedStores) => readonly StoreName[]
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

  interface Opened<T> {
    readonly value: T
    readonly migrated: boolean
    readonly failed: boolean
    readonly text: string | null
    readonly doc: unknown
  }

  function readStore<T>(def: StoreDef<T>): Opened<T> {
    const read: StoreRead<T> = readStoreFrom(storage, def)
    if (read.kind === 'failed') {
      warning.reportUnread(def.address)
      return { value: def.fresh(), migrated: false, failed: true, text: null, doc: undefined }
    }
    uncopied.delete(def.address)
    switch (read.kind) {
      case 'absent':
        return { value: read.value, migrated: false, failed: false, text: null, doc: undefined }
      case 'retired':
      case 'unreadable':
        keepCopy(def.address, read.text, 'unreadable')
        return { value: def.fresh(), migrated: false, failed: false, text: null, doc: undefined }
      case 'read': {
        if (read.migrated) keepCopy(def.address, read.text, 'migrated')
        else if (read.repaired) keepCopy(def.address, read.text, 'repaired')
        else if (typeof read.value === 'object' && read.value !== null) readFrom.set(read.value, read.text)
        return { value: read.value, migrated: read.migrated, failed: false, text: read.text, doc: read.doc }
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
    const migrated = new Set<StoreName>()
    const texts = new Map<StoreName, string>()
    let plansDoc: unknown
    let exercisesFailed = false
    const read = mapStores((name, def) => {
      const opened = readStore(def)
      if (opened.migrated) migrated.add(name)
      if (opened.text !== null) texts.set(name, opened.text)
      if (name === 'exercises') exercisesFailed = opened.failed
      if (name === 'workoutPlans') plansDoc = opened.doc
      return opened.value
    })
    const misses = exerciseMisses(read)
    for (const { store, id } of misses) {
      migrated.delete(store)
      if (exercisesFailed) {
        warning.reportUnread(STORES[store].address)
        continue
      }
      console.error(`Unknown Exercise in the stored ${store}`, id)
      keepCopy(STORES[store].address, expectPresent(texts.get(store)), 'unreadable')
    }
    const data = withoutStores(read, misses)
    const across = migratedAcrossStores(data, plansDoc)
    if (across === null) return { data, migrated: [...migrated] }
    if (across.exercises !== data.exercises) {
      const exercisesText = texts.get('exercises')
      if (exercisesText !== undefined) keepCopy(STORES.exercises.address, exercisesText, 'migrated')
      migrated.add('exercises')
    }
    return { data: across, migrated: [...migrated] }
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
      const inOrder = STORE_NAMES.filter((name) => migrated.includes(name))
      const refused = inOrder.findIndex((name) => !saveStore(name, data[name]))
      return refused === -1 ? [] : inOrder.slice(refused)
    },
    saveDeviceValue: (address, text) => saveItem(warning, storage, address, text, address),
    storeLabel: (address) => LABELS.get(address) ?? address,
    exportBackup: (now) => exportBackupFrom(storage, now),
    restore: (incoming, mode) => restoreBackup({ storage, warning, loadAll, saveStore }, incoming, mode),
  }
}
