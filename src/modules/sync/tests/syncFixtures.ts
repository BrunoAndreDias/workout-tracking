import { answerList, currentReply, decidePut, parsePut } from '../../../storeProtocol.ts'
import type { Stored } from '../../../storeProtocol.ts'

export function fakeServer(initial: Record<string, Stored> = {}) {
  const stores = new Map(Object.entries(initial))
  const pulls: string[] = []
  const puts: string[] = []
  const server = {
    stores,
    pulls,
    puts,
    up: true,
    answerPut: (_key: string): Response | null => null,
    answerList: (): Response | null => null,
    fetch: async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
      if (!server.up) throw new TypeError('Failed to fetch')
      const [path, query] = String(url).split('?')
      server.pulls.push(String(url))
      if (!init?.method && path === '/api/stores') return server.answerList() ?? Response.json(answerList(Object.fromEntries(stores), new URLSearchParams(query).get('have')))
      const key = decodeURIComponent(path.slice('/api/stores/'.length))
      const current = stores.get(key) ?? null
      if (!init?.method) return Response.json(currentReply(current))
      server.puts.push(key)
      const answer = server.answerPut(key)
      if (answer) return answer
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

function replyThatThrows(error: Error): Response {
  const reply = Response.json({})
  Object.defineProperty(reply, 'status', {
    get: () => {
      throw error
    },
  })
  return reply
}

export function throwOnNextPut(server: ReturnType<typeof fakeServer>, address: string): Error {
  const error = new Error('a reply whose status throws')
  const answer = server.answerPut
  server.answerPut = (key) => {
    if (key !== address) return answer(key)
    server.answerPut = answer
    return replyThatThrows(error)
  }
  return error
}

export function throwOnNextList(server: ReturnType<typeof fakeServer>): Error {
  const error = new Error('a reply whose status throws')
  const answer = server.answerList
  server.answerList = () => {
    server.answerList = answer
    return replyThatThrows(error)
  }
  return error
}
