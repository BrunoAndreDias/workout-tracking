import { catalogEntry } from '../../../domain/exerciseCatalog.ts'
import type { IsoDate } from '../../../domain/types.ts'
import { knownNames } from '../../../domain/workouts.ts'
import { plannedRows } from './planned.ts'
import { readStores } from './read.ts'
import type { ChartRows, StoredDocuments } from './rows.ts'
import { loggedRows } from './sets.ts'

export function chartRows(docs: StoredDocuments, today: IsoDate): ChartRows {
  const { exercises, plans, sessions } = readStores(docs)
  const nameOf = knownNames(exercises)
  const principal = new Set(plans.plans.flatMap((plan) => plan.blocks.flatMap((b) => b.days.flatMap((d) => d.exercises.filter((p) => p.role === 'main').map((p) => p.exerciseId)))))
  const logged = loggedRows(sessions, plans, nameOf)
  return {
    ...logged,
    planned: plannedRows(plans, sessions, today, nameOf),
    exercises: exercises.map((e) => ({ id: e.id, name: e.name, catalog: catalogEntry(e.name) !== undefined, principal: principal.has(e.id) })),
  }
}
