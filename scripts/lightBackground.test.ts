import { deflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { lightBackground, lightBackgroundProblems, pngCornerColour } from './lightBackground.ts'

const TOKENS = `@font-face { src: x; }
:root {
  color-scheme: light;
  --bg: #F7F5EF;
  --over-bg: #f7e4dd;
}
:root[data-theme='dark'] {
  --bg: #161512;
}`

function png(colourType: 2 | 6, pixel: number[], bitDepth = 8): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4)
    length.writeUInt32BE(data.length)
    return Buffer.concat([length, Buffer.from(type, 'latin1'), data, Buffer.alloc(4)])
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(1, 0)
  header.writeUInt32BE(1, 4)
  header[8] = bitDepth
  header[9] = colourType
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.from([1, ...pixel]))),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const copies = (colour: string, icon: Buffer) => ({
  tokensCss: TOKENS,
  manifest: JSON.stringify({ background_color: colour, theme_color: colour }),
  indexHtml: `<meta name="theme-color" media="(prefers-color-scheme: light)" content="${colour}" />`,
  icons: { 'public/icon-192.png': icon },
})

describe('lightBackground', () => {
  it('reads the light --bg from the first :root block', () => {
    expect(lightBackground(TOKENS)).toBe('#f7f5ef')
  })

  it('throws when tokens.css has no light --bg', () => {
    expect(() => lightBackground(':root { --ink: #000; }')).toThrow('No light --bg in the first :root block')
  })
})

describe('pngCornerColour', () => {
  it('reads the top-left pixel of an RGB and an RGBA icon', () => {
    expect(pngCornerColour(png(2, [0xf7, 0xf5, 0xef]))).toBe('#f7f5ef')
    expect(pngCornerColour(png(6, [0x16, 0x15, 0x12, 0xff]))).toBe('#161512')
  })

  it('throws on a 16-bit icon', () => {
    expect(() => pngCornerColour(png(2, [0xf7, 0xf7, 0xf5, 0xf5, 0xef, 0xef], 16))).toThrow('PNG bit depth 16 is not 8')
  })
})

describe('lightBackgroundProblems', () => {
  it('finds nothing when every copy matches --bg', () => {
    expect(lightBackgroundProblems(copies('#f7f5ef', png(2, [0xf7, 0xf5, 0xef])))).toEqual([])
  })

  it('names every copy that differs from --bg', () => {
    const problems = lightBackgroundProblems(copies('#ffffff', png(2, [0, 0, 0])))
    expect(problems).toHaveLength(4)
    expect(problems.join('\n')).toMatch(/background_color[\s\S]*theme_color[\s\S]*index\.html[\s\S]*public\/icon-192\.png/)
  })

  it('reads the light theme-color meta whatever its attribute order', () => {
    const indexHtml = `<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#161512" />
<meta content="#f7f5ef" media="(prefers-color-scheme: light)" name="theme-color" />`
    expect(lightBackgroundProblems({ ...copies('#f7f5ef', png(2, [0xf7, 0xf5, 0xef])), indexHtml })).toEqual([])
  })

  it('names a missing light theme-color meta', () => {
    expect(lightBackgroundProblems({ ...copies('#f7f5ef', png(2, [0xf7, 0xf5, 0xef])), indexHtml: '<head></head>' })).toHaveLength(1)
  })
})
