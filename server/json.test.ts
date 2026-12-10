import { createServer, request } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { asHandler, decodePath, endpoint, listener, readBody, send } from './json.ts'
import { listenOnFreePort } from './tests/listen.ts'

let close = () => {}
afterEach(() => {
  close()
  close = () => {}
})

async function listen(handler: (req: IncomingMessage, res: ServerResponse) => Promise<void> | void) {
  const server = createServer(listener(async (req, res) => handler(req, res)))
  const url = await listenOnFreePort(server)
  close = () => server.close()
  return url.href
}

describe('server replies', () => {
  it('sends JSON that the browser never caches', async () => {
    const url = await listen((_req, res) => send(res, 201, { ok: true }))

    const reply = await fetch(url)

    expect(reply.status).toBe(201)
    expect(reply.headers.get('content-type')).toBe('application/json; charset=utf-8')
    expect(reply.headers.get('cache-control')).toBe('no-store')
    expect(await reply.json()).toEqual({ ok: true })
  })

  it('reads a body within the limit and answers a body past it after reading it to its end', async () => {
    const url = await listen(async (req, res) => {
      const text = await readBody(req, 10)
      send(res, text === null ? 413 : 200, { text })
    })

    const small = await fetch(url, { method: 'POST', body: '0123456789' })
    const large = await fetch(url, { method: 'POST', body: 'x'.repeat(1024 * 1024) })

    expect(await small.json()).toEqual({ text: '0123456789' })
    expect(large.status).toBe(413)
    expect(await large.json()).toEqual({ text: null })
  })

  it('hands an endpoint its parsed URL', async () => {
    const url = await listen(asHandler(endpoint({ error: 'internal' }, (_req, res, at) => send(res, 200, { path: at.pathname, have: at.searchParams.get('have') }))))

    expect(await (await fetch(`${url}api/stores?have=3`)).json()).toEqual({ path: '/api/stores', have: '3' })
  })

  it("logs an endpoint's throw and answers 500 with the endpoint's failure body", async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const url = await listen(
      asHandler(
        endpoint({ error: 'O servidor falhou.' }, async () => {
          throw new Error('boom')
        }),
      ),
    )

    const reply = await fetch(url)

    expect(reply.status).toBe(500)
    expect(await reply.json()).toEqual({ error: 'O servidor falhou.' })
    expect(logged).toHaveBeenCalledWith('GET / failed', new Error('boom'))
  })

  it('ends a reply that had already started instead of leaving the browser waiting', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const url = await listen(
      asHandler(
        endpoint({ error: 'internal' }, (_req, res) => {
          res.writeHead(200, { 'content-type': 'text/plain' })
          res.write('partial')
          throw new Error('boom')
        }),
      ),
    )

    const reply = await fetch(url)

    expect(reply.status).toBe(200)
    expect(await reply.text()).toBe('partial')
  })
})

describe('listener', () => {
  it('logs a handler that rejects and answers 500 instead of leaving the rejection unhandled', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const url = await listen(async () => {
      throw new Error('boom')
    })

    const reply = await fetch(url)

    expect(reply.status).toBe(500)
    expect(await reply.json()).toEqual({ error: 'internal' })
    expect(logged).toHaveBeenCalledWith('GET / failed', new Error('boom'))
  })
})

describe('asHandler', () => {
  it('answers 400 to a URL that cannot be parsed', async () => {
    const url = await listen(asHandler(endpoint({ error: 'internal' }, (_req, res) => send(res, 200, {}))))
    const { port } = new URL(url)

    const status = await new Promise<number>((resolve, reject) => request({ host: '127.0.0.1', port, path: '//[' }, (res) => resolve(res.statusCode ?? 0)).on('error', reject).end())

    expect(status).toBe(400)
  })
})

describe('decodePath', () => {
  it('decodes a path and gives null for a bad % escape', () => {
    expect(decodePath('/a%20b')).toBe('/a b')
    expect(decodePath('/%E0')).toBeNull()
  })
})
