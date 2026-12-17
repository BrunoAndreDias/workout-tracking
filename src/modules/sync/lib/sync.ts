import { NEWER, openDeviceRecord } from './deviceRecord.ts'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { presentText, preserveCopy, refusedByStorage, saveItem, storedText } from '../../storage/storageText.ts'
import type { BrowserStorage } from '../../storage/storageText.ts'
import { isRecord } from '../../../domain/records.ts'
import type { StorageReport } from '../../storage/warning.ts'
import { DEVICE_ADDRESS, isStoreAddress, STORE_ADDRESSES } from '../../storage/addresses.ts'
import type { StoreAddress } from '../../storage/addresses.ts'
import { isRev } from '../../store-server/storeServer.ts'
import type { Listing, Stored, StoreList, StoreRevs, StoreServer } from '../../store-server/storeServer.ts'
import { changedSince, hashText, isSyncedText, openSyncedTexts, syncedBase, syncedTexts } from './syncedText.ts'
import { retryPace, worst } from './status.ts'
import type { RetryPace, SyncStatus } from './status.ts'
import { connectionStatus, connectionStep, isReconciled, OPENING } from './connection.ts'
import type { Connection, Reach } from './connection.ts'
import { baseOf, isPending, loadedStore, sendable, storeStatus, storeStep, UNKNOWN } from './storeSync.ts'
import type { Base, StoreEvent, StoreSync } from './storeSync.ts'

interface SyncMeta {
  readonly revs: Partial<Record<StoreAddress, number>>
  readonly pending: readonly StoreAddress[]
}

export interface Sync {
  readonly storage: BrowserStorage
  readonly status: () => SyncStatus
  readonly subscribe: (listener: () => void) => () => void
  readonly flush: () => Promise<void>
  readonly dropConflicts: () => void
}

interface SyncTimings {
  readonly debounceMs: number
  readonly retryMs: number
  readonly brokenRetryMs: number
}

export const SYNC_TIMINGS: SyncTimings = { debounceMs: 300, retryMs: 15_000, brokenRetryMs: 60_000 }

interface SyncOptions extends SyncTimings {
  readonly storage: BrowserStorage
  readonly warning: StorageReport
  readonly server: StoreServer
}

type StoreRead = { readonly kind: 'read'; readonly text: string | null } | { readonly kind: 'unread' }

const UNREAD: StoreRead = { kind: 'unread' }

export type StoreAccess = { readonly kind: 'synced'; readonly sync: Sync } | { readonly kind: 'readOnly' } | { readonly kind: 'serverDown' } | { readonly kind: 'serverBroken' }

type ServerCopy = { readonly kind: 'read'; readonly storage: BrowserStorage } | { readonly kind: 'unreachable' } | { readonly kind: 'broken'; readonly status: number }

export async function readServerCopy(server: StoreServer): Promise<ServerCopy> {
  const answer = await server.list({})
  if (answer.kind === 'offline') return { kind: 'unreachable' }
  if (answer.kind === 'broken') return { kind: 'broken', status: answer.status }
  const storage = memoryStorage({})
  for (const [address, listed] of Object.entries(answer.stores)) if (listed.kind === 'doc') storage.setItem(address, listed.doc)
  return { kind: 'read', storage }
}

const emptyMeta = (): SyncMeta => ({ revs: {}, pending: [] })

const META_VERSION = 1

function parseMeta(raw: unknown): SyncMeta | typeof NEWER | null {
  if (!isRecord(raw)) return null
  const version = 'version' in raw ? raw.version : META_VERSION
  if (typeof version === 'number' && version > META_VERSION) return NEWER
  if (version !== META_VERSION) return null
  const { revs = {}, pending = [] } = raw
  if (!isRecord(revs) || !Array.isArray(pending)) return null
  const held: SyncMeta['revs'] = {}
  for (const [address, rev] of Object.entries(revs)) if (isStoreAddress(address) && isRev(rev)) held[address] = rev
  return { revs: held, pending: pending.filter(isStoreAddress) }
}

type ServerAnswer = { readonly status: number; readonly body: unknown }

type Sent = { readonly kind: 'answered' | 'unreachable' } | ({ readonly kind: 'broken' } & ServerAnswer)

const ANSWERED: Sent = { kind: 'answered' }

type Remote = { readonly kind: 'list'; readonly list: StoreList } | { readonly kind: 'unreachable' | 'broken' }

type TakeWhen = 'opening' | 'pageOpen'

function reachOf(sent: readonly Sent[]): Reach {
  if (sent.some(({ kind }) => kind === 'broken')) return 'broken'
  if (sent.some(({ kind }) => kind === 'unreachable')) return 'unreachable'
  return 'answered'
}

const logBroken = (answer: ServerAnswer) => console.error('Sync: the server answered with an error', answer.status, answer.body)

export async function startSync({ storage, warning, server, debounceMs, retryMs, brokenRetryMs }: SyncOptions): Promise<Sync> {
  const metaRecord = openDeviceRecord(warning, storage, DEVICE_ADDRESS.sync, parseMeta, (value) => JSON.stringify({ version: META_VERSION, ...value }))
  const meta = metaRecord.value ?? emptyMeta()
  const syncedRecord = openSyncedTexts(warning, storage)
  const synced = syncedRecord.value ?? {}
  const stores = new Map<StoreAddress, StoreSync>()
  for (const address of STORE_ADDRESSES) stores.set(address, loadedStore(syncedBase(synced, address, meta.revs[address]), meta.pending.includes(address)))
  let pendingOrder = meta.pending
  let connection: Connection = OPENING
  let failed = false
  let status: SyncStatus = 'connected'
  const listeners = new Set<() => void>()
  let retry: ReturnType<typeof setTimeout> | undefined

  const stateOf = (address: StoreAddress): StoreSync => stores.get(address) ?? UNKNOWN
  const apply = (address: StoreAddress, event: StoreEvent) => {
    const was = stateOf(address)
    const next = storeStep(was, event)
    stores.set(address, next)
    if (isPending(next) && !isPending(was)) pendingOrder = [...pendingOrder, address]
    if (!isPending(next) && isPending(was)) pendingOrder = pendingOrder.filter((pending) => pending !== address)
  }
  const readOrReport = (address: StoreAddress): StoreRead => {
    if (stateOf(address).kind === 'unread') return UNREAD
    let text: string | null
    try {
      text = storedText(storage, address)
    } catch (error) {
      refusedByStorage(error)
      apply(address, { kind: 'readRefused' })
      warning.reportUnread(address, error)
      return UNREAD
    }
    return { kind: 'read', text }
  }
  const readText = (address: StoreAddress): string | null => {
    const read = readOrReport(address)
    return read.kind === 'read' ? read.text : null
  }

  const saveMeta = () => {
    const bases = new Map<StoreAddress, Base>()
    for (const [address, store] of stores) {
      const base = baseOf(store)
      if (base !== null) bases.set(address, base)
    }
    const revs: SyncMeta['revs'] = Object.fromEntries([...bases].map(([address, { rev }]) => [address, rev]))
    syncedRecord.save(syncedTexts(bases))
    metaRecord.save({ revs, pending: pendingOrder })
  }
  const retryAfter: Record<RetryPace, number> = { offline: retryMs, broken: brokenRetryMs }
  const settle = () => {
    const next = worst([connectionStatus(connection), failed ? 'failed' : 'connected', ...[...stores.values()].map(storeStatus)])
    clearTimeout(retry)
    const pace = retryPace(next)
    if (pace !== null) retry = setTimeout(() => void flush(), retryAfter[pace])
    if (next === status) return
    status = next
    for (const listener of listeners) listener()
  }
  const reach = (next: Reach) => {
    connection = connectionStep(connection, next)
  }
  const fail = (error: unknown) => {
    console.error('Sync failed', error)
    failed = true
    settle()
  }

  async function push(address: StoreAddress): Promise<Sent> {
    const read = readOrReport(address)
    if (read.kind === 'unread') return ANSWERED
    const doc = read.text
    if (doc === null) {
      apply(address, { kind: 'gone' })
      return ANSWERED
    }
    const base = baseOf(stateOf(address))
    apply(address, { kind: 'sendStarted' })
    const answer = await server.save(address, doc, base?.rev ?? null)
    switch (answer.kind) {
      case 'ok': {
        const unchanged = readText(address) === doc
        apply(address, { kind: 'saved', base: { rev: answer.rev, hash: hashText(doc) }, unchanged })
        return ANSWERED
      }
      case 'conflict':
        apply(address, { kind: 'serverChanged' })
        return ANSWERED
      case 'refused':
        apply(address, { kind: 'refused' })
        return ANSWERED
      case 'offline':
        apply(address, { kind: 'unsent' })
        return { kind: 'unreachable' }
      case 'broken':
        apply(address, { kind: 'unsent' })
        return answer
    }
  }

  async function reconcile(): Promise<boolean> {
    const remote = await fetchRemote()
    if (remote.kind === 'list') {
      takeServerCopies(remote.list, 'pageOpen')
      reach('listed')
      saveMeta()
    } else {
      reach(remote.kind)
    }
    settle()
    return remote.kind === 'list'
  }

  async function pushPending() {
    if (!failed && !isReconciled(connection) && !(await reconcile())) return
    const addresses = pendingOrder.filter((pending) => sendable(stateOf(pending)))
    if (addresses.length === 0) {
      if (status === 'offline' || status === 'broken') {
        const remote = await fetchRemote()
        reach(remote.kind === 'list' ? 'answered' : remote.kind)
        settle()
      }
      return
    }
    const sent: Sent[] = []
    try {
      for (const address of addresses) {
        const answer = await push(address)
        if (answer.kind === 'broken' && connection.kind !== 'broken' && reachOf(sent) !== 'broken') logBroken(answer)
        sent.push(answer)
      }
    } finally {
      for (const address of addresses) apply(address, { kind: 'unsent' })
      saveMeta()
    }
    reach(reachOf(sent))
    settle()
  }

  let queue = Promise.resolve()
  const flush = () => (queue = queue.then(pushPending).catch(fail))
  let timer: ReturnType<typeof setTimeout> | undefined
  const markPending = (address: StoreAddress) => {
    const wasPending = isPending(stateOf(address))
    apply(address, { kind: 'edited' })
    if (!wasPending) saveMeta()
    clearTimeout(timer)
    timer = setTimeout(() => void flush(), debounceMs)
  }

  async function fetchRemote(): Promise<Remote> {
    const held: StoreRevs = {}
    for (const address of STORE_ADDRESSES) {
      const base = baseOf(stateOf(address))
      const local = readText(address)
      if (base !== null && local !== null && isSyncedText(base, local)) held[address] = base.rev
    }
    const answer = await server.list(held)
    switch (answer.kind) {
      case 'ok':
        return { kind: 'list', list: filledIn(answer.stores) }
      case 'offline':
        return { kind: 'unreachable' }
      case 'broken':
        if (connection.kind !== 'broken') logBroken(answer)
        return { kind: 'broken' }
    }
  }

  function filledIn(listing: Listing): StoreList {
    const list: StoreList = {}
    for (const address of STORE_ADDRESSES) {
      const listed = listing[address]
      if (!listed) continue
      const doc = listed.kind === 'doc' ? listed.doc : readText(address)
      if (doc !== null) list[address] = { doc, rev: listed.rev }
    }
    return list
  }

  const differs = (address: StoreAddress, text: string | null): boolean => {
    const read = readOrReport(address)
    return read.kind === 'unread' || read.text !== presentText(text)
  }

  const takeReport = (address: StoreAddress) => `${address}:take` as const

  function take(address: StoreAddress, local: string | null, copy: Stored): boolean {
    if (local !== copy.doc) {
      const unsent = local !== null && !isSyncedText(baseOf(stateOf(address)), local)
      if (unsent && !preserveCopy(storage, address, local, 'unsynced')) return false
      if (!saveItem(warning, storage, address, copy.doc, takeReport(address))) return false
    }
    apply(address, { kind: 'took', base: { rev: copy.rev, hash: hashText(copy.doc) } })
    return true
  }

  function takeServerCopies(list: StoreList, when: TakeWhen) {
    for (const address of STORE_ADDRESSES) {
      const read = readOrReport(address)
      if (read.kind === 'unread') continue
      const local = read.text
      const copy = list[address]
      if (local !== null && isPending(stateOf(address))) continue
      if (copy && local !== copy.doc && when === 'pageOpen') {
        apply(address, { kind: 'serverAhead' })
      } else if (copy) {
        if (!take(address, local, copy)) {
          apply(address, { kind: 'noRoomToTake' })
          warning.reportSave(takeReport(address), false)
        }
      } else if (local !== null) {
        apply(address, { kind: 'serverLacks' })
      }
    }
  }

  const fetching = fetchRemote().catch((error: unknown) => {
    fail(error)
    return null
  })
  for (const address of STORE_ADDRESSES) {
    const local = readText(address)
    if (local !== null && changedSince(baseOf(stateOf(address)), local)) apply(address, { kind: 'edited' })
  }
  const fetched = await fetching
  if (fetched?.kind === 'list') {
    takeServerCopies(fetched.list, 'opening')
    reach('listed')
  } else if (fetched) {
    reach(fetched.kind)
  }
  saveMeta()
  settle()
  if (fetched?.kind === 'list') await flush()

  return {
    storage: {
      getItem: (address) => storage.getItem(address),
      setItem(address, value) {
        const changed = isStoreAddress(address) && differs(address, value)
        storage.setItem(address, value)
        if (changed) markPending(address)
      },
      removeItem(address) {
        const changed = isStoreAddress(address) && differs(address, null)
        storage.removeItem(address)
        if (changed) markPending(address)
      },
      key: (index) => storage.key(index),
      get length() {
        return storage.length
      },
    },
    status: () => status,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    flush,
    dropConflicts() {
      for (const address of STORE_ADDRESSES) apply(address, { kind: 'dropped' })
      saveMeta()
      settle()
    },
  }
}
