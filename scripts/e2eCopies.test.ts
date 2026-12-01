import { describe, expect, it } from 'vitest'
import { driverExports, e2eCopies } from './e2eCopies.ts'

const DRIVER = `export const conflictLine = (page) => page
export async function openFresh(page, url) {}
export class FlowError extends Error {}
export { toIsoDate }
const internal = 1
`

describe('driverExports', () => {
  it('lists every name the driver exports', () => {
    expect(driverExports(DRIVER).sort()).toEqual(['FlowError', 'conflictLine', 'openFresh', 'toIsoDate'])
  })
})

describe('e2eCopies', () => {
  it('names each script that defines a name the driver exports', () => {
    const scripts = {
      'e2e/a.mjs': "import { openFresh } from './_driver.mjs'\nconst conflictLine = (page) => page\n",
      'e2e/b.mjs': 'async function openFresh() {}\n',
      'e2e/c.mjs': "import { conflictLine } from './_driver.mjs'\nconst conflict = conflictLine(page)\nconst internal = 2\n",
    }
    expect(e2eCopies(DRIVER, scripts)).toEqual([
      { file: 'e2e/a.mjs', name: 'conflictLine' },
      { file: 'e2e/b.mjs', name: 'openFresh' },
    ])
  })

  it('finds a copy defined as a parameter-free let or in a destructuring', () => {
    expect(e2eCopies(DRIVER, { 'e2e/d.mjs': 'let toIsoDate = 1\n', 'e2e/e.mjs': 'const { FlowError } = x\n' })).toEqual([
      { file: 'e2e/d.mjs', name: 'toIsoDate' },
      { file: 'e2e/e.mjs', name: 'FlowError' },
    ])
  })
})
