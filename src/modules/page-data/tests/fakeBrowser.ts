import { answerList, currentReply, decidePut, parsePut } from '../../../storeProtocol.ts'
import type { Stored } from '../../../storeProtocol.ts'
import { EQUIPMENT_SCHEMA_VERSION } from '../../../domain/equipmentStorage.ts'
import { B, CASA, done, ids, material, pending, run, session, storedPlans, storedSessions, TODAY } from '../../../domain/workoutFixtures.ts'
import { STORE_ADDRESS } from '../../storage/addresses.ts'
import { createStorageWarning } from '../../storage/warning.ts'
import type { BrowserStorage } from '../../storage/storageText.ts'
import { openPageData } from '../pageData.ts'

export function fakeServer(initial: Record<string, Stored> = {}) {
  const stores = new Map(Object.entries(initial))
  const puts: string[] = []
  const server = {
    stores,
    puts,
    up: true,
    broken: false,
    fetch: async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
      if (!server.up) throw new TypeError('Failed to fetch')
      if (server.broken) return Response.json({ error: 'boom' }, { status: 500 })
      const [path, query] = String(url).split('?')
      if (!init?.method && path === '/api/stores') return Response.json(answerList(Object.fromEntries(stores), new URLSearchParams(query).get('have')))
      const key = decodeURIComponent(path.slice('/api/stores/'.length))
      const current = stores.get(key) ?? null
      if (!init?.method) return Response.json(currentReply(current))
      puts.push(key)
      const body = parsePut(String(init.body))
      if (!body) return Response.json({ error: 'bad body' }, { status: 400 })
      const decision = decidePut(current, body.doc, body.baseRev)
      if (decision.outcome === 'conflict') return Response.json(currentReply(current), { status: 409 })
      stores.set(key, { doc: body.doc, rev: decision.rev })
      return Response.json({ rev: decision.rev })
    },
  }
  return server
}

type FakeServer = ReturnType<typeof fakeServer>

const TIMINGS = { debounceMs: 1, retryMs: 60_000, brokenRetryMs: 60_000, pullTimeoutMs: 1000, pushTimeoutMs: 1000 }

const immediately = (run: () => void) => run()

export function open(storage: BrowserStorage | null, server: FakeServer, afterPaint: (run: () => void) => void = immediately) {
  const window = new EventTarget()
  const document = new EventTarget()
  const opening = openPageData({ storage, fetch: server.fetch, timings: TIMINGS, window, document, afterPaint, onExportable: () => {} }, createStorageWarning())
  return { opening, window, document }
}

export const openPage = (storage: BrowserStorage | null, server: FakeServer) => open(storage, server).opening

export const P1 = ids.plan('p1')
export const P2 = ids.plan('p2')
export const GINASIO = ids.gym('gym-ginasio')

const twoPlans = run([
  { type: 'createPlan', planId: P1, blockId: B, name: 'Força', split: 'ppf', today: TODAY },
  { type: 'createPlan', planId: P2, blockId: ids.block('b2'), name: 'Volume', split: 'ppf', today: TODAY },
  { type: 'activatePlan', planId: P1 },
])

export const PLANS_DOC = JSON.stringify(storedPlans(twoPlans.plans, P1))
export const EQUIPMENT_DOC = JSON.stringify({
  version: EQUIPMENT_SCHEMA_VERSION,
  ...material({ type: 'addGym', gymId: CASA, name: 'Casa' }, { type: 'addGym', gymId: GINASIO, name: 'Ginásio' }, { type: 'setActiveGym', gymId: CASA }),
})

export const PUSH = twoPlans.plans[0].blocks[0].days[0]
export const BENCH = PUSH.exercises[0].exerciseId
export const EARLIER = ids.session('s-earlier')
export const LATER = ids.session('s-later')
export const SESSIONS_DOC = JSON.stringify(
  storedSessions([
    session(EARLIER, '2026-10-01', [{ exerciseId: BENCH, sets: [done(7, 60, 2)] }], PUSH.id),
    session(LATER, '2026-10-03', [{ exerciseId: BENCH, sets: [pending(8, 60)] }], PUSH.id),
  ]),
)

export const serverWithData = () =>
  fakeServer({
    [STORE_ADDRESS.workoutPlans]: { doc: PLANS_DOC, rev: 1 },
    [STORE_ADDRESS.equipment]: { doc: EQUIPMENT_DOC, rev: 1 },
  })

export const serverWithSessions = () =>
  fakeServer({
    [STORE_ADDRESS.workoutPlans]: { doc: PLANS_DOC, rev: 1 },
    [STORE_ADDRESS.equipment]: { doc: EQUIPMENT_DOC, rev: 1 },
    [STORE_ADDRESS.workoutSessions]: { doc: SESSIONS_DOC, rev: 1 },
  })
