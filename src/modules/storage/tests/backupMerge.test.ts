import { beforeEach, describe, expect, it } from 'vitest'
import { freshEquipment, needsOf } from '../../../domain/equipment.ts'
import { CASA, ELASTICOS, SUPINO, date, ids, material, note } from '../../../domain/workoutFixtures.ts'
import type { WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'
import { createStorageSession, mergeBackup } from '../session.ts'
import type { AppData, StorageSession } from '../session.ts'
import { casaWith, EMPTY, filled, merged, PEITO, PEITO_DAY, restDay, SUPINO_EXERCISE, workout } from './backupFixtures.ts'

let page: StorageSession
beforeEach(() => {
  page = createStorageSession()
})

describe('merging a Backup', () => {
  it('a session brings its end feel and After-effects, which follow an Exercise merged by name', () => {
    const theirSupino = { id: ids.exercise('ex-their-supino'), name: 'supino' }
    const at = '2026-05-02T08:00:00'
    const theirs: WorkoutSession = {
      ...workout('ws-2', theirSupino.id),
      feel: 2,
      after: [{ date: date('2026-05-02'), exerciseId: theirSupino.id, note: note('Ombro dói', at) }, { date: date('2026-05-02'), exerciseId: null, note: note('Cansado', at) }],
    }
    const data = merged(page.loadAll(filled(page)), { ...EMPTY, exercises: [theirSupino], workoutSessions: [{ ...workout('ws-1', SUPINO), feel: 5 }, theirs] })
    expect(data.exercises).toEqual([SUPINO_EXERCISE])
    expect(data.workoutSessions.map((s) => [s.id, s.feel, s.after?.map((a) => [a.exerciseId, a.note.text])])).toEqual([
      ['ws-1', undefined, undefined],
      ['ws-2', 2, [['ex-supino', 'Ombro dói'], [null, 'Cansado']]],
    ])
  })

  it('refuses a merge that would make two incoming Exercises one, naming them, instead of dropping the sets of one', () => {
    const renamed = { id: SUPINO, name: 'Supino inclinado' }
    const theirSupino = { id: ids.exercise('ex-their-supino'), name: 'SUPINO' }
    const both: WorkoutSession = { ...workout('ws-2', SUPINO), exercises: [...workout('ws-2', SUPINO).exercises, ...workout('ws-2', theirSupino.id).exercises] }
    expect(mergeBackup(page.loadAll(filled(page)), { ...EMPTY, exercises: [renamed, theirSupino], workoutSessions: [both] })).toEqual({
      ok: false,
      error: 'Não foi possível juntar: os exercícios “Supino inclinado” e “SUPINO” do ficheiro são ambos o teu “Supino”. Não foi alterado nada.',
    })
  })

  it('refuses a merge whose rows name one of my Exercises that another Exercise of the file becomes by name', () => {
    const theirSupino = { id: ids.exercise('ex-their-supino'), name: 'SUPINO' }
    const both: WorkoutSession = { ...workout('ws-2', theirSupino.id), exercises: [...workout('ws-2', theirSupino.id).exercises, ...workout('ws-2', SUPINO).exercises] }
    const day = { ...PEITO_DAY, exercises: [...PEITO_DAY.exercises, { ...PEITO_DAY.exercises[0], exerciseId: theirSupino.id }] }
    const plan: WorkoutPlan = { ...PEITO, id: ids.plan('wp-2'), blocks: [{ ...PEITO.blocks[0], days: [day, restDay('wd-1b'), restDay('wd-1c')] }] }
    const error = 'Não foi possível juntar: os exercícios “SUPINO” e “Supino” do ficheiro são ambos o teu “Supino”. Não foi alterado nada.'
    expect(mergeBackup(page.loadAll(filled(page)), { ...EMPTY, exercises: [theirSupino], workoutSessions: [both] })).toEqual({ ok: false, error })
    expect(mergeBackup(page.loadAll(filled(page)), { ...EMPTY, exercises: [theirSupino], workoutPlans: { plans: [plan], activePlanId: null } })).toEqual({ ok: false, error })
  })

  it('merges material: new Gyms and own material by id, corrections only for Exercises the user has not corrected, and keeps the active Gym', () => {
    const GINASIO = ids.gym('gym-ginasio')
    const current = { ...page.loadAll(filled(page)), equipment: casaWith({ type: 'setNeeds', name: 'Planks', needs: [ELASTICOS] }) }
    const incoming: AppData = {
      ...EMPTY,
      equipment: material(
        { type: 'addGym', gymId: GINASIO, name: 'Ginásio' },
        { type: 'toggleHas', gymId: GINASIO, equipmentId: 'barbell' },
        { type: 'setNeeds', name: 'Planks', needs: ['bench'] },
        { type: 'setNeeds', name: 'Push-Ups', needs: ['bench'] },
      ),
    }
    const once = merged(current, incoming).equipment
    expect(once.gyms.map((g) => [g.name, g.has])).toEqual([
      ['Casa', []],
      ['Ginásio', ['barbell']],
    ])
    expect(once.activeGymId).toBe(CASA)
    expect([needsOf(once, 'Planks'), needsOf(once, 'Push-Ups')]).toEqual([[ELASTICOS], ['bench']])
    expect(merged({ ...current, equipment: once }, incoming).equipment).toEqual(once)
    expect(merged({ ...current, equipment: freshEquipment() }, incoming).equipment.activeGymId).toBe(GINASIO)
  })
})
