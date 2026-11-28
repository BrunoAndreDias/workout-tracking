import { describe, expect, it } from 'vitest'
import { retryUntilValid } from './resume-until-valid.ts'
import type { Retry } from './resume-until-valid.ts'

const checks = (...results: string[][]) => {
  const queue = [...results]
  return () => queue.shift() ?? []
}

describe('retrying until the output passes its check', () => {
  it('does not resume an agent whose output already passes', async () => {
    const retries: Retry[] = []
    expect(await retryUntilValid({ check: checks([]), retry: async (attempt) => void retries.push(attempt) })).toEqual([])
    expect(retries).toEqual([])
  })

  it('sends each failed check back and stops once it passes', async () => {
    const retries: Retry[] = []
    expect(await retryUntilValid({ check: checks(['no Evidence'], ['no Door'], []), retry: async (attempt) => void retries.push(attempt) })).toEqual([])
    expect(retries).toEqual([
      { problems: ['no Evidence'], retry: 1, maxRetries: 2 },
      { problems: ['no Door'], retry: 2, maxRetries: 2 },
    ])
  })

  it('gives up after two retries and returns what is still wrong', async () => {
    let retries = 0
    const problems = await retryUntilValid({ check: checks(['a'], ['b'], ['c'], []), retry: async () => void retries++ })
    expect(retries).toBe(2)
    expect(problems).toEqual(['c'])
  })
})
