import { describe, expect, it } from 'vitest'
import { freshEquipment, needsOf } from '../../equipment/equipment.ts'
import type { EquipmentState } from '../../equipment/equipment.ts'
import { SUPINO, date, ids, note } from '../../../domain/workoutFixtures.ts'
import { CASA, ELASTICOS, material, materialId } from '../../equipment/testing.ts'
import type { WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'
import type { AppData } from '../session.ts'
import { STORE_ADDRESS } from '../addresses.ts'
import { failingStorage, saveStore } from '../testing.ts'
import { openOn } from './pages.ts'
import { settingsAfter } from '../../settings/settingsAfter.ts'
import { casaWith, EMPTY, filled, mergedInto, MY_SETTINGS, parsed, PEITO, PEITO_DAY, restDay, SUPINO_EXERCISE, workout } from './backupFixtures.ts'

describe('merging a Backup', () => {
  it('saves what the user has with the Exercises of the file added', () => {
    const remo = { id: ids.exercise('ex-remo'), name: 'Remo' }
    expect(mergedInto(filled(), { ...EMPTY, exercises: [remo] }).exercises).toEqual([SUPINO_EXERCISE, remo])
  })

  it('a session brings its rows, end feel and After-effects, which follow an Exercise merged by name', () => {
    const theirSupino = { id: ids.exercise('ex-their-supino'), name: 'supino' }
    const at = '2026-05-02T08:00:00'
    const theirs: WorkoutSession = {
      ...workout('ws-2', theirSupino.id),
      feel: 2,
      after: [{ date: date('2026-05-02'), exerciseId: theirSupino.id, note: note('Ombro dói', at) }, { date: date('2026-05-02'), exerciseId: null, note: note('Cansado', at) }],
    }
    const data = mergedInto(filled(), { ...EMPTY, exercises: [theirSupino], workoutSessions: [{ ...workout('ws-1', SUPINO), feel: 5 }, theirs] })
    expect(data.exercises).toEqual([SUPINO_EXERCISE])
    expect(data.workoutSessions.map((s) => [s.id, s.exercises.map((e) => e.exerciseId), s.feel, s.after?.map((a) => [a.exerciseId, a.note.text])])).toEqual([
      ['ws-1', ['ex-supino'], undefined, undefined],
      ['ws-2', ['ex-supino'], 2, [['ex-supino', 'Ombro dói'], [null, 'Cansado']]],
    ])
  })

  it('a session brings its superset, which follows the Exercises merged by name', () => {
    const theirSupino = { id: ids.exercise('ex-their-supino'), name: 'supino' }
    const remo = { id: ids.exercise('ex-remo'), name: 'Remo' }
    const row = { sets: [{ done: false as const, reps: 8, kg: 60, rir: null }] }
    const theirs: WorkoutSession = {
      ...workout('ws-2', theirSupino.id),
      exercises: [{ exerciseId: theirSupino.id, ...row }, { exerciseId: remo.id, ...row }],
      supersets: [[{ exerciseId: theirSupino.id, offset: 0 }, { exerciseId: remo.id, offset: -1 }]],
    }
    const data = mergedInto(filled(), { ...EMPTY, exercises: [theirSupino, remo], workoutSessions: [theirs] })
    expect(data.workoutSessions.find((s) => s.id === theirs.id)?.supersets).toEqual([[{ exerciseId: SUPINO, offset: 0 }, { exerciseId: remo.id, offset: -1 }]])
  })

  it('a plan brings its Exercise Runs, which follow an Exercise merged by name', () => {
    const theirSupino = { id: ids.exercise('ex-their-supino'), name: 'supino' }
    const [block] = PEITO.blocks
    const theirs: WorkoutPlan = {
      ...PEITO,
      id: ids.plan('wp-2'),
      start: null,
      blocks: [{ ...block, id: ids.block('wb-2'), days: [{ ...PEITO_DAY, id: ids.day('wd-2'), exercises: [{ ...PEITO_DAY.exercises[0], exerciseId: theirSupino.id }] }, restDay('wd-2b'), restDay('wd-2c')], runs: [{ ...block.runs[0], exerciseId: theirSupino.id, weeks: 6 }] }],
    }
    const merged = mergedInto(filled(), { ...EMPTY, exercises: [theirSupino], workoutPlans: { plans: [theirs], activePlanId: theirs.id } }).workoutPlans.plans[1].blocks[0]
    expect([merged.days[0].exercises[0].exerciseId, merged.runs]).toEqual([SUPINO, [{ exerciseId: SUPINO, weeks: 6, since: block.runs[0].since }]])
  })

  it('refuses a merge that would make two incoming Exercises one, naming them, instead of dropping the sets of one', () => {
    const renamed = { id: SUPINO, name: 'Supino inclinado' }
    const theirSupino = { id: ids.exercise('ex-their-supino'), name: 'SUPINO' }
    const both: WorkoutSession = { ...workout('ws-2', SUPINO), exercises: [...workout('ws-2', SUPINO).exercises, ...workout('ws-2', theirSupino.id).exercises] }
    const storage = filled()
    const old = { ...storage.data }
    expect(openOn(storage).restore({ ...EMPTY, exercises: [renamed, theirSupino], workoutSessions: [both] }, 'merge')).toEqual({
      ok: false,
      error: 'Não foi possível juntar: os exercícios “Supino inclinado” e “SUPINO” do ficheiro são ambos o teu “Supino”. Não foi alterado nada.',
    })
    expect(storage.data).toEqual(old)
  })

  it('refuses a merge whose rows name one of my Exercises that another Exercise of the file becomes by name', () => {
    const theirSupino = { id: ids.exercise('ex-their-supino'), name: 'SUPINO' }
    const both: WorkoutSession = { ...workout('ws-2', theirSupino.id), exercises: [...workout('ws-2', theirSupino.id).exercises, ...workout('ws-2', SUPINO).exercises] }
    const day = { ...PEITO_DAY, exercises: [...PEITO_DAY.exercises, { ...PEITO_DAY.exercises[0], exerciseId: theirSupino.id }] }
    const plan: WorkoutPlan = { ...PEITO, id: ids.plan('wp-2'), blocks: [{ ...PEITO.blocks[0], days: [day, restDay('wd-1b'), restDay('wd-1c')], runs: [...PEITO.blocks[0].runs, { ...PEITO.blocks[0].runs[0], exerciseId: theirSupino.id }] }] }
    const error = 'Não foi possível juntar: os exercícios “SUPINO” e “Supino” do ficheiro são ambos o teu “Supino”. Não foi alterado nada.'
    expect(openOn(filled()).restore({ ...EMPTY, exercises: [theirSupino], workoutSessions: [both] }, 'merge')).toEqual({ ok: false, error })
    expect(openOn(filled()).restore({ ...EMPTY, exercises: [theirSupino], workoutPlans: { plans: [plan], activePlanId: null } }, 'merge')).toEqual({ ok: false, error })
  })

  it('names the clash, not the Store it could not read, when a merge clashes in a page that failed to read a Store', () => {
    const storage = failingStorage(filled().data)
    storage.failRead(STORE_ADDRESS.equipment, 'always')
    const page = openOn(storage)
    page.loadAll()
    const theirSupino = { id: ids.exercise('ex-their-supino'), name: 'SUPINO' }
    const both: WorkoutSession = { ...workout('ws-2', theirSupino.id), exercises: [...workout('ws-2', theirSupino.id).exercises, ...workout('ws-2', SUPINO).exercises] }
    expect(page.restore({ ...EMPTY, exercises: [theirSupino], workoutSessions: [both] }, 'merge')).toEqual({
      ok: false,
      error: 'Não foi possível juntar: os exercícios “SUPINO” e “Supino” do ficheiro são ambos o teu “Supino”. Não foi alterado nada.',
    })
    expect(page.unreadStores()).toEqual([STORE_ADDRESS.equipment])
    expect(page.restore(EMPTY, 'merge')).toEqual({ ok: false, error: 'Não foi possível ler os dados deste navegador. Recarrega a página antes de importar. Não foi alterado nada.' })
  })

  it('merges material: new Gyms and own material by id, corrections only for Exercises the user has not corrected, and keeps the active Gym', () => {
    const GINASIO = ids.gym('gym-ginasio')
    const withEquipment = (equipment: EquipmentState) => {
      const storage = filled()
      saveStore(openOn(storage), 'equipment', equipment)
      return storage
    }
    const storage = withEquipment(casaWith({ type: 'setNeeds', name: 'Planks', needs: [ELASTICOS] }))
    const incoming: AppData = {
      ...EMPTY,
      equipment: material(
        { type: 'addGym', gymId: GINASIO, name: 'Ginásio' },
        { type: 'toggleHas', gymId: GINASIO, equipmentId: 'barbell' },
        { type: 'setNeeds', name: 'Planks', needs: ['bench'] },
        { type: 'setNeeds', name: 'Push-Ups', needs: ['bench'] },
      ),
    }
    const once = mergedInto(storage, incoming).equipment
    expect(once.gyms.map((g) => [g.name, g.has])).toEqual([
      ['Casa', []],
      ['Ginásio', ['barbell']],
    ])
    expect(once.activeGymId).toBe(CASA)
    expect([needsOf(once, 'Planks'), needsOf(once, 'Push-Ups')]).toEqual([[ELASTICOS], ['bench']])
    expect(mergedInto(storage, incoming).equipment).toEqual(once)
    expect(mergedInto(withEquipment(freshEquipment()), incoming).equipment.activeGymId).toBe(GINASIO)
  })

  it('refuses a merge whose Material would not read, and writes no Store', () => {
    const storage = filled()
    const old = { ...storage.data }
    const gym = { id: ids.gym('gym-ginasio'), name: 'Ginásio', has: [materialId('mat:fantasma')] }
    const remo = { id: ids.exercise('ex-remo'), name: 'Remo' }
    expect(openOn(storage).restore({ ...EMPTY, exercises: [remo], equipment: { custom: [], gyms: [gym], activeGymId: null, needs: {} } }, 'merge')).toEqual({
      ok: false,
      error: 'Não foi possível juntar: o material do ficheiro entra em conflito com o teu. Não foi alterado nada.',
    })
    expect(storage.data).toEqual(old)
  })

  it('refuses a merge whose Workout Sessions would not read, and writes no Store', () => {
    const storage = filled()
    const old = { ...storage.data }
    const remo = { id: ids.exercise('ex-remo'), name: 'Remo' }
    const early: WorkoutSession = { ...workout('ws-2', remo.id), after: [{ date: date('2026-04-30'), exerciseId: null, note: note('Cansado', '2026-04-30T08:00:00') }] }
    expect(openOn(storage).restore({ ...EMPTY, exercises: [remo], workoutSessions: [early] }, 'merge')).toEqual({
      ok: false,
      error: 'Não foi possível juntar: juntos aos teus, os treinos do ficheiro quebrariam uma regra. Não foi alterado nada.',
    })
    expect(storage.data).toEqual(old)
  })

  it('a session brings the Workout Day name and plan it kept at its start, and one that keeps a plan with no day is refused', () => {
    const theirSupino = { id: ids.exercise('ex-their-supino'), name: 'supino' }
    const planned = { role: 'main', sets: 4, reps: { min: 6, max: 8 } } as const
    const base = workout('ws-2', theirSupino.id)
    const kept: WorkoutSession = { ...base, workoutDayId: ids.day('wd-gone'), dayName: 'Push', exercises: [{ ...base.exercises[0], planned }] }
    const merged = mergedInto(filled(), { ...EMPTY, exercises: [theirSupino], workoutSessions: [kept] }).workoutSessions.find((s) => s.id === kept.id)
    expect(merged).toEqual({ ...kept, exercises: [{ ...kept.exercises[0], exerciseId: SUPINO }] })
    const storage = filled()
    const old = { ...storage.data }
    expect(openOn(storage).restore({ ...EMPTY, exercises: [theirSupino], workoutSessions: [{ ...kept, workoutDayId: null }] }, 'merge')).toEqual({
      ok: false,
      error: 'Não foi possível juntar: juntos aos teus, os treinos do ficheiro quebrariam uma regra. Não foi alterado nada.',
    })
    expect(storage.data).toEqual(old)
  })

  it('keeps the user’s settings, whether the file has its own or none', () => {
    const theirs = settingsAfter({ type: 'setRestLength', role: 'abs', seconds: 30 })
    expect(mergedInto(filled(), { ...EMPTY, settings: theirs }).settings).toEqual(MY_SETTINGS)
    const { file } = openOn(filled()).exportBackup(new Date())
    const { settings: _, ...withoutSettings } = file.stores
    expect(mergedInto(filled(), parsed({ ...file, stores: withoutSettings })).settings).toEqual(MY_SETTINGS)
  })

  it('keeps the user’s progression when the file’s differs', () => {
    const theirs = settingsAfter({ type: 'setNivel', nivel: 'advanced' }, { type: 'setLoadBands', bands: [{ from: 0, step: 2 }] })
    expect(mergedInto(filled(), { ...EMPTY, settings: theirs }).settings.progression).toEqual(MY_SETTINGS.progression)
  })

  it('keeps the user’s automatic rest switch when the file’s differs', () => {
    const theirs = settingsAfter({ type: 'setAutomaticRest', on: false })
    expect(mergedInto(filled(), { ...EMPTY, settings: theirs }).settings.automaticRest).toBe(true)
  })
})
