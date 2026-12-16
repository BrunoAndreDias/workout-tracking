import type { IncomingMessage, ServerResponse } from 'node:http'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'

const MIN_BYTES = 1024
const TEXT = /^(text\/|application\/(json|manifest\+json)|image\/svg)/
const LIVE_BROTLI_QUALITY = 4

export const acceptsBrotli = (req: IncomingMessage): boolean => acceptedEncodings(req).has('br')

const acceptedEncodings = (req: IncomingMessage): Set<string> => new Set((req.headers['accept-encoding'] ?? '').split(',').map((e) => e.split(';')[0].trim()))

export function endCompressed(req: IncomingMessage, res: ServerResponse, status: number, headers: Record<string, string>, body: string | Buffer): void {
  const raw = typeof body === 'string' ? Buffer.from(body) : body
  const accepted = acceptedEncodings(req)
  const encoding = raw.length < MIN_BYTES || !TEXT.test(headers['content-type'] ?? '') ? null : accepted.has('br') ? 'br' : accepted.has('gzip') ? 'gzip' : null
  if (!encoding) {
    res.writeHead(status, { ...headers, vary: 'accept-encoding' }).end(raw)
    return
  }
  const out = encoding === 'br' ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: LIVE_BROTLI_QUALITY } }) : gzipSync(raw)
  res.writeHead(status, { ...headers, vary: 'accept-encoding', 'content-encoding': encoding }).end(out)
}

export function endBrotli(res: ServerResponse, headers: Record<string, string>, brotli: Buffer): void {
  res.writeHead(200, { ...headers, vary: 'accept-encoding', 'content-encoding': 'br' }).end(brotli)
}
