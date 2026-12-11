import { isStoreAddress } from '../../../storage/addresses.ts'
import type { StoreAddress } from '../../../storage/addresses.ts'
import { answerList, decidePut, parsePut, putBody, readListReply } from '../protocol.ts'
import type { Stored, StoreList, StoreRevs } from '../protocol.ts'
import type { ListOutcome, SaveOutcome, StoreServer } from '../outcomes.ts'

export interface MemoryStoreServer extends StoreServer {
  readonly stores: ReadonlyMap<StoreAddress, Stored>
  readonly lists: StoreRevs[]
  readonly saves: StoreAddress[]
  down: boolean
  broken: boolean
  readonly refused: Set<StoreAddress>
  readonly brokenStores: Set<StoreAddress>
  readonly throwOnNextList: () => Error
  readonly throwOnNextSave: (address: StoreAddress) => Error
  readonly saveAsAnotherDevice: (address: StoreAddress, doc: string) => void
}

const SERVER_ERROR = { kind: 'broken', status: 500, body: null } as const

export function memoryStoreServer(initial: StoreList): MemoryStoreServer {
  const stores = new Map<StoreAddress, Stored>()
  for (const [address, stored] of Object.entries(initial)) if (isStoreAddress(address) && stored) stores.set(address, stored)
  let listThrows: Error | null = null
  const saveThrows = new Map<StoreAddress, Error>()

  const server: MemoryStoreServer = {
    stores,
    lists: [],
    saves: [],
    down: false,
    broken: false,
    refused: new Set(),
    brokenStores: new Set(),
    throwOnNextList() {
      listThrows = new Error('the next list throws')
      return listThrows
    },
    throwOnNextSave(address) {
      const error = new Error(`the next save of ${address} throws`)
      saveThrows.set(address, error)
      return error
    },
    saveAsAnotherDevice(address, doc) {
      const current = stores.get(address) ?? null
      const decision = decidePut(current, doc, current?.rev ?? null)
      if (decision.outcome !== 'conflict') stores.set(address, { doc, rev: decision.rev })
    },
    async list(held): Promise<ListOutcome> {
      if (server.down) return { kind: 'offline' }
      server.lists.push({ ...held })
      const error = listThrows
      listThrows = null
      if (error) throw error
      if (server.broken) return SERVER_ERROR
      const listing = readListReply(answerList(Object.fromEntries(stores), held), held)
      return listing ? { kind: 'ok', stores: listing } : SERVER_ERROR
    },
    async save(address, doc, baseRev): Promise<SaveOutcome> {
      if (server.down) return { kind: 'offline' }
      server.saves.push(address)
      const error = saveThrows.get(address)
      saveThrows.delete(address)
      if (error) throw error
      if (server.refused.has(address)) return { kind: 'refused' }
      if (server.broken || server.brokenStores.has(address)) return SERVER_ERROR
      const body = parsePut(putBody(doc, baseRev))
      if (!body) return { kind: 'refused' }
      const decision = decidePut(stores.get(address) ?? null, body.doc, body.baseRev)
      if (decision.outcome === 'conflict') return { kind: 'conflict' }
      stores.set(address, { doc: body.doc, rev: decision.rev })
      return { kind: 'ok', rev: decision.rev }
    },
  }
  return server
}
