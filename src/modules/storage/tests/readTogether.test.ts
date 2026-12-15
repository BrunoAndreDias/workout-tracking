import { afterEach, describe, expect, it, vi } from 'vitest'
import { needsOf } from '../../equipment/equipment.ts'
import { EQUIPMENT_SCHEMA_VERSION } from '../../equipment/equipmentDocument.ts'
import { readStoresTogether, REFUSED_READ } from '../readTogether.ts'
import type { StoreTexts } from '../readTogether.ts'
import { PEITO, SUPINO_EXERCISE, workout } from './backupFixtures.ts'
import { STORED_RULES } from '../../../domain/storedRead.ts'
import { newerVersion, REMO, SUPINO } from '../../../domain/workoutFixtures.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { storedSessions } from '../../workout-session/testing.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../../workout-session/sessionsDocument.ts'
import { PUSH_PULL_EXERCISES, pushPullPlans } from '../../workout-plan/testing.ts'
import { WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'

const NONE: StoreTexts = { exercises: null, workoutPlans: null, workoutSessions: null, equipment: null, settings: null }
const readWith = (texts: Partial<StoreTexts>) => readStoresTogether({ ...NONE, ...texts })

const exercisesText = (exercises: readonly { id: string; name: string }[]) => JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises })
const EXERCISES = exercisesText([SUPINO_EXERCISE])
const sessionsText = (version: number, ...sessions: unknown[]) => JSON.stringify({ version, sessions })
const SESSIONS_ON_SUPINO = sessionsText(WORKOUT_SESSIONS_SCHEMA_VERSION, workout('ws-1', SUPINO))
const SESSIONS_ON_REMO = sessionsText(WORKOUT_SESSIONS_SCHEMA_VERSION, workout('ws-1', SUPINO), workout('ws-2', REMO))
const PLAN_ON_REMO: unknown = JSON.parse(JSON.stringify(PEITO).replaceAll(SUPINO, REMO))
const PLANS_ON_REMO = JSON.stringify({ version: WORKOUT_PLANS_SCHEMA_VERSION, plans: [PLAN_ON_REMO], activePlanId: PEITO.id })
const NO_PLAN = { plans: [], activePlanId: null }

afterEach(() => void vi.restoreAllMocks())

describe('reading one Store', () => {
  it.each([null, ''])('reads %j as absent and fresh, with nothing to put aside or save', (text) => {
    const read = readWith({ workoutSessions: text })
    expect(read.results.workoutSessions).toEqual({ kind: 'absent' })
    expect(read.data.workoutSessions).toEqual([])
    expect(read).toMatchObject({ putAside: [], toSave: [] })
    expect(read.readFrom.has('workoutSessions')).toBe(false)
  })

  it('reads Workout Plans of a version Treino no longer converts as retired: no plan, the text put aside as unreadable and never saved', () => {
    const text = JSON.stringify({ version: 4, plans: [{ id: 'x' }], activePlanId: 'x' })
    const read = readWith({ workoutPlans: text })
    expect(read.results.workoutPlans).toEqual({ kind: 'retired' })
    expect(read.data.workoutPlans).toEqual(NO_PLAN)
    expect(read).toMatchObject({ putAside: [{ store: 'workoutPlans', text, reason: 'unreadable' }], toSave: [] })
    expect(read.readFrom.size).toBe(0)
  })

  it.each([
    ['a newer version', JSON.stringify({ version: newerVersion(WORKOUT_PLANS_SCHEMA_VERSION), plans: [], activePlanId: null }), STORED_RULES.unknownVersion],
    ['corrupt JSON', '{nope', STORED_RULES.notJson],
  ])('reads %s as unreadable: empty, put aside and never saved', (_label, text, rule) => {
    const read = readWith({ workoutPlans: text })
    expect(read.results.workoutPlans).toEqual({ kind: 'unreadable', rule })
    expect(read.data.workoutPlans).toEqual(NO_PLAN)
    expect(read).toMatchObject({ putAside: [{ store: 'workoutPlans', text, reason: 'unreadable' }], toSave: [] })
    expect(read.readFrom.size).toBe(0)
  })

  it('gives the text a Store was read from when its value is exactly as stored', () => {
    const read = readWith({ exercises: EXERCISES })
    expect(read.results.exercises).toEqual({ kind: 'read' })
    expect(read.data.exercises).toEqual([SUPINO_EXERCISE])
    expect(read.readFrom.get('exercises')).toBe(EXERCISES)
    expect(read).toMatchObject({ putAside: [], toSave: [] })
  })

  it.each([
    ['unreadable for a newer version', sessionsText(newerVersion(WORKOUT_SESSIONS_SCHEMA_VERSION), { id: 'a' }), 'a stored document has a version this app reads and the stored shape'],
    ['unreadable for a session that breaks a rule', sessionsText(WORKOUT_SESSIONS_SCHEMA_VERSION, { ...workout('ws-1', SUPINO), exercises: [{ exerciseId: SUPINO, sets: [{ done: true, kg: 10000, reps: 8, rir: null }] }] }), 'kg are 0 to 9999, or none'],
  ])('reads sessions as %s: no sessions, put aside and never saved', (_label, text, rule) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const read = readWith({ workoutSessions: text })
    expect(read.results.workoutSessions).toEqual({ kind: 'unreadable', rule })
    expect(read.data.workoutSessions).toEqual([])
    expect(read).toMatchObject({ putAside: [{ store: 'workoutSessions', text, reason: 'unreadable' }], toSave: [] })
  })

  it('repairs a blank Exercise name and one named like an earlier one, puts the text aside as repaired, gives no read text and saves nothing yet', () => {
    const text = exercisesText([
      { id: 'e1', name: ' ' },
      { id: 'e2', name: 'Supino' },
      { id: 'e3', name: 'supino' },
    ])
    const read = readWith({ exercises: text })
    expect(read.data.exercises.map((e) => e.name)).toEqual(['Exercício 1', 'Supino', 'supino (2)'])
    expect(read).toMatchObject({ putAside: [{ store: 'exercises', text, reason: 'repaired' }], toSave: [] })
    expect(read.readFrom.size).toBe(0)
  })

  it('reads a Material correction stored under a cased name, as repaired', () => {
    const text = JSON.stringify({ version: EQUIPMENT_SCHEMA_VERSION, custom: [], gyms: [], activeGymId: null, needs: { 'Supino Reto': ['bench'] } })
    const read = readWith({ equipment: text })
    expect(needsOf(read.data.equipment, 'supino reto')).toEqual(['bench'])
    expect(read).toMatchObject({ putAside: [{ store: 'equipment', text, reason: 'repaired' }], toSave: [] })
    expect(read.readFrom.size).toBe(0)
  })

  it('puts an older version aside as migrated, gives no read text and saves it now', () => {
    const text = sessionsText(5)
    const read = readWith({ workoutSessions: text })
    expect(read.results.workoutSessions).toEqual({ kind: 'read' })
    expect(read).toMatchObject({ putAside: [{ store: 'workoutSessions', text, reason: 'migrated' }], toSave: ['workoutSessions'] })
    expect(read.readFrom.size).toBe(0)
  })

  it('reads a Store the browser refused to read as unread and empty, with no copy', () => {
    const read = readWith({ equipment: REFUSED_READ, settings: REFUSED_READ })
    expect(read.results).toMatchObject({ equipment: { kind: 'unread' }, settings: { kind: 'unread' } })
    expect(read.data.equipment).toEqual(readWith({}).data.equipment)
    expect(read).toMatchObject({ putAside: [], toSave: [] })
  })
})

describe('plans or sessions that name an Exercise the Exercises Store lacks', () => {
  it('reads the sessions as an unknown Exercise: empty, put aside, with no read text, and the Exercises still read', () => {
    const read = readWith({ exercises: EXERCISES, workoutSessions: SESSIONS_ON_REMO })
    expect(read.results.workoutSessions).toEqual({ kind: 'unknownExercise', id: REMO })
    expect(read.data).toMatchObject({ workoutSessions: [], exercises: [SUPINO_EXERCISE] })
    expect(read.putAside).toEqual([{ store: 'workoutSessions', text: SESSIONS_ON_REMO, reason: 'unreadable' }])
    expect([...read.readFrom.keys()]).toEqual(['exercises'])
  })

  it('reads the plans as an unknown Exercise when a plan names one, and the sessions still read', () => {
    const read = readWith({ exercises: EXERCISES, workoutPlans: PLANS_ON_REMO, workoutSessions: SESSIONS_ON_SUPINO })
    expect(read.results).toMatchObject({ workoutPlans: { kind: 'unknownExercise', id: REMO }, workoutSessions: { kind: 'read' } })
    expect(read.data.workoutPlans).toEqual(NO_PLAN)
    expect(read.data.workoutSessions).toEqual([workout('ws-1', SUPINO)])
    expect(read.putAside).toEqual([{ store: 'workoutPlans', text: PLANS_ON_REMO, reason: 'unreadable' }])
    expect(read.readFrom.get('workoutSessions')).toBe(SESSIONS_ON_SUPINO)
  })

  it('never saves an older sessions document that names one, and puts it aside as migrated, then unreadable', () => {
    const v3 = sessionsText(3, workout('ws-1', REMO))
    const read = readWith({ exercises: EXERCISES, workoutSessions: v3 })
    expect(read.toSave).toEqual([])
    expect(read.putAside).toEqual([
      { store: 'workoutSessions', text: v3, reason: 'migrated' },
      { store: 'workoutSessions', text: v3, reason: 'unreadable' },
    ])
  })

  it.each([
    ['unreadable', '{not json'],
    ['absent', null],
  ])('puts the sessions aside too when the Exercises are %s', (_label, exercises) => {
    const read = readWith({ exercises, workoutSessions: SESSIONS_ON_SUPINO })
    expect(read.results.workoutSessions).toEqual({ kind: 'unknownExercise', id: SUPINO })
    expect(read.data.workoutSessions).toEqual([])
    expect(read.putAside.filter((copy) => copy.store === 'workoutSessions')).toEqual([{ store: 'workoutSessions', text: SESSIONS_ON_SUPINO, reason: 'unreadable' }])
  })

  it('reads the sessions as unread, with no copy, when the browser refused to read the Exercises', () => {
    const read = readWith({ exercises: REFUSED_READ, workoutSessions: SESSIONS_ON_SUPINO })
    expect(read.results).toMatchObject({ exercises: { kind: 'unread' }, workoutSessions: { kind: 'unread' } })
    expect(read.data.workoutSessions).toEqual([])
    expect(read).toMatchObject({ putAside: [], toSave: [] })
    expect(read.readFrom.size).toBe(0)
  })
})

describe('Push and Pull plans stored before version 7', () => {
  const V6_PLANS = 6
  const PLANS_V6 = JSON.stringify(pushPullPlans(V6_PLANS))
  const PUSH_PULL = exercisesText(PUSH_PULL_EXERCISES)
  const PUSHED = { id: 's1', date: '2026-10-05', workoutDayId: 'a-push', dayName: 'Push', exercises: [{ exerciseId: 'supino', sets: [{ done: true, kg: 60, reps: 8, rir: 2 }], planned: { role: 'main', sets: 4, reps: { min: 8, max: 12 } } }] }
  const SESSIONS = JSON.stringify(storedSessions([PUSHED]))
  const ADDED = ['Standing Overhead Barbell Press', 'Leg Press', 'Leg Curls', 'Leg Extensions', 'Standing Calf Raises']

  it('converts the plans to Upper and Lower, adds the Exercises they name, puts both old texts aside and saves both', () => {
    const read = readWith({ exercises: PUSH_PULL, workoutPlans: PLANS_V6 })
    const [plan] = read.data.workoutPlans.plans
    expect(plan.split).toBe('ulf')
    expect(plan.blocks[0].days.map((d) => d.name)).toEqual(['Upper', 'Lower', 'Full body'])
    expect(read.data.exercises.map((e) => e.name)).toEqual([...PUSH_PULL_EXERCISES.map((e) => e.name), ...ADDED])
    expect(read.putAside).toEqual([
      { store: 'workoutPlans', text: PLANS_V6, reason: 'migrated' },
      { store: 'exercises', text: PUSH_PULL, reason: 'migrated' },
    ])
    expect(read.toSave).toEqual(['exercises', 'workoutPlans'])
    expect(read.readFrom.size).toBe(0)
  })

  it('leaves the logged sessions as they were, still named Push, with their read text, and their day still found', () => {
    const read = readWith({ exercises: PUSH_PULL, workoutPlans: PLANS_V6, workoutSessions: SESSIONS })
    expect(read.data.workoutSessions[0].dayName).toBe('Push')
    expect(read.data.workoutPlans.plans[0].blocks[0].days[0]).toMatchObject({ id: 'a-push', name: 'Upper' })
    expect([...read.readFrom]).toEqual([['workoutSessions', SESSIONS]])
  })

  it('puts repaired Exercises aside twice, as repaired and then as migrated', () => {
    const text = exercisesText([...PUSH_PULL_EXERCISES, { id: 'twin', name: 'Supino' }])
    const read = readWith({ exercises: text, workoutPlans: PLANS_V6 })
    expect(read.putAside.filter((copy) => copy.store === 'exercises')).toEqual([
      { store: 'exercises', text, reason: 'repaired' },
      { store: 'exercises', text, reason: 'migrated' },
    ])
  })

  it('adds no Exercise twice when the Exercises already hold the converted ones', () => {
    const first = readWith({ exercises: PUSH_PULL, workoutPlans: PLANS_V6 })
    const again = readWith({ exercises: exercisesText(first.data.exercises), workoutPlans: PLANS_V6 })
    expect(again.data.exercises).toEqual(first.data.exercises)
    expect(again.toSave).toEqual(['workoutPlans'])
  })

  it('rewrites no Exercise when the plans hold no 3-day plan', () => {
    const fourDays = JSON.stringify({ ...pushPullPlans(V6_PLANS), plans: [pushPullPlans(V6_PLANS).plans[1]], activePlanId: 'quatro' })
    const read = readWith({ exercises: PUSH_PULL, workoutPlans: fourDays })
    expect(read.toSave).toEqual(['workoutPlans'])
    expect(read.putAside).toEqual([{ store: 'workoutPlans', text: fourDays, reason: 'migrated' }])
    expect(read.readFrom.get('exercises')).toBe(PUSH_PULL)
  })

  it('converts nothing when the browser refused to read the Exercises: the plans are unread and nothing is saved', () => {
    const read = readWith({ exercises: REFUSED_READ, workoutPlans: PLANS_V6 })
    expect(read.results.workoutPlans).toEqual({ kind: 'unread' })
    expect(read.data.workoutPlans).toEqual(NO_PLAN)
    expect(read.toSave).toEqual([])
  })
})
