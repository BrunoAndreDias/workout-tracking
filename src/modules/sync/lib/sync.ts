import { NEWER, openDeviceRecord } from './deviceRecord.ts'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { preserveCopy, saveItem, storedText } from '../../storage/storageText.ts'
import type { BrowserStorage } from '../../storage/storageText.ts'
import { isRecord } from '../../../domain/records.ts'
import type { StorageReport } from '../../storage/warning.ts'
import { DEVICE_ADDRESS, isStoreAddress, STORE_ADDRESSES } from '../../storage/addresses.ts'
import type { StoreAddress } from '../../storage/addresses.ts'
import { formatHave, isRev, parsePutReply, parseStoreList } from '../../../storeProtocol.ts'
import type { PutBody, Stored, StoreList, StoreRevs } from '../../../storeProtocol.ts'
import { requestJson } from '../../../requestJson.ts'
import { changedSince, hashText, isSyncedText, openSyncedTexts } from './syncedText.ts'

type SyncStatus = 'connected' | 'offline' | 'conflict' | 'refused' | 'failed'

interface SyncMeta {
  revs: Partial<Record<StoreAddress, number>>
  pending: StoreAddress[]
}

export interface Sync {
  readonly storage: BrowserStorage
  readonly status: () => SyncStatus
  readonly subscribe: (listener: () => void) => () => void
  readonly flush: () => Promise<void>
  readonly dropConflicts: () => void
}

interface SyncOptions {
  readonly storage: BrowserStorage
  readonly warning: StorageReport
  readonly fetch?: typeof fetch
  readonly base?: string
  readonly debounceMs?: number
  readonly retryMs?: number
  readonly pullTimeoutMs?: number
  readonly pushTimeoutMs?: number
}

const RANK: Record<SyncStatus, number> = { connected: 0, offline: 1, refused: 2, failed: 3, conflict: 4 }

const worst = (statuses: readonly SyncStatus[]): SyncStatus => statuses.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), 'connected')

const STORES_PATH = '/api/stores'
const PULL_TIMEOUT_MS = 4000

function unreadableStores(): BrowserStorage {
  const storage = memoryStorage()
  const read = storage.getItem
  storage.getItem = (address: string) => {
    if (isStoreAddress(address)) throw new DOMException('The server did not answer.', 'NetworkError')
    return read(address)
  }
  return storage
}

export async function readServerCopy(request: typeof fetch = globalThis.fetch, timeoutMs = PULL_TIMEOUT_MS): Promise<BrowserStorage> {
  const answer = await requestJson(request, STORES_PATH, {}, (body) => parseStoreList(body, () => null), timeoutMs)
  if (answer.kind !== 'ok') return unreadableStores()
  const storage = memoryStorage()
  for (const [address, stored] of Object.entries(answer.body)) storage.setItem(address, stored.doc)
  return storage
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
  const meta: SyncMeta = { revs: {}, pending: pending.filter(isStoreAddress) }
  for (const [address, rev] of Object.entries(revs)) if (isStoreAddress(address) && isRev(rev)) meta.revs[address] = rev
  return meta
}

export async function startSync({ storage, warning, fetch: request = globalThis.fetch, base = STORES_PATH, debounceMs = 300, retryMs = 15_000, pullTimeoutMs = PULL_TIMEOUT_MS, pushTimeoutMs = 20_000 }: SyncOptions): Promise<Sync> {
  const metaRecord = openDeviceRecord(warning, storage, DEVICE_ADDRESS.sync, parseMeta, (value) => JSON.stringify(value))
  const meta = metaRecord.value ?? emptyMeta()
  const syncedRecord = openSyncedTexts(warning, storage)
  const synced = syncedRecord.value ?? {}
  const unread = new Set<StoreAddress>()
  const readAtStart = (address: StoreAddress): { local: string | null } | null => {
    if (unread.has(address)) return null
    try {
      return { local: storedText(storage, address) }
    } catch {
      unread.add(address)
      warning.reportUnread(address)
      return null
    }
  }
  for (const address of STORE_ADDRESSES) {
    const local = readAtStart(address)?.local ?? null
    if (local !== null && !meta.pending.includes(address) && changedSince(synced, address, meta.revs[address], local)) meta.pending = [...meta.pending, address]
  }
  const conflicts = new Set<StoreAddress>()
  const refused = new Set<StoreAddress>()
  const listeners = new Set<() => void>()
  let status: SyncStatus = 'connected'
  let retry: ReturnType<typeof setTimeout> | undefined

  const saveMeta = () => {
    syncedRecord.save(synced)
    metaRecord.save(meta)
  }
  const inStep = (address: StoreAddress, rev: number, doc: string) => {
    meta.revs[address] = rev
    if (synced[address]?.rev !== rev) synced[address] = { rev, hash: hashText(doc) }
  }
  const forget = (address: StoreAddress) => {
    delete meta.revs[address]
    delete synced[address]
  }
  const setStatus = (next: SyncStatus) => {
    if (RANK[status] > RANK.offline && RANK[next] <= RANK[status]) return
    clearTimeout(retry)
    if (next === 'offline') retry = setTimeout(() => void flush(), retryMs)
    if (status === next) return
    status = next
    for (const listener of listeners) listener()
  }
  const fail = (error: unknown) => {
    console.error('Sync failed', error)
    setStatus(conflicts.size > 0 ? 'conflict' : 'failed')
  }
  const unpend = (address: StoreAddress) => {
    meta.pending = meta.pending.filter((pending) => pending !== address)
  }

  async function push(address: StoreAddress): Promise<SyncStatus> {
    const doc = storedText(storage, address)
    if (doc === null) {
      unpend(address)
      return 'connected'
    }
    const init = { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ doc, baseRev: meta.revs[address] ?? null } satisfies PutBody) }
    const answer = await requestJson(request, `${base}/${encodeURIComponent(address)}`, init, parsePutReply, pushTimeoutMs)
    if (answer.kind === 'conflict') conflicts.add(address)
    if (answer.kind === 'refused') refused.add(address)
    if (answer.kind !== 'ok') return answer.kind
    inStep(address, answer.body.rev, doc)
    if (storage.getItem(address) === doc) unpend(address)
    return 'connected'
  }

  async function pushPending() {
    const addresses = meta.pending.filter((pending) => !conflicts.has(pending) && !refused.has(pending) && !unread.has(pending))
    if (addresses.length === 0) {
      if (status === 'offline') setStatus((await fetchRemote()) ? 'connected' : 'offline')
      return
    }
    const outcomes: SyncStatus[] = []
    try {
      for (const address of addresses) outcomes.push(await push(address))
    } finally {
      saveMeta()
    }
    setStatus(worst(outcomes))
  }

  let queue = Promise.resolve()
  const flush = () => (queue = queue.then(pushPending).catch(fail))
  let timer: ReturnType<typeof setTimeout> | undefined
  const markPending = (address: StoreAddress) => {
    if (!meta.pending.includes(address)) {
      meta.pending = [...meta.pending, address]
      saveMeta()
    }
    clearTimeout(timer)
    timer = setTimeout(() => void flush(), debounceMs)
  }

  async function fetchRemote(): Promise<StoreList | null> {
    const held: StoreRevs = {}
    for (const address of STORE_ADDRESSES) if (!unread.has(address) && meta.revs[address] !== undefined && storedText(storage, address) !== null) held[address] = meta.revs[address]
    const have = formatHave(held)
    const url = have === '' ? base : `${base}?have=${encodeURIComponent(have)}`
    const answer = await requestJson(request, url, {}, (body) => parseStoreList(body, (address, rev) => (meta.revs[address] === rev ? storedText(storage, address) : null)), pullTimeoutMs)
    return answer.kind === 'ok' ? answer.body : null
  }

  const differs = (address: StoreAddress, text: string | null): boolean => {
    try {
      return storedText(storage, address) !== (text || null)
    } catch {
      return true
    }
  }

  const takeReport = (address: StoreAddress) => `${address}:take` as const

  function take(address: StoreAddress, local: string | null, server: Stored): boolean {
    if (local !== server.doc) {
      const unsent = local !== null && !isSyncedText(synced, address, meta.revs[address], local)
      if (unsent && !preserveCopy(storage, address, local, 'unsynced')) return false
      if (!saveItem(warning, storage, address, server.doc, takeReport(address))) return false
    }
    inStep(address, server.rev, server.doc)
    unpend(address)
    return true
  }

  const remote = await fetchRemote().catch((error: unknown) => {
    fail(error)
    return null
  })
  if (remote) {
    for (const address of STORE_ADDRESSES) {
      const read = readAtStart(address)
      if (read === null) continue
      const { local } = read
      const server = remote[address]
      if (local !== null && meta.pending.includes(address)) continue
      if (server) {
        if (!take(address, local, server)) {
          conflicts.add(address)
          warning.reportSave(takeReport(address), false)
        }
      } else if (local !== null) {
        forget(address)
        meta.pending = [...meta.pending, address]
      }
    }
    if (conflicts.size > 0) setStatus('conflict')
  } else {
    setStatus('offline')
  }
  saveMeta()
  if (remote) await flush()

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
      for (const address of conflicts) {
        unpend(address)
        forget(address)
      }
      saveMeta()
    },
  }
}
