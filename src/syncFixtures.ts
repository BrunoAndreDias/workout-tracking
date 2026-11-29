import { answerList, currentReply, decidePut, parsePut } from './domain/storeProtocol.ts'
import type { Stored } from './domain/storeProtocol.ts'

export function fakeServer(initial: Record<string, Stored> = {}) {
  const stores = new Map(Object.entries(initial))
  const server = {
    stores,
    pulls: [] as string[],
    up: true,
    fetch: async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
      if (!server.up) throw new TypeError('Failed to fetch')
      const [path, query] = String(url).split('?')
      server.pulls.push(String(url))
      if (!init?.method && path === '/api/stores') return Response.json(answerList(Object.fromEntries(stores), new URLSearchParams(query).get('have')))
      const key = decodeURIComponent(path.slice('/api/stores/'.length))
      const current = stores.get(key) ?? null
      if (!init?.method) return Response.json(currentReply(current))
      const body = parsePut(String(init.body))
      if (!body) return Response.json({ error: 'bad body' }, { status: 400 })
      const decision = decidePut(current, body.doc, body.baseRev)
      if (decision.outcome === 'conflict') return Response.json(currentReply(current), { status: 409 })
      stores.set(key, { doc: body.doc, rev: decision.rev })
      return Response.json({ rev: decision.rev })
    },
  }
  return server
}

export const hang = (_url: string | URL | Request, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal?.reason)))
