import type { IncomingMessage, ServerResponse } from 'node:http'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'

const MIN_BYTES = 1024
const TEXT = /^(text\/|application\/(json|manifest\+json)|image\/svg)/

export function endCompressed(req: IncomingMessage, res: ServerResponse, status: number, headers: Record<string, string>, body: string | Buffer): void {
  const raw = typeof body === 'string' ? Buffer.from(body) : body
  const accepted = new Set((req.headers['accept-encoding'] ?? '').split(',').map((e) => e.split(';')[0].trim()))
  const encoding = raw.length < MIN_BYTES || !TEXT.test(headers['content-type'] ?? '') ? null : accepted.has('br') ? 'br' : accepted.has('gzip') ? 'gzip' : null
  if (!encoding) {
    res.writeHead(status, { ...headers, vary: 'accept-encoding' }).end(raw)
    return
  }
  const out = encoding === 'br' ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } }) : gzipSync(raw)
  res.writeHead(status, { ...headers, vary: 'accept-encoding', 'content-encoding': encoding }).end(out)
}
