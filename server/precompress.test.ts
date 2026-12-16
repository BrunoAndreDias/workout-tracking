import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { brotliDecompressSync } from 'node:zlib'
import { afterEach, describe, expect, it } from 'vitest'
import { BROTLI_SUFFIX, precompressDir } from './precompress.ts'

const dirs: string[] = []
afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })))

describe('precompressDir', () => {
  it('writes a brotli copy beside each script, stylesheet and wasm file, and none beside fonts and images', () => {
    const dir = mkdtempSync(join(tmpdir(), 'workout-precompress-'))
    dirs.push(dir)
    const files = { 'index-a.js': 'export const a = 1\n'.repeat(200), 'index-b.css': '.a { color: red }\n'.repeat(200), 'ort-c.wasm': Buffer.alloc(4096, 7), 'font-d.woff2': Buffer.alloc(512, 1), 'icon-e.png': Buffer.alloc(512, 2) }
    for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, name), body)
    precompressDir(dir)
    for (const name of ['index-a.js', 'index-b.css', 'ort-c.wasm']) {
      expect(brotliDecompressSync(readFileSync(join(dir, name + BROTLI_SUFFIX))).equals(readFileSync(join(dir, name)))).toBe(true)
    }
    expect(existsSync(join(dir, 'font-d.woff2' + BROTLI_SUFFIX))).toBe(false)
    expect(existsSync(join(dir, 'icon-e.png' + BROTLI_SUFFIX))).toBe(false)
  })
})
