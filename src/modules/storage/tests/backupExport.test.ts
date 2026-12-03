import { describe, expect, it, vi } from 'vitest'
import { STORE_ADDRESS } from '../addresses.ts'
import { failingStorage } from '../memoryStorage.ts'
import { exportBackupFrom } from '../session.ts'
import { filled } from './backupFixtures.ts'

describe('exporting a Backup with no Storage Session, as the crash page does', () => {
  it('writes every Store as stored', () => {
    const storage = filled()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-06-01T10:00:00Z'))
    const { file, skipped } = exportBackupFrom(storage)
    vi.useRealTimers()
    expect(skipped).toEqual([])
    expect([file.app, file.version, file.exportedAt]).toEqual(['workout-tracking', 1, '2026-06-01T10:00:00.000Z'])
    expect(file.stores).toEqual({
      exercises: JSON.parse(storage.data[STORE_ADDRESS.exercises]),
      workoutPlans: JSON.parse(storage.data[STORE_ADDRESS.workoutPlans]),
      workoutSessions: JSON.parse(storage.data[STORE_ADDRESS.workoutSessions]),
      equipment: JSON.parse(storage.data[STORE_ADDRESS.equipment]),
    })
  })

  it('leaves out each Store the browser refuses to read and names it in Portuguese', () => {
    const sessions = '{"version":4,"sessions":[]}'
    const storage = failingStorage({ [STORE_ADDRESS.equipment]: '{"version":1}', [STORE_ADDRESS.workoutSessions]: sessions })
    storage.failRead(STORE_ADDRESS.equipment, 'always')
    storage.failRead(STORE_ADDRESS.exercises, 'always')
    const { file, skipped } = exportBackupFrom(storage)
    expect(skipped).toEqual(['exercícios', 'material'])
    expect(file.stores).toEqual({ workoutSessions: JSON.parse(sessions) })
  })
})
