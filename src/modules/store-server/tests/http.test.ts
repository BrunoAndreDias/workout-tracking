import { describe, expect, it } from 'vitest'
import { httpStoreServer, STORE_TIMEOUTS, storePath, STORES_PATH } from '../storeServer.ts'
import { down, hang } from '../../../requestFixtures.ts'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../../storage/addresses.ts'

const PLANS = STORE_ADDRESS.workoutPlans

const http = (options: Partial<Parameters<typeof httpStoreServer>[0]> & { fetch: typeof fetch }) => httpStoreServer({ origin: null, ...STORE_TIMEOUTS, ...options })
const EXERCISES = STORE_ADDRESS.exercises

function recording(response: () => Response) {
  const requests: { url: string; init: RequestInit | undefined }[] = []
  const request = (url: string | URL | Request, init?: RequestInit) => {
    requests.push({ url: String(url), init })
    return Promise.resolve(response())
  }
  return { requests, server: http({ fetch: request }) }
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

const over = (reply: () => Response) => http({ fetch: () => Promise.resolve(reply()) })

describe('the real Store server, listing', () => {
  it('asks for every store when it holds none, and names the revs it holds otherwise', async () => {
    const { requests, server } = recording(() => Response.json({}))
    await server.list({})
    await server.list({ [PLANS]: 4, [EXERCISES]: 12 })
    expect(requests.map((r) => r.url)).toEqual(['/api/stores', `/api/stores?have=${encodeURIComponent(`${PLANS}:4,${EXERCISES}:12`)}`])
  })

  it('asks the server at the address it was given', async () => {
    const urls: string[] = []
    const server = http({ fetch: (url) => (urls.push(String(url)), Promise.resolve(Response.json({}))), origin: 'http://127.0.0.1:5190/#treino' })
    await server.list({})
    await server.save(PLANS, '{}', null)
    expect(urls).toEqual(['http://127.0.0.1:5190/api/stores', `http://127.0.0.1:5190/api/stores/${encodeURIComponent(PLANS)}`])
  })

  it('gives each store as its doc, or as unchanged at a rev it holds', async () => {
    const server = over(() => Response.json({ [PLANS]: { rev: 4 }, [EXERCISES]: { doc: '{"e":1}', rev: 2 } }))
    expect(await server.list({ [PLANS]: 4 })).toEqual({ kind: 'ok', stores: { [PLANS]: { kind: 'unchanged', rev: 4 }, [EXERCISES]: { kind: 'doc', doc: '{"e":1}', rev: 2 } } })
  })

  it('drops an unchanged store at a rev it does not hold, an unknown key, a bad rev and a non-string doc', async () => {
    const reply = { [PLANS]: { rev: 3 }, [DEVICE_ADDRESS.theme]: { doc: 'dark', rev: 1 }, [EXERCISES]: { doc: null, rev: 1 }, [STORE_ADDRESS.equipment]: { doc: '{}', rev: 0 }, [STORE_ADDRESS.workoutSessions]: { doc: '{}', rev: 1.5 } }
    expect(await over(() => Response.json(reply)).list({ [PLANS]: 4 })).toEqual({ kind: 'ok', stores: {} })
  })

  it('calls a list that is not an object, an HTML page, a 4xx, a 409 or a 5xx broken, with the status', async () => {
    const statuses = []
    for (const reply of [() => Response.json(['newer']), () => new Response('<html>'), () => new Response(null, { status: 400 }), () => new Response(null, { status: 409 }), () => new Response('busy', { status: 503 })]) {
      const answer = await over(reply).list({})
      statuses.push(answer.kind === 'broken' ? answer.status : answer.kind)
    }
    expect(statuses).toEqual([200, 200, 400, 409, 503])
  })

  it('is offline when the server is unreachable or does not answer in time', async () => {
    expect(await http({ fetch: down }).list({})).toEqual({ kind: 'offline' })
    expect(await http({ fetch: hang, listTimeoutMs: 10 }).list({})).toEqual({ kind: 'offline' })
  })

  it('lets a reply whose status throws reach the caller', async () => {
    const error = new Error('a reply whose status throws')
    await expect(over(() => replyThatThrows(error)).list({})).rejects.toBe(error)
  })
})

describe('the real Store server, saving', () => {
  it('puts the doc and its base rev at the store’s own address, and gives the new rev', async () => {
    const { requests, server } = recording(() => Response.json({ rev: 3 }))
    expect(await server.save(PLANS, '{"a":1}', 2)).toEqual({ kind: 'ok', rev: 3 })
    expect(requests[0].url).toBe(`/api/stores/${encodeURIComponent(PLANS)}`)
    expect(requests[0].init?.method).toBe('PUT')
    expect(JSON.parse(String(requests[0].init?.body))).toEqual({ doc: '{"a":1}', baseRev: 2 })
  })

  it('names a 409 a conflict, and a 413 or another 4xx refused', async () => {
    expect(await over(() => Response.json({ doc: '{}', rev: 2 }, { status: 409 })).save(PLANS, '{}', 1)).toEqual({ kind: 'conflict' })
    expect(await over(() => Response.json({ error: 'body over' }, { status: 413 })).save(PLANS, '{}', 1)).toEqual({ kind: 'refused' })
    expect(await over(() => Response.json({ error: 'no' }, { status: 400 })).save(PLANS, '{}', 1)).toEqual({ kind: 'refused' })
  })

  it('calls a 503, an HTML page and a 200 without a valid rev broken, with the status', async () => {
    expect(await over(() => new Response('busy', { status: 503 })).save(PLANS, '{}', 1)).toEqual({ kind: 'broken', status: 503, body: null })
    expect(await over(() => new Response('<html>')).save(PLANS, '{}', 1)).toEqual({ kind: 'broken', status: 200, body: null })
    for (const bad of [{ rev: -1 }, { rev: 1.5 }, { rev: '2' }, {}, null]) expect(await over(() => Response.json(bad)).save(PLANS, '{}', 1)).toEqual({ kind: 'broken', status: 200, body: null })
  })

  it('is offline when the server is unreachable or does not answer in time', async () => {
    expect(await http({ fetch: down }).save(PLANS, '{}', null)).toEqual({ kind: 'offline' })
    expect(await http({ fetch: hang, saveTimeoutMs: 10 }).save(PLANS, '{}', null)).toEqual({ kind: 'offline' })
  })

  it('lets a reply whose status throws reach the caller', async () => {
    const error = new Error('a reply whose status throws')
    await expect(over(() => replyThatThrows(error)).save(PLANS, '{}', null)).rejects.toBe(error)
  })
})

describe('storePath', () => {
  it('is the list’s path, or one store’s with its address escaped', () => {
    expect(STORES_PATH).toBe('/api/stores')
    expect(storePath(PLANS)).toBe(`/api/stores/${encodeURIComponent(PLANS)}`)
  })
})
