import type { IncomingMessage, ServerResponse } from 'node:http'
import { endCompressed } from './compress.ts'

export type Listener = (req: IncomingMessage, res: ServerResponse) => void

export type Endpoint = (req: IncomingMessage, res: ServerResponse, url: URL) => Promise<void>

export const requestUrl = (req: IncomingMessage): URL | null => URL.parse(req.url ?? '/', 'http://localhost')

export const listener =
  (handle: (req: IncomingMessage, res: ServerResponse) => Promise<void>): Listener =>
  (req, res) => {
    handle(req, res).catch((e: unknown) => sendFailure(res, e, { error: 'internal' }))
  }

export const asHandler = (api: Endpoint): Listener =>
  listener(async (req, res) => {
    const url = requestUrl(req)
    return url ? api(req, res, url) : send(res, 400, { error: 'bad url' })
  })

export function decodePath(raw: string): string | null {
  try {
    return decodeURIComponent(raw)
  } catch {
    return null
  }
}

export function endpoint(failureBody: unknown, handle: (req: IncomingMessage, res: ServerResponse, url: URL) => Promise<void> | void): Endpoint {
  return async (req, res, url) => {
    try {
      await handle(req, res, url)
    } catch (e) {
      sendFailure(res, e, failureBody)
    }
  }
}

export function send(res: ServerResponse, status: number, body: unknown): void {
  endCompressed(res.req, res, status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, JSON.stringify(body))
}

function sendFailure(res: ServerResponse, error: unknown, body: unknown): void {
  console.error(`${res.req.method} ${res.req.url} failed`, error)
  if (!res.headersSent) send(res, 500, body)
  else res.end()
}

export async function readBody(req: IncomingMessage, maxBytes: number): Promise<string | null> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    if (!Buffer.isBuffer(chunk)) throw new Error('Request body chunk is not a Buffer')
    size += chunk.length
    if (size <= maxBytes) chunks.push(chunk)
  }
  return size > maxBytes ? null : Buffer.concat(chunks).toString('utf8')
}
