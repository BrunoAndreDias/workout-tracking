import { freshEquipment } from '../../../domain/equipment.ts'
import type { EquipmentAction } from '../../../domain/equipment.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { CASA, ELASTICOS, SUPINO, date, ids, material } from '../../../domain/workoutFixtures.ts'
import type { WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { mergeBackup, parseBackup, STORES } from '../session.ts'
import type { AppData, StorageSession } from '../session.ts'

export function quotaStorage(initial: Record<string, string>, failOn: number) {
  const storage = memoryStorage(initial)
  const write = storage.setItem
  let writes = 0
  storage.setItem = (k: string, v: string) => {
    if (++writes === failOn) throw new Error('QuotaExceededError')
    write(k, v)
  }
  return storage
}

export const SUPINO_EXERCISE = { id: SUPINO, name: 'Supino' }
export const PEITO_DAY = { id: ids.day('wd-1'), name: 'Peito', exercises: [{ exerciseId: SUPINO, role: 'main' as const, sets: 3, reps: { min: 8, max: 12 }, weeks: null, since: null }] }
export const restDay = (id: string) => ({ id: ids.day(id), name: id, exercises: [] })
export const PEITO = {
  id: ids.plan('wp-1'),
  name: 'Força',
  split: 'ppf',
  blocks: [{ id: ids.block('wb-1'), name: 'Bloco A', weeks: 1, light: false, days: [PEITO_DAY, restDay('wd-1b'), restDay('wd-1c')] }],
  start: { blockId: ids.block('wb-1'), since: date('2026-05-04') },
} satisfies WorkoutPlan
export const workout = (id: string, exerciseId: ExerciseId): WorkoutSession => ({
  id: ids.session(id),
  date: date('2026-05-01'),
  workoutDayId: null,
  exercises: [{ exerciseId, sets: [{ done: true, reps: 8, kg: 60, rir: null }] }],
})
export const casaWith = (...actions: EquipmentAction[]) => material({ type: 'addGym', gymId: CASA, name: 'Casa' }, { type: 'addCustom', id: ELASTICOS, name: 'Elásticos' }, ...actions)
export const EMPTY: AppData = { exercises: [], workoutPlans: { plans: [], activePlanId: null }, workoutSessions: [], equipment: freshEquipment() }

export function filled(page: StorageSession) {
  const storage = memoryStorage()
  page.saveStore(STORES.exercises, [SUPINO_EXERCISE], storage)
  page.saveStore(STORES.workoutPlans, { plans: [PEITO], activePlanId: PEITO.id }, storage)
  page.saveStore(STORES.workoutSessions, [workout('ws-1', SUPINO)], storage)
  page.saveStore(STORES.equipment, casaWith({ type: 'toggleHas', gymId: CASA, equipmentId: ELASTICOS }), storage)
  return storage
}

export const parsed = (raw: unknown): AppData => {
  const r = parseBackup(raw)
  if (!r.ok) throw new Error(r.error)
  return r.value
}

export const merged = (current: AppData, incoming: AppData): AppData => {
  const r = mergeBackup(current, incoming)
  if (!r.ok) throw new Error(r.error)
  return r.value
}
