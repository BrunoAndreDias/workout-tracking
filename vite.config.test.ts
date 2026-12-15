import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('the Vite config', () => {
  it.each(['true', 'yes'])('refuses WORKOUT_TEST=%s rather than open the real database', async (flag) => {
    vi.stubEnv('WORKOUT_TEST', flag)
    vi.stubEnv('WORKOUT_DB', '')
    await expect(import('./vite.config.ts')).rejects.toThrow(`WORKOUT_TEST is 1 or unset, not "${flag}"`)
    await expect(import('./scripts/testVite.config.ts')).rejects.toThrow('WORKOUT_TEST is 1 or unset')
  })

  it('starts with WORKOUT_TEST=1 and a temp database', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'vite-config-'))
    try {
      vi.stubEnv('WORKOUT_TEST', '1')
      vi.stubEnv('WORKOUT_DB', join(dir, 'workout.sqlite'))
      await expect(import('./vite.config.ts')).resolves.toHaveProperty('default')
      await expect(import('./scripts/testVite.config.ts')).resolves.toHaveProperty('default')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('still refuses WORKOUT_TEST=1 without its own database', async () => {
    vi.stubEnv('WORKOUT_TEST', '1')
    vi.stubEnv('WORKOUT_DB', '')
    await expect(import('./vite.config.ts')).rejects.toThrow('WORKOUT_TEST=1 needs its own WORKOUT_DB')
  })
})
