import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'

interface FakeHome {
  readonly realDb: string
  readonly linkedDb: string
  readonly linkedDir: string
  readonly elsewhere: string
  readonly remove: () => void
}

export function fakeHome(): FakeHome {
  const root = mkdtempSync(join(tmpdir(), 'fake-home-'))
  const home = join(root, 'home')
  const dataDir = join(home, '.workout-tracking')
  mkdirSync(dataDir, { recursive: true })
  const realDb = join(dataDir, 'workout.sqlite')
  writeFileSync(realDb, '')
  const linkedDb = join(root, 'linked.sqlite')
  symlinkSync(realDb, linkedDb)
  symlinkSync(dataDir, join(root, 'linked-dir'))
  vi.stubEnv('HOME', home)
  return {
    realDb,
    linkedDb,
    linkedDir: join(root, 'linked-dir', 'workout.sqlite'),
    elsewhere: join(root, 'elsewhere', 'workout.sqlite'),
    remove: () => {
      vi.unstubAllEnvs()
      rmSync(root, { recursive: true, force: true })
    },
  }
}
