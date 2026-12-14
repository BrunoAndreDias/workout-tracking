import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { endCompressed } from './compress.ts'
import { decodePath, listener, requestUrl } from './json.ts'
import type { Endpoint, Listener } from './json.ts'
import { htmlPolicy, isTrustedHost, SECURITY_HEADERS } from './securityHeaders.ts'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
}

export const CROSS_ORIGIN_ISOLATION = { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' }

const isMissing = (e: unknown) => e instanceof Error && 'code' in e && typeof e.code === 'string' && ['ENOENT', 'EISDIR', 'ENOTDIR'].includes(e.code)

export function staticHandler(distDir: string, api: Endpoint): Listener {
  return listener(async (req, res) => {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.setHeader(name, value)
    if (!isTrustedHost(req.headers.host)) {
      res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' }).end('O Treino não responde a este nome de servidor.')
      return
    }
    const url = requestUrl(req)
    const pathname = url && decodePath(url.pathname)
    if (!url || pathname === null) {
      res.writeHead(400).end()
      return
    }
    if (pathname.startsWith('/api/')) return api(req, res, url)
    const path = normalize(join(distDir, pathname === '/' ? 'index.html' : pathname))
    if (!path.startsWith(distDir)) {
      res.writeHead(404).end()
      return
    }
    try {
      const body = await readFile(path)
      const headers: Record<string, string> = { ...CROSS_ORIGIN_ISOLATION, 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }
      if (pathname.startsWith('/assets/')) headers['cache-control'] = 'public, max-age=31536000, immutable'
      if (extname(path) === '.html') headers['content-security-policy'] = htmlPolicy(body.toString('utf8'))
      endCompressed(req, res, 200, headers, body)
    } catch (e) {
      if (isMissing(e)) {
        res.writeHead(404).end()
        return
      }
      console.error(`Could not serve ${pathname}`, e)
      if (!res.headersSent) res.writeHead(500)
      res.end()
    }
  })
}
