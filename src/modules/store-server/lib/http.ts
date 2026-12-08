import { requestJson } from '../../../requestJson.ts'
import { formatHave, parsePutReply, putBody, readListReply, storePath } from './protocol.ts'
import type { StoreServer } from './outcomes.ts'

interface HttpOptions {
  readonly fetch: typeof fetch
  readonly origin?: string
  readonly listTimeoutMs?: number
  readonly saveTimeoutMs?: number
}

const STORE_TIMEOUTS = { listTimeoutMs: 4000, saveTimeoutMs: 20_000 } as const

export function httpStoreServer({ fetch: request, origin = '', listTimeoutMs = STORE_TIMEOUTS.listTimeoutMs, saveTimeoutMs = STORE_TIMEOUTS.saveTimeoutMs }: HttpOptions): StoreServer {
  const url = (path: string) => (origin === '' ? path : new URL(path, origin).href)
  return {
    async list(held) {
      const have = formatHave(held)
      const path = have === '' ? storePath() : `${storePath()}?have=${encodeURIComponent(have)}`
      const answer = await requestJson(request, url(path), {}, (body) => readListReply(body, held), listTimeoutMs)
      switch (answer.kind) {
        case 'ok':
          return { kind: 'ok', stores: answer.body }
        case 'offline':
          return { kind: 'offline' }
        case 'conflict':
        case 'refused':
        case 'broken':
          return { kind: 'broken', status: answer.status, body: answer.body }
      }
    },
    async save(address, doc, baseRev) {
      const init = { method: 'PUT', headers: { 'content-type': 'application/json' }, body: putBody(doc, baseRev) }
      const answer = await requestJson(request, url(storePath(address)), init, parsePutReply, saveTimeoutMs)
      switch (answer.kind) {
        case 'ok':
          return { kind: 'ok', rev: answer.body.rev }
        case 'conflict':
        case 'refused':
        case 'offline':
          return { kind: answer.kind }
        case 'broken':
          return { kind: 'broken', status: answer.status, body: answer.body }
      }
    },
  }
}
