import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { htmlPolicy, isTrustedHost } from './securityHeaders.ts'

const sha256 = (text: string) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`

describe('htmlPolicy', () => {
  it('allows the inline scripts of the page by hash and no other inline script', () => {
    const theme = "\n      document.documentElement.dataset.theme = 'dark'\n    "
    const html = `<head><script>${theme}</script><script type="module" crossorigin src="/assets/index.js"></script></head>`
    const scriptSrc = htmlPolicy(html).split('; ').find((d) => d.startsWith('script-src '))
    expect(scriptSrc).toBe(`script-src 'self' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net ${sha256(theme)}`)
    expect(scriptSrc).not.toContain("'unsafe-inline'")
  })

  it('keeps other sites from framing the app', () => {
    expect(htmlPolicy('<p>Treino</p>')).toContain("frame-ancestors 'none'")
  })
})

describe('isTrustedHost', () => {
  it.each(['127.0.0.1:4173', 'localhost:5190', '[::1]:4173', 'goku', 'goku.tailf7cd1f.ts.net', 'GOKU.TAILF7CD1F.TS.NET.', 'macbook.local:4173', '192.168.1.20:4173'])('accepts %s', (host) => {
    expect(isTrustedHost(host)).toBe(true)
  })

  it.each([undefined, '', 'evil.example', 'evil.example:4173', 'local.evil.example', 'evil.example@127.0.0.1', '127.0.0.1.evil.example'])('refuses %s', (host) => {
    expect(isTrustedHost(host)).toBe(false)
  })
})
