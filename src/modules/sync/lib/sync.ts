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

type SyncStatus = 'connected' | 'offline' | 'broken' | 'conflict' | 'refused' | 'failed'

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

interface SyncTimings {
  readonly debounceMs: number
  readonly retryMs: number
  readonly brokenRetryMs: number
  readonly pullTimeoutMs: number
  readonly pushTimeoutMs: number
}

export const SYNC_TIMINGS: SyncTimings = { debounceMs: 300, retryMs: 15_000, brokenRetryMs: 60_000, pullTimeoutMs: 4000, pushTimeoutMs: 20_000 }

interface SyncOptions extends SyncTimings {
  readonly storage: BrowserStorage
  readonly warning: StorageReport
  readonly fetch: typeof fetch
}

const RANK: Record<SyncStatus, number> = { connected: 0, offline: 1, broken: 2, refused: 3, failed: 4, conflict: 5 }

const worst = (statuses: readonly SyncStatus[]): SyncStatus => statuses.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), 'connected')

const STORES_PATH = '/api/stores'

type StoreRead = { readonly kind: 'read'; readonly text: string | null } | { readonly kind: 'unread' }

const UNREAD: StoreRead = { kind: 'unread' }

export type StoreAccess = { readonly kind: 'synced'; readonly sync: Sync } | { readonly kind: 'readOnly' } | { readonly kind: 'serverDown' } | { readonly kind: 'serverBroken' }

type ServerCopy = { readonly kind: 'read'; readonly storage: BrowserStorage } | { readonly kind: 'unreachable' } | { readonly kind: 'broken'; readonly status: number }

export async function readServerCopy(request: typeof fetch, timeoutMs: number): Promise<ServerCopy> {
  const answer = await requestJson(request, STORES_PATH, {}, (body) => parseStoreList(body, () => null), timeoutMs)
  if (answer.kind === 'offline') return { kind: 'unreachable' }
  if (answer.kind !== 'ok') return { kind: 'broken', status: answer.status }
  const storage = memoryStorage()
  for (const [address, stored] of Object.entries(answer.body)) storage.setItem(address, stored.doc)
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
  const meta: SyncMeta = { revs: {}, pending: pending.filter(isStoreAddress) }
  for (const [address, rev] of Object.entries(revs)) if (isStoreAddress(address) && isRev(rev)) meta.revs[address] = rev
  return meta
}

export async function startSync({ storage, warning, fetch: request, debounceMs, retryMs, brokenRetryMs, pullTimeoutMs, pushTimeoutMs }: SyncOptions): Promise<Sync> {
  const metaRecord = openDeviceRecord(warning, storage, DEVICE_ADDRESS.sync, parseMeta, (value) => JSON.stringify({ version: META_VERSION, ...value }))
  const meta = metaRecord.value ?? emptyMeta()
  const syncedRecord = openSyncedTexts(warning, storage)
  const synced = syncedRecord.value ?? {}
  const unread = new Set<StoreAddress>()
  const readOrReport = (address: StoreAddress): StoreRead => {
    if (unread.has(address)) return UNREAD
    try {
      return { kind: 'read', text: storedText(storage, address) }
    } catch {
      unread.add(address)
      warning.reportUnread(address)
      return UNREAD
    }
  }
  const readText = (address: StoreAddress): string | null => {
    const read = readOrReport(address)
    return read.kind === 'read' ? read.text : null
  }
  for (const address of STORE_ADDRESSES) {
    const local = readText(address)
    if (local !== null && !meta.pending.includes(address) && changedSince(synced, address, meta.revs[address], local)) meta.pending = [...meta.pending, address]
  }
  const conflicts = new Set<StoreAddress>()
  const refused = new Set<StoreAddress>()
  const listeners = new Set<() => void>()
  let status: SyncStatus = 'connected'
  let retry: ReturnType<typeof setTimeout> | undefined
  let brokenLogged = false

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
    if (RANK[next] < RANK.broken) brokenLogged = false
    if (RANK[status] > RANK.broken && RANK[next] <= RANK[status]) return
    clearTimeout(retry)
    if (next === 'offline') retry = setTimeout(() => void flush(), retryMs)
    if (next === 'broken') retry = setTimeout(() => void flush(), brokenRetryMs)
    if (status === next) return
    status = next
    for (const listener of listeners) listener()
  }
  const fail = (error: unknown) => {
    console.error('Sync failed', error)
    setStatus(conflicts.size > 0 ? 'conflict' : 'failed')
  }
  const logBroken = (answer: { readonly status: number; readonly body: unknown }): 'broken' => {
    if (!brokenLogged) console.error('Sync: the server answered with an error', answer.status, answer.body)
    brokenLogged = true
    return 'broken'
  }
  const unpend = (address: StoreAddress) => {
    meta.pending = meta.pending.filter((pending) => pending !== address)
  }

  async function push(address: StoreAddress): Promise<SyncStatus> {
    const read = readOrReport(address)
    if (read.kind === 'unread') return 'connected'
    const doc = read.text
    if (doc === null) {
      unpend(address)
      return 'connected'
    }
    const init = { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ doc, baseRev: meta.revs[address] ?? null } satisfies PutBody) }
    const answer = await requestJson(request, `${STORES_PATH}/${encodeURIComponent(address)}`, init, parsePutReply, pushTimeoutMs)
    if (answer.kind === 'conflict') conflicts.add(address)
    if (answer.kind === 'refused') refused.add(address)
    if (answer.kind === 'broken') return logBroken(answer)
    if (answer.kind !== 'ok') return answer.kind
    inStep(address, answer.body.rev, doc)
    if (readText(address) === doc) unpend(address)
    return 'connected'
  }

  async function pushPending() {
    const addresses = meta.pending.filter((pending) => !conflicts.has(pending) && !refused.has(pending) && !unread.has(pending))
    if (addresses.length === 0) {
      if (status === 'offline' || status === 'broken') {
        const remote = await fetchRemote()
        setStatus(remote.kind === 'list' ? 'connected' : remote.kind)
      }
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

  async function fetchRemote(): Promise<{ readonly kind: 'list'; readonly list: StoreList } | { readonly kind: 'offline' | 'broken' }> {
    const held: StoreRevs = {}
    for (const address of STORE_ADDRESSES) if (meta.revs[address] !== undefined && readText(address) !== null) held[address] = meta.revs[address]
    const have = formatHave(held)
    const url = have === '' ? STORES_PATH : `${STORES_PATH}?have=${encodeURIComponent(have)}`
    const answer = await requestJson(request, url, {}, (body) => parseStoreList(body, (address, rev) => (meta.revs[address] === rev ? readText(address) : null)), pullTimeoutMs)
    switch (answer.kind) {
      case 'ok':
        return { kind: 'list', list: answer.body }
      case 'offline':
        return { kind: 'offline' }
      case 'conflict':
      case 'refused':
      case 'broken':
        return { kind: logBroken(answer) }
    }
  }

  const differs = (address: StoreAddress, text: string | null): boolean => {
    const read = readOrReport(address)
    return read.kind === 'unread' || read.text !== (text || null)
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

  const fetched = await fetchRemote().catch((error: unknown) => {
    fail(error)
    return null
  })
  if (fetched?.kind === 'list') {
    const remote = fetched.list
    for (const address of STORE_ADDRESSES) {
      const read = readOrReport(address)
      if (read.kind === 'unread') continue
      const local = read.text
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
  } else if (fetched) {
    setStatus(fetched.kind)
  }
  saveMeta()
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
      for (const address of conflicts) {
        unpend(address)
        forget(address)
      }
      saveMeta()
    },
  }
}
