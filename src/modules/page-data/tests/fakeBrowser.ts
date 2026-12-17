import { memoryStoreServer } from '../../store-server/testing.ts'
import type { MemoryStoreServer } from '../../store-server/testing.ts'
import { EQUIPMENT_SCHEMA_VERSION } from '../../equipment/equipmentDocument.ts'
import { B, done, ids, pending, session, TODAY } from '../../../domain/workoutFixtures.ts'
import { storedSessions } from '../../workout-session/testing.ts'
import { CASA, material } from '../../equipment/testing.ts'
import { NO_PLANS, plansAfter } from '../../workout-plan/plansAfter.ts'
import { plansToDoc, WORKOUT_PLANS_SCHEMA_VERSION } from '../../workout-plan/plansDocument.ts'
import { EXERCISES_SCHEMA_VERSION } from '../../../domain/workoutStorage.ts'
import { STORE_ADDRESS } from '../../storage/addresses.ts'
import { createStorageWarning } from '../../storage/warning.ts'
import type { BrowserStorage } from '../../storage/storageText.ts'
import { openPageData } from '../pageData.ts'
import { SETTINGS_SCHEMA_VERSION, settingsToDoc } from '../../settings/settings.ts'
import { settingsAfter } from '../../settings/settingsAfter.ts'

const TIMINGS = { debounceMs: 1, retryMs: 60_000, brokenRetryMs: 60_000 }

const immediately = (run: () => void) => run()

export function open(storage: BrowserStorage | null, server: MemoryStoreServer, afterPaint: (run: () => void) => void = immediately) {
  const window = new EventTarget()
  const document = new EventTarget()
  const opening = openPageData({ storage, server, timings: TIMINGS, window, document, afterPaint, onExportable: () => {} }, createStorageWarning())
  return { opening, window, document }
}

export const openPage = (storage: BrowserStorage | null, server: MemoryStoreServer) => open(storage, server).opening

export const P1 = ids.plan('p1')
export const P2 = ids.plan('p2')
export const GINASIO = ids.gym('gym-ginasio')

const twoPlans = plansAfter([
  { type: 'createPlan', planId: P1, blockId: B, name: 'Força', split: 'ulf', layout: 'varied', today: TODAY },
  { type: 'createPlan', planId: P2, blockId: ids.block('b2'), name: 'Volume', split: 'ulf', layout: 'varied', today: TODAY },
  { type: 'activatePlan', planId: P1 },
], NO_PLANS)

export const EXERCISES_DOC = JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises: twoPlans.exercises })
export const PLANS_DOC = JSON.stringify({ version: WORKOUT_PLANS_SCHEMA_VERSION, ...plansToDoc(twoPlans) })
export const EQUIPMENT_DOC = JSON.stringify({
  version: EQUIPMENT_SCHEMA_VERSION,
  ...material({ type: 'addGym', gymId: CASA, name: 'Casa' }, { type: 'addGym', gymId: GINASIO, name: 'Ginásio' }, { type: 'setActiveGym', gymId: CASA }),
})

export const SETTINGS_DOC = JSON.stringify({ version: SETTINGS_SCHEMA_VERSION, ...settingsToDoc(settingsAfter({ type: 'setRestLength', role: 'main', seconds: 240 })) })

export const UPPER = twoPlans.plans[0].blocks[0].days[0]
export const BENCH = UPPER.exercises[0].exerciseId
export const EARLIER = ids.session('s-earlier')
export const LATER = ids.session('s-later')
export const SESSIONS_DOC = JSON.stringify(
  storedSessions([
    session(EARLIER, '2026-10-01', [{ exerciseId: BENCH, sets: [done(7, 60, 2)] }], UPPER.id),
    session(LATER, '2026-10-03', [{ exerciseId: BENCH, sets: [pending(8, 60)] }], UPPER.id),
  ]),
)

export const serverWithData = () =>
  memoryStoreServer({
    [STORE_ADDRESS.exercises]: { doc: EXERCISES_DOC, rev: 1 },
    [STORE_ADDRESS.workoutPlans]: { doc: PLANS_DOC, rev: 1 },
    [STORE_ADDRESS.equipment]: { doc: EQUIPMENT_DOC, rev: 1 },
    [STORE_ADDRESS.settings]: { doc: SETTINGS_DOC, rev: 1 },
  })

export const serverWithSessions = () =>
  memoryStoreServer({
    [STORE_ADDRESS.exercises]: { doc: EXERCISES_DOC, rev: 1 },
    [STORE_ADDRESS.workoutPlans]: { doc: PLANS_DOC, rev: 1 },
    [STORE_ADDRESS.equipment]: { doc: EQUIPMENT_DOC, rev: 1 },
    [STORE_ADDRESS.workoutSessions]: { doc: SESSIONS_DOC, rev: 1 },
  })
