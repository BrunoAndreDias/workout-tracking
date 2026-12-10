import { describe, expect, it } from 'vitest'
import { readStoredDocument } from '../storedDocument.ts'
import { newerVersion } from '../../../domain/workoutFixtures.ts'
import { WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'

const exercises = (names: readonly string[]) => JSON.stringify({ version: 1, exercises: names.map((name, i) => ({ id: `ex-${i}`, name })) })

describe('readStoredDocument', () => {
  it.each([null, ''])('reads %j as an absent store, fresh', (text) => {
    expect(readStoredDocument('workoutSessions', text)).toEqual({ kind: 'absent', value: [] })
  })

  it('puts Workout Plans of a version Treino no longer converts aside as retired, reading as no plan', () => {
    const text = JSON.stringify({ version: 4, plans: [{ id: 'x' }], activePlanId: 'x' })
    expect(readStoredDocument('workoutPlans', text)).toEqual({ kind: 'retired', value: { plans: [], activePlanId: null }, text })
  })

  it.each([
    ['a newer version', JSON.stringify({ version: newerVersion(WORKOUT_PLANS_SCHEMA_VERSION), plans: [], activePlanId: null })],
    ['corrupt JSON', '{nope'],
  ])('refuses %s as unreadable', (_label, text) => {
    expect(readStoredDocument('workoutPlans', text)).toEqual({ kind: 'unreadable', text })
  })

  it('reads a document as stored, neither migrated nor repaired', () => {
    const read = readStoredDocument('exercises', exercises(['Agachamento']))
    expect(read).toMatchObject({ kind: 'read', migrated: false, repaired: false, value: [{ name: 'Agachamento' }] })
  })

  it('repairs two Exercises with the same name and says so', () => {
    const read = readStoredDocument('exercises', exercises(['Agachamento', 'Agachamento']))
    expect(read).toMatchObject({ kind: 'read', repaired: true })
    expect(read.kind === 'read' && read.value.map((e) => e.name)).not.toEqual(['Agachamento', 'Agachamento'])
  })

  it('says a document of an older version it converts is migrated', () => {
    const read = readStoredDocument('workoutSessions', JSON.stringify({ version: 5, sessions: [] }))
    expect(read).toMatchObject({ kind: 'read', migrated: true, value: [] })
  })
})
