import { inflateSync } from 'node:zlib'

interface LightBackgroundCopies {
  tokensCss: string
  manifest: string
  indexHtml: string
  icons: Record<string, Buffer>
}

export const TOKENS_CSS = 'src/design-system/plano/tokens.css'

export function lightBackground(tokensCss: string): string {
  const root = /:root\s*\{([^}]*)\}/.exec(tokensCss)?.[1] ?? ''
  const bg = /--bg:\s*(#[0-9a-fA-F]{6})\s*;/.exec(root)?.[1]
  if (!bg) throw new Error(`No light --bg in the first :root block of ${TOKENS_CSS}`)
  return bg.toLowerCase()
}

export function pngCornerColour(png: Buffer): string {
  const idat: Buffer[] = []
  let colourType = -1
  let bitDepth = -1
  for (let at = 8; at < png.length; ) {
    const length = png.readUInt32BE(at)
    const type = png.toString('latin1', at + 4, at + 8)
    const data = png.subarray(at + 8, at + 8 + length)
    if (type === 'IHDR') {
      bitDepth = data[8] ?? -1
      colourType = data[9] ?? -1
    }
    if (type === 'IDAT') idat.push(data)
    at += 12 + length
  }
  if (colourType !== 2 && colourType !== 6) throw new Error(`PNG colour type ${colourType} is not RGB or RGBA`)
  if (bitDepth !== 8) throw new Error(`PNG bit depth ${bitDepth} is not 8`)
  const [, r = 0, g = 0, b = 0] = inflateSync(Buffer.concat(idat))
  return `#${[r, g, b].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`
}

function lightThemeColourMeta(indexHtml: string): string | undefined {
  const meta = (indexHtml.match(/<meta\b[^>]*>/g) ?? []).find(
    (tag) => tag.includes('name="theme-color"') && tag.includes('media="(prefers-color-scheme: light)"'),
  )
  return meta ? /content="([^"]*)"/.exec(meta)?.[1] : undefined
}

export function lightBackgroundProblems(copies: LightBackgroundCopies): string[] {
  const bg = lightBackground(copies.tokensCss)
  const manifest: unknown = JSON.parse(copies.manifest)
  const manifestField = (key: string) =>
    typeof manifest === 'object' && manifest !== null && key in manifest ? String(Reflect.get(manifest, key)) : undefined
  const copiesFound: [string, string | undefined][] = [
    ['public/manifest.webmanifest background_color', manifestField('background_color')],
    ['public/manifest.webmanifest theme_color', manifestField('theme_color')],
    ['index.html light theme-color meta', lightThemeColourMeta(copies.indexHtml)],
    ...Object.entries(copies.icons).map(([file, png]): [string, string] => [`${file} corner pixel`, pngCornerColour(png)]),
  ]
  return copiesFound
    .filter(([, colour]) => colour?.toLowerCase() !== bg)
    .map(([where, colour]) => `${where} is ${colour ?? 'missing'}, not the light --bg ${bg} in ${TOKENS_CSS}.
  Copy --bg there; for the icons, run node scripts/build-icons.mjs.`)
}
