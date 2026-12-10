import { describe, expect, it } from 'vitest'
import { missingE2eUpdate } from './e2eTouched.ts'

describe('a branch that changes what the user sees', () => {
  it.each([
    ['a screen', 'src/ui/BackupSection.tsx'],
    ['a design-system part', 'src/design-system/Panel.tsx'],
    ['the app shell', 'src/App.tsx'],
    ['a style', 'src/styles/workouts.css'],
  ])('is refused for %s without an e2e change, even with unit tests', (_name, file) => {
    const problem = missingE2eUpdate([file, 'src/ui/removals.test.ts'], 'Change it')
    expect(problem).toContain(file)
    expect(problem).toContain('e2e/')
  })

  it('passes with an e2e script changed', () => {
    expect(missingE2eUpdate(['src/ui/BackupSection.tsx', 'e2e/backup.mjs'], '')).toBeNull()
  })

  it('does not count the shared driver or a fixture as a check', () => {
    expect(missingE2eUpdate(['src/ui/App.tsx', 'e2e/fixtures/backup.json', 'e2e/_driver.mjs'], '')).not.toBeNull()
  })

  it('passes with a No-e2e trailer in a commit message', () => {
    expect(missingE2eUpdate(['src/ui/BackupSection.tsx'], 'Rename a prop\n\nNo-e2e: a rename, nothing a user sees')).toBeNull()
  })

  it('ignores a trailer with no reason', () => {
    expect(missingE2eUpdate(['src/ui/BackupSection.tsx'], 'Rename\n\nNo-e2e: ')).not.toBeNull()
  })
})

describe('a branch that changes other app code', () => {
  it('passes with a unit test changed beside it', () => {
    expect(missingE2eUpdate(['src/domain/equipment.ts', 'src/domain/equipment.test.ts'], '')).toBeNull()
  })

  it('passes with a test in a module tests folder', () => {
    expect(missingE2eUpdate(['src/modules/sync/lib/sync.ts', 'src/modules/sync/tests/sync.test.ts'], '')).toBeNull()
  })

  it('is refused with no test at all, naming the files', () => {
    const problem = missingE2eUpdate(['src/domain/equipment.ts', 'docs/glossary-storage.md'], '')
    expect(problem).toContain('src/domain/equipment.ts')
    expect(problem).toContain('no test')
  })

  it('does not count a server test for app code', () => {
    expect(missingE2eUpdate(['src/domain/equipment.ts', 'server/api.test.ts'], '')).not.toBeNull()
  })

  it('passes with an e2e script instead of a unit test', () => {
    expect(missingE2eUpdate(['src/domain/equipment.ts', 'e2e/backup.mjs'], '')).toBeNull()
  })
})

describe('a branch that changes no app behaviour', () => {
  it.each([
    ['tests only', ['src/domain/equipment.test.ts', 'src/modules/sync/tests/sync.test.ts']],
    ['fixtures and docs', ['src/domain/workoutFixtures.ts', 'AGENTS.md']],
    ['server and scripts', ['server/api.ts', 'scripts/ship.ts']],
    ['nothing', []],
  ])('passes: %s', (_name, changed) => expect(missingE2eUpdate(changed, '')).toBeNull())
})
