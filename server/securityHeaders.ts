import { createHash } from 'node:crypto'
import { isIP } from 'node:net'

const policy = (scriptHashes: readonly string[]) =>
  [
    "default-src 'self'",
    `script-src 'self' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net${scriptHashes.map((hash) => ` '${hash}'`).join('')}`,
    "connect-src 'self' https://cdn.jsdelivr.net https://huggingface.co https://*.huggingface.co https://*.hf.co",
    "worker-src 'self' blob:",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')

const INLINE_SCRIPT = /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi

const inlineScriptHashes = (html: string): string[] =>
  [...html.matchAll(INLINE_SCRIPT)].map(([, body]) => `sha256-${createHash('sha256').update(body).digest('base64')}`)

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'content-security-policy': policy([]),
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), geolocation=(), payment=(), usb=(), microphone=(self)',
}

export const htmlPolicy = (html: string): string => policy(inlineScriptHashes(html))

export function isTrustedHost(header: string | undefined): boolean {
  if (!header || !/^[\w.:[\]-]+$/.test(header)) return false
  const parsed = URL.parse(`http://${header}`)
  if (!parsed) return false
  const name = parsed.hostname.replace(/^\[(.*)\]$/, '$1').replace(/\.$/, '').toLowerCase()
  if (isIP(name) !== 0 || !name.includes('.')) return true
  return ['.localhost', '.local', '.ts.net'].some((suffix) => name.endsWith(suffix))
}
