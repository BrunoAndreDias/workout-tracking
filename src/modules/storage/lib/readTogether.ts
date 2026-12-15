import type { CopyReason } from './persistence.ts'
import { mapStores, parseStoredText, storeDef, STORE_NAMES, STORES } from './stores.ts'
import type { AppData, DocumentRead, StoreDef, StoreName } from './stores.ts'
import { expectPresent } from '../../../domain/expectPresent.ts'
import { planExerciseIds, sessionExerciseIds, unknownExerciseId } from '../../../domain/workouts.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { upperLowerPlans } from '../../workout-plan/plansDocument.ts'

export const REFUSED_READ = { refused: true } as const

export type StoredText = string | null | typeof REFUSED_READ

export type StoreTexts = { readonly [N in StoreName]: StoredText }

export const storeTexts = (textOf: (name: StoreName) => StoredText): StoreTexts => ({
  exercises: textOf('exercises'),
  workoutPlans: textOf('workoutPlans'),
  workoutSessions: textOf('workoutSessions'),
  equipment: textOf('equipment'),
  settings: textOf('settings'),
})

export type StoreResult = { readonly kind: 'read' | 'absent' | 'retired' | 'unread' } | { readonly kind: 'unreadable'; readonly rule: string } | { readonly kind: 'unknownExercise'; readonly id: ExerciseId }

interface PutAside {
  readonly store: StoreName
  readonly text: string
  readonly reason: CopyReason
}

export interface StoresRead {
  readonly data: AppData
  readonly results: { readonly [N in StoreName]: StoreResult }
  readonly readFrom: ReadonlyMap<StoreName, string>
  readonly putAside: readonly PutAside[]
  readonly toSave: readonly StoreName[]
}

type Read<T> = { readonly kind: 'refused' } | DocumentRead<T>

type Reads = { readonly [N in StoreName]: Read<AppData[N]> }

const readOne = <N extends StoreName>(name: N, text: StoredText): Read<AppData[N]> =>
  typeof text === 'string' || text === null ? parseStoredText(storeDef(name), text) : { kind: 'refused' }

function resultOf(read: Read<unknown>): StoreResult {
  if (read.kind === 'refused') return { kind: 'unread' }
  return read.kind === 'unreadable' ? { kind: 'unreadable', rule: read.rule } : { kind: read.kind }
}

function valueOf<T>(def: StoreDef<T>, read: Read<T>): T {
  switch (read.kind) {
    case 'absent':
    case 'retired':
    case 'read':
      return read.value
    case 'refused':
    case 'unreadable':
      return def.fresh()
  }
}

const REFERRING = ['workoutPlans', 'workoutSessions'] as const

function exerciseMisses(data: AppData) {
  const ids = { workoutPlans: planExerciseIds(data.workoutPlans.plans), workoutSessions: sessionExerciseIds(data.workoutSessions) }
  return REFERRING.flatMap((store) => {
    const id = unknownExerciseId(data.exercises, ids[store])
    return id === undefined ? [] : [{ store, id }]
  })
}

export function readStoresTogether(texts: StoreTexts): StoresRead {
  const reads: Reads = {
    exercises: readOne('exercises', texts.exercises),
    workoutPlans: readOne('workoutPlans', texts.workoutPlans),
    workoutSessions: readOne('workoutSessions', texts.workoutSessions),
    equipment: readOne('equipment', texts.equipment),
    settings: readOne('settings', texts.settings),
  }
  const results: { [N in StoreName]: StoreResult } = {
    exercises: resultOf(reads.exercises),
    workoutPlans: resultOf(reads.workoutPlans),
    workoutSessions: resultOf(reads.workoutSessions),
    equipment: resultOf(reads.equipment),
    settings: resultOf(reads.settings),
  }
  const putAside: PutAside[] = []
  const readFrom = new Map<StoreName, string>()
  const toSave = new Set<StoreName>()
  for (const store of STORE_NAMES) {
    const read = reads[store]
    if (read.kind === 'retired' || read.kind === 'unreadable') putAside.push({ store, text: read.text, reason: 'unreadable' })
    if (read.kind !== 'read') continue
    if (read.migrated) {
      putAside.push({ store, text: read.text, reason: 'migrated' })
      toSave.add(store)
    } else if (read.repaired) putAside.push({ store, text: read.text, reason: 'repaired' })
    else readFrom.set(store, read.text)
  }
  let data = mapStores((name, def) => valueOf(def, reads[name]))

  const misses = exerciseMisses(data)
  for (const { store, id } of misses) {
    toSave.delete(store)
    readFrom.delete(store)
    if (reads.exercises.kind === 'refused') {
      results[store] = { kind: 'unread' }
      continue
    }
    results[store] = { kind: 'unknownExercise', id }
    const read = reads[store]
    putAside.push({ store, text: expectPresent(read.kind === 'read' ? read.text : undefined), reason: 'unreadable' })
  }
  data = misses.reduce<AppData>((d, { store }) => ({ ...d, [store]: STORES[store].fresh() }), data)

  const plans = reads.workoutPlans
  const converted = upperLowerPlans(plans.kind === 'read' ? plans.doc : undefined, data.workoutPlans, data.exercises)
  if (converted !== null) {
    readFrom.delete('workoutPlans')
    toSave.add('workoutPlans')
    if (converted.exercises !== data.exercises) {
      const exercises = reads.exercises
      if (exercises.kind === 'read' && !exercises.migrated) putAside.push({ store: 'exercises', text: exercises.text, reason: 'migrated' })
      readFrom.delete('exercises')
      toSave.add('exercises')
    }
    data = { ...data, exercises: converted.exercises, workoutPlans: { plans: converted.plans, activePlanId: converted.activePlanId } }
  }

  return { data, results, readFrom, putAside, toSave: STORE_NAMES.filter((name) => toSave.has(name)) }
}
