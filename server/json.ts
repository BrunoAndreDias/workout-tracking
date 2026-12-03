import type { IncomingMessage, ServerResponse } from 'node:http'
import { endCompressed } from './compress.ts'

export type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<void> | void

export function send(res: ServerResponse, status: number, body: unknown): void {
  endCompressed(res.req, res, status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, JSON.stringify(body))
}

export function sendFailure(res: ServerResponse, error: unknown, body: unknown): void {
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
