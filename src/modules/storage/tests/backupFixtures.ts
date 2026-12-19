import { freshEquipment } from '../../equipment/equipment.ts'
import type { EquipmentAction } from '../../equipment/equipmentChange.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { SUPINO, date, ids } from '../../../domain/workoutFixtures.ts'
import { CASA, ELASTICOS, material } from '../../equipment/testing.ts'
import type { WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'
import { memoryStorage } from '../memoryStorage.ts'
import { freshSettings } from '../../settings/settings.ts'
import { settingsAfter } from '../../settings/settingsAfter.ts'
import type { BrowserStorage } from '../storageText.ts'
import { parseBackup } from '../session.ts'
import type { AppData } from '../session.ts'
import { openOn } from './pages.ts'
import { saveStore } from '../testing.ts'

export const SUPINO_EXERCISE = { id: SUPINO, name: 'Supino' }
export const PEITO_DAY = { id: ids.day('wd-1'), name: 'Peito', exercises: [{ exerciseId: SUPINO, role: 'main' as const, sets: 3, reps: { min: 8, max: 12 } }] }
export const restDay = (id: string) => ({ id: ids.day(id), name: id, exercises: [] })
export const PEITO = {
  id: ids.plan('wp-1'),
  name: 'Força',
  split: 'ulf',
  blocks: [{ id: ids.block('wb-1'), name: 'Bloco A', weeks: 1, lightEvery: null, days: [PEITO_DAY, restDay('wd-1b'), restDay('wd-1c')], runs: [{ exerciseId: SUPINO, weeks: null, since: date('2026-05-04') }] }],
  start: { blockId: ids.block('wb-1'), since: date('2026-05-04') },
  earlyLight: [],
} satisfies WorkoutPlan
export const workout = (id: string, exerciseId: ExerciseId): WorkoutSession => ({
  id: ids.session(id),
  date: date('2026-05-01'),
  workoutDayId: null,
  exercises: [{ exerciseId, sets: [{ done: true, reps: 8, kg: 60, rir: null }] }],
})
export const casaWith = (...actions: EquipmentAction[]) => material({ type: 'addGym', gymId: CASA, name: 'Casa' }, { type: 'addCustom', id: ELASTICOS, name: 'Elásticos' }, ...actions)
export const MY_SETTINGS = settingsAfter({ type: 'setRestLength', role: 'main', seconds: 240 })
export const EMPTY: AppData = { exercises: [], workoutPlans: { plans: [], activePlanId: null }, workoutSessions: [], equipment: freshEquipment(), settings: freshSettings() }

export function filled() {
  const storage = memoryStorage({})
  const page = openOn(storage)
  saveStore(page, 'exercises', [SUPINO_EXERCISE])
  saveStore(page, 'workoutPlans', { plans: [PEITO], activePlanId: PEITO.id })
  saveStore(page, 'workoutSessions', [workout('ws-1', SUPINO)])
  saveStore(page, 'equipment', casaWith({ type: 'toggleHas', gymId: CASA, equipmentId: ELASTICOS }))
  saveStore(page, 'settings', MY_SETTINGS)
  return storage
}

export const parsed = (raw: unknown): AppData => {
  const r = parseBackup(raw)
  if (!r.ok) throw new Error(r.error)
  return r.value
}

export const mergedInto = (storage: BrowserStorage, incoming: AppData): AppData => {
  const r = openOn(storage).restore(incoming, 'merge')
  if (!r.ok) throw new Error(r.error)
  return openOn(storage).loadAll()
}
