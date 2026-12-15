import { preserveCopy, refusedByStorage, saveItem } from './persistence.ts'
import type { CopyReason, BrowserStorage } from './persistence.ts'
import type { StorageWarning, StorageWarningReporter } from './warning.ts'
import type { DeviceAddress, StoreAddress } from '../addresses.ts'
import { exportBackupFrom, restoreBackup } from './backup.ts'
import type { ApplyMode, Exported } from './backup.ts'
import type { Outcome } from '../../../domain/outcome.ts'
import { serializeStore, storeDef, STORE_NAMES, STORES } from './stores.ts'
import type { AppData, StoreDef, StoreName } from './stores.ts'
import { readStoresTogether, REFUSED_READ } from './readTogether.ts'
import type { StoredText } from './readTogether.ts'

interface OpenedStores {
  readonly data: AppData
  readonly toSave: readonly StoreName[]
}

export interface StorageSession extends Pick<StorageWarning, 'storageFull' | 'unreadStores' | 'subscribe'> {
  readonly openAll: () => OpenedStores
  readonly loadAll: () => AppData
  readonly saveStore: <N extends StoreName>(name: N, value: AppData[N]) => boolean
  readonly saveStores: (data: AppData, names: Iterable<StoreName>) => readonly StoreName[]
  readonly saveDeviceValue: (address: DeviceAddress, text: string) => boolean
  readonly storeLabel: (address: StoreAddress) => string
  readonly exportBackup: (now: Date) => Exported
  readonly restore: (incoming: AppData, mode: ApplyMode) => Outcome<void>
}

const LABELS = new Map<StoreAddress, string>(Object.values(STORES).map((def) => [def.address, def.label]))

export function createStorageSession(storage: BrowserStorage, warning: StorageWarningReporter): StorageSession {
  const readFrom = new WeakMap<object, string>()
  const uncopied = new Map<StoreAddress, { text: string; reason: CopyReason }>()
  const refusals = new Map<StoreAddress, unknown>()

  function keepCopy(address: StoreAddress, text: string, reason: CopyReason): void {
    if (preserveCopy(storage, address, text, reason)) uncopied.delete(address)
    else uncopied.set(address, { text, reason })
  }

  function readText(address: StoreAddress): StoredText {
    let text: string | null
    try {
      text = storage.getItem(address)
    } catch (error) {
      refusedByStorage(error)
      refusals.set(address, error)
      warning.reportUnread(address, error)
      return REFUSED_READ
    }
    uncopied.delete(address)
    return text
  }

  function keepCopyAndRead(address: StoreAddress): { readonly kind: 'read'; readonly text: string | null } | { readonly kind: 'unread' } | { readonly kind: 'noRoom' } {
    let text: string | null
    try {
      text = storage.getItem(address)
    } catch (error) {
      refusedByStorage(error)
      warning.reportUnread(address, error)
      return { kind: 'unread' }
    }
    const original = uncopied.get(address)
    if (original && text === original.text && !preserveCopy(storage, address, original.text, original.reason)) return { kind: 'noRoom' }
    uncopied.delete(address)
    return { kind: 'read', text }
  }

  function save<T>(def: StoreDef<T>, value: T): boolean {
    if (warning.unreadStores().includes(def.address)) return false
    const stored = keepCopyAndRead(def.address)
    if (stored.kind === 'unread') return false
    if (stored.kind === 'noRoom') {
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
    const read = readStoresTogether({
      exercises: readText(STORES.exercises.address),
      workoutPlans: readText(STORES.workoutPlans.address),
      workoutSessions: readText(STORES.workoutSessions.address),
      equipment: readText(STORES.equipment.address),
      settings: readText(STORES.settings.address),
    })
    for (const name of STORE_NAMES) {
      const result = read.results[name]
      if (result.kind === 'unread') warning.reportUnread(STORES[name].address, refusals.get(STORES[name].address) ?? refusals.get(STORES.exercises.address))
      if (result.kind === 'unknownExercise') console.error(`Unknown Exercise in the stored ${name}`, result.id)
    }
    for (const { store, text, reason } of read.putAside) keepCopy(STORES[store].address, text, reason)
    for (const [name, text] of read.readFrom) {
      const value = read.data[name]
      if (typeof value === 'object' && value !== null) readFrom.set(value, text)
    }
    return { data: read.data, toSave: read.toSave }
  }

  function saveStores(data: AppData, names: Iterable<StoreName>): readonly StoreName[] {
    const wanted = new Set(names)
    const unsaved: StoreName[] = []
    const saveOne = <N extends StoreName>(name: N): void => {
      if (!wanted.has(name)) return
      const waitsForExercises = unsaved.includes('exercises') && (name === 'workoutPlans' || name === 'workoutSessions')
      if (waitsForExercises || !saveStore(name, data[name])) unsaved.push(name)
    }
    STORE_NAMES.forEach(saveOne)
    return unsaved
  }

  const loadAll = (): AppData => openAll().data

  return {
    storageFull: warning.storageFull,
    unreadStores: warning.unreadStores,
    subscribe: warning.subscribe,
    openAll,
    loadAll,
    saveStore,
    saveStores,
    saveDeviceValue: (address, text) => saveItem(warning, storage, address, text, address),
    storeLabel: (address) => LABELS.get(address) ?? address,
    exportBackup: (now) => exportBackupFrom(storage, now),
    restore: (incoming, mode) => restoreBackup({ storage, warning, loadAll, saveStore }, incoming, mode),
  }
}
