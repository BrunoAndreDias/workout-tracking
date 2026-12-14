import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { staticHandler } from './static.ts'
import { listenOnFreePort } from './tests/listen.ts'

let close = () => {}
const dirs: string[] = []
afterEach(() => {
  close()
  close = () => {}
  dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true }))
})

async function serve() {
  const root = mkdtempSync(join(tmpdir(), 'workout-static-'))
  dirs.push(root)
  const dist = join(root, 'dist/')
  mkdirSync(join(dist, 'assets'), { recursive: true })
  writeFileSync(join(root, 'package.json'), '{"secret":true}')
  writeFileSync(join(dist, 'index.html'), '<p>Treino</p>')
  writeFileSync(join(dist, 'assets', 'index-abc123.js'), 'export {}')
  const server = createServer(staticHandler(dist, async (_req, res) => void res.writeHead(204).end()))
  const { port } = await listenOnFreePort(server)
  close = () => server.close()
  return (path: string, headers: Record<string, string> = {}) =>
    new Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: string }>((resolve, reject) => {
      request({ host: '127.0.0.1', port, path, headers }, (res) => {
        let body = ''
        res.setEncoding('utf8')
        res.on('data', (chunk: string) => (body += chunk))
        res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }))
      })
        .on('error', reject)
        .end()
    })
}

describe('static files', () => {
  it('serves index.html at the root and passes /api/ to the store API', async () => {
    const get = await serve()
    expect(await get('/')).toMatchObject({ status: 200, body: '<p>Treino</p>', headers: { 'content-type': 'text/html; charset=utf-8' } })
    expect((await get('/api/stores')).status).toBe(204)
  })

  it('refuses a path that climbs out of dist', async () => {
    const get = await serve()
    expect(await get('/../package.json')).toMatchObject({ status: 404, body: '' })
    expect(await get('/..%2Fpackage.json')).toMatchObject({ status: 404, body: '' })
  })

  it('answers 400 to a URL that cannot be parsed', async () => {
    const get = await serve()
    expect((await get('//[')).status).toBe(400)
  })

  it('answers 400 to a path that cannot be decoded', async () => {
    const get = await serve()
    expect((await get('/%E0')).status).toBe(400)
  })

  it('answers 404 for a missing file', async () => {
    const get = await serve()
    expect((await get('/nope.js')).status).toBe(404)
  })

  it('caches files under /assets/ for good, since each build names them by content hash', async () => {
    const get = await serve()
    expect((await get('/assets/index-abc123.js')).headers['cache-control']).toBe('public, max-age=31536000, immutable')
    expect((await get('/')).headers['cache-control']).toBeUndefined()
  })

  it('isolates the page from other origins, so dictation can run on several threads', async () => {
    const get = await serve()
    for (const path of ['/', '/assets/index-abc123.js']) {
      expect((await get(path)).headers).toMatchObject({ 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' })
    }
  })

  it('sends the security headers on pages, assets and API replies', async () => {
    const get = await serve()
    for (const path of ['/', '/assets/index-abc123.js', '/api/stores', '/nope.js']) {
      const { headers } = await get(path)
      expect(headers).toMatchObject({ 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' })
      expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")
    }
  })

  it('refuses a request named for another site, as a DNS-rebinding page would send', async () => {
    const get = await serve()
    expect((await get('/', { host: 'evil.example:4173' })).status).toBe(403)
    expect((await get('/api/stores', { host: 'evil.example' })).status).toBe(403)
    expect((await get('/', { host: 'goku.tailf7cd1f.ts.net' })).status).toBe(200)
  })
})
