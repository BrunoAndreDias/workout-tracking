import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'
import type { Plugin } from 'vite'

const COMPRESSIBLE = /\.(js|css|wasm|svg|json)$/
const BEST_QUALITY_UP_TO_BYTES = 2 * 1024 * 1024
const LARGE_FILE_QUALITY = 9

export const BROTLI_SUFFIX = '.br'

function brotliOf(body: Buffer): Buffer {
  const quality = body.length <= BEST_QUALITY_UP_TO_BYTES ? constants.BROTLI_MAX_QUALITY : LARGE_FILE_QUALITY
  return brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: quality, [constants.BROTLI_PARAM_SIZE_HINT]: body.length } })
}

export function precompressDir(dir: string): void {
  for (const name of readdirSync(dir)) {
    if (COMPRESSIBLE.test(name)) writeFileSync(join(dir, name + BROTLI_SUFFIX), brotliOf(readFileSync(join(dir, name))))
  }
}

export const precompressAssets = (): Plugin => {
  let assetsDir = ''
  return {
    name: 'workout-precompress-assets',
    apply: 'build',
    configResolved: (config) => void (assetsDir = resolve(config.root, config.build.outDir, config.build.assetsDir)),
    closeBundle: () => precompressDir(assetsDir),
  }
}
