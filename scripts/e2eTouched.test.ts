import { describe, expect, it } from 'vitest'
import { missingE2eUpdate } from './e2eTouched.ts'

describe('a branch that changes app code', () => {
  it('is refused without an e2e change, naming the files', () => {
    const problem = missingE2eUpdate(['src/domain/equipment.ts', 'src/domain/equipment.test.ts', 'docs/glossary-storage.md'], 'Merge same-named Material')
    expect(problem).toContain('src/domain/equipment.ts')
    expect(problem).not.toContain('equipment.test.ts')
  })

  it('passes with an e2e script changed', () => {
    expect(missingE2eUpdate(['src/domain/equipment.ts', 'e2e/backup.mjs'], '')).toBeNull()
  })

  it('does not count the shared driver as a check', () => {
    expect(missingE2eUpdate(['src/ui/App.tsx', 'e2e/fixtures/backup.json', 'e2e/_driver.mjs'], '')).not.toBeNull()
  })

  it('passes with a No-e2e trailer in a commit message', () => {
    expect(missingE2eUpdate(['src/modules/sync/lib/sync.ts'], 'Rename a helper\n\nNo-e2e: a rename, nothing a user sees')).toBeNull()
  })

  it('ignores a trailer with no reason', () => {
    expect(missingE2eUpdate(['src/modules/sync/lib/sync.ts'], 'Rename\n\nNo-e2e: ')).not.toBeNull()
  })
})

describe('a branch that changes no app behaviour', () => {
  it.each([
    ['tests only', ['src/domain/equipment.test.ts', 'src/modules/sync/tests/sync.test.ts']],
    ['fixtures and docs', ['src/domain/workoutFixtures.ts', 'src/modules/README.md', 'AGENTS.md']],
    ['server and scripts', ['server/api.ts', 'scripts/ship.ts']],
    ['nothing', []],
  ])('passes: %s', (_name, changed) => expect(missingE2eUpdate(changed, '')).toBeNull())
})
