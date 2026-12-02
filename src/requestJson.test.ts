import { describe, expect, it } from 'vitest'
import { requestJson } from './requestJson.ts'
import { hang } from './syncFixtures.ts'

const readNumber = (body: unknown) => (typeof body === 'number' ? body : null)
const answering = (response: Response) => () => Promise.resolve(response)

describe('requestJson', () => {
  it('gives the checked body of a 2xx with its status', async () => {
    expect(await requestJson(answering(Response.json(7, { status: 201 })), '/x', {}, readNumber, 1000)).toEqual({ kind: 'ok', status: 201, body: 7 })
  })

  it('calls a 2xx whose body the check rejects, or that is not JSON, offline with its status', async () => {
    expect(await requestJson(answering(Response.json('seven')), '/x', {}, readNumber, 1000)).toEqual({ kind: 'offline', status: 200, body: null })
    expect(await requestJson(answering(new Response('<html>')), '/x', {}, readNumber, 1000)).toEqual({ kind: 'offline', status: 200, body: null })
  })

  it('sorts a 409, another 4xx and a 5xx, and keeps the checked body of each', async () => {
    expect(await requestJson(answering(Response.json(1, { status: 409 })), '/x', {}, readNumber, 1000)).toEqual({ kind: 'conflict', status: 409, body: 1 })
    expect(await requestJson(answering(Response.json(2, { status: 400 })), '/x', {}, readNumber, 1000)).toEqual({ kind: 'refused', status: 400, body: 2 })
    expect(await requestJson(answering(Response.json(3, { status: 502 })), '/x', {}, readNumber, 1000)).toEqual({ kind: 'offline', status: 502, body: 3 })
  })

  it('keeps the status of a failed reply that is not JSON', async () => {
    expect(await requestJson(answering(new Response('<html>', { status: 403 })), '/x', {}, readNumber, 1000)).toEqual({ kind: 'refused', status: 403, body: null })
    expect(await requestJson(answering(new Response('<html>', { status: 502 })), '/x', {}, readNumber, 1000)).toEqual({ kind: 'offline', status: 502, body: null })
  })

  it('calls a request that never reached the server unreachable', async () => {
    const down = () => Promise.reject(new TypeError('Failed to fetch'))
    expect(await requestJson(down, '/x', {}, readNumber, 1000)).toEqual({ kind: 'offline', status: 'unreachable', body: null })
  })

  it('gives up on a server that never answers after the timeout', async () => {
    expect(await requestJson(hang, '/x', {}, readNumber, 20)).toEqual({ kind: 'offline', status: 'timeout', body: null })
  })

  it('gives up on a 2xx whose body stops arriving after the timeout, and still sorts a failed one by status', async () => {
    const stalls = (status: number) => (_url: string | URL | Request, init?: RequestInit) => {
      const body = new ReadableStream({ start: (stream) => init?.signal?.addEventListener('abort', () => stream.error(init.signal?.reason)) })
      return Promise.resolve(new Response(body, { status }))
    }
    expect(await requestJson(stalls(201), '/x', {}, readNumber, 20)).toEqual({ kind: 'offline', status: 'timeout', body: null })
    expect(await requestJson(stalls(409), '/x', {}, readNumber, 20)).toEqual({ kind: 'conflict', status: 409, body: null })
  })

  it('lets a check that throws reach the caller', async () => {
    const broken = () => {
      throw new Error('bug')
    }
    await expect(requestJson(answering(Response.json(1)), '/x', {}, broken, 1000)).rejects.toThrow('bug')
  })
})
