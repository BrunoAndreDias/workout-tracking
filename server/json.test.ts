import { createServer } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readBody, send, sendFailure } from './json.ts'

let close = () => {}
afterEach(() => {
  close()
  close = () => {}
})

async function listen(handler: (req: IncomingMessage, res: ServerResponse) => Promise<void> | void) {
  const server = createServer((req, res) => void handler(req, res))
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  close = () => server.close()
  const address = server.address()
  if (typeof address !== 'object' || address === null) throw new Error('The test server has no TCP port')
  const { port } = address
  return `http://127.0.0.1:${port}/`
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

  it('logs a failure and answers 500 when no reply has started', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const url = await listen((_req, res) => sendFailure(res, new Error('boom'), { error: 'internal' }))

    const reply = await fetch(url)

    expect(reply.status).toBe(500)
    expect(await reply.json()).toEqual({ error: 'internal' })
    expect(logged).toHaveBeenCalledWith('GET / failed', new Error('boom'))
  })

  it('ends a reply that had already started instead of leaving the browser waiting', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const url = await listen((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/plain' })
      res.write('partial')
      sendFailure(res, new Error('boom'), { error: 'internal' })
    })

    const reply = await fetch(url)

    expect(reply.status).toBe(200)
    expect(await reply.text()).toBe('partial')
  })
})
