import { describe, expect, it } from 'vitest'
import { acceptedVersion, latestVersion } from './schemaVersions.ts'

const VERSIONS = [1, 2, 4] as const

describe('acceptedVersion', () => {
  it('returns a version the list holds', () => {
    expect(acceptedVersion({ version: 2 }, VERSIONS)).toBe(2)
  })

  it('refuses a version the list leaves out, newer or older', () => {
    expect(acceptedVersion({ version: 3 }, VERSIONS)).toBeUndefined()
    expect(acceptedVersion({ version: 5 }, VERSIONS)).toBeUndefined()
  })

  it('refuses a document with no number version', () => {
    expect(acceptedVersion({ version: '2' }, VERSIONS)).toBeUndefined()
    expect(acceptedVersion({}, VERSIONS)).toBeUndefined()
  })
})

describe('latestVersion', () => {
  it('is the last version of the list, the one a Store writes', () => {
    expect(latestVersion(VERSIONS)).toBe(4)
    expect(latestVersion([5])).toBe(5)
  })
})
