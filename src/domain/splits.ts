import { catalogById, catalogEntry } from './exerciseCatalog.ts'
import { resolveExercise } from './names.ts'
import { syncRuns } from './exerciseRuns.ts'
import { mint } from './brands.ts'
import { isWorkoutDayId } from './ids.ts'
import type { CatalogId } from './catalogEntries.ts'
import type { ExerciseId, IsoDate, WorkoutBlockId, WorkoutDayId } from './types.ts'
import { SPLIT_IDS } from './workouts.ts'
import type { BlockOf, DaysOf, Exercise, PlanOf, RepRange, Role, Split, WorkoutBlock, WorkoutDay, WorkoutPlan } from './workouts.ts'

interface SlotSpec {
  readonly role: Role
  readonly exercise: CatalogId
}

interface DaySpec {
  readonly name: string
  readonly slots: readonly SlotSpec[]
}


const main = (exercise: CatalogId): SlotSpec => ({ role: 'main', exercise })
const secondary = (exercise: CatalogId): SlotSpec => ({ role: 'secondary', exercise })
const isolation = (exercise: CatalogId): SlotSpec => ({ role: 'isolation', exercise })
const abs = (exercise: CatalogId): SlotSpec => ({ role: 'abs', exercise })

const PPF_DAYS = [
  {
    name: 'Push',
    slots: [main('flat-barbell-bench-press'), secondary('standing-overhead-barbell-press'), isolation('dumbbell-lateral-raises'), isolation('cable-press-downs'), abs('cable-crunches')],
  },
  {
    name: 'Pull',
    slots: [main('bent-over-barbell-rows'), secondary('pull-ups'), isolation('dumbbell-rear-delt-flyes'), isolation('standing-barbell-curls'), abs('hanging-leg-raises')],
  },
  {
    name: 'Full body',
    slots: [
      main('flat-barbell-bench-press'),
      main('pull-ups'),
      main('barbell-squats'),
      secondary('bent-over-barbell-rows'),
      secondary('standing-overhead-barbell-press'),
      secondary('barbell-romanian-deadlifts'),
      isolation('standing-barbell-curls'),
      isolation('cable-press-downs'),
      isolation('standing-calf-raises'),
    ],
  },
] as const satisfies readonly DaySpec[]

const UL_DAYS = [
  {
    name: 'Upper A',
    slots: [
      main('flat-barbell-bench-press'),
      main('bent-over-barbell-rows'),
      secondary('pull-ups'),
      secondary('standing-overhead-barbell-press'),
      isolation('standing-barbell-curls'),
      isolation('cable-press-downs'),
      abs('cable-crunches'),
      abs('hanging-leg-raises'),
    ],
  },
  {
    name: 'Lower A',
    slots: [
      main('barbell-squats'),
      main('barbell-romanian-deadlifts'),
      secondary('leg-curls'),
      secondary('leg-press'),
      isolation('leg-extensions'),
      isolation('standing-calf-raises'),
      abs('cable-crunches'),
      abs('hanging-leg-raises'),
    ],
  },
  {
    name: 'Upper B',
    slots: [
      main('standing-overhead-barbell-press'),
      main('pull-ups'),
      secondary('seated-cable-rows'),
      secondary('incline-dumbbell-bench-press'),
      isolation('dumbbell-lateral-raises'),
      isolation('hammer-curls'),
      abs('cable-crunches'),
      abs('hanging-leg-raises'),
    ],
  },
  {
    name: 'Lower B',
    slots: [
      main('barbell-romanian-deadlifts'),
      main('barbell-squats'),
      secondary('dumbbell-split-squats'),
      secondary('leg-curls'),
      isolation('leg-extensions'),
      isolation('standing-calf-raises'),
      abs('cable-crunches'),
      abs('hanging-leg-raises'),
    ],
  },
] as const satisfies readonly DaySpec[]

export const SPLITS = {
  ppf: { label: '3 dias', days: PPF_DAYS },
  ul: { label: '4 dias', days: UL_DAYS },
} as const satisfies { readonly [S in Split]: { readonly label: string; readonly days: readonly DaySpec[] } }

export type SplitTemplates = typeof SPLITS

export const isSplit = (v: unknown): v is Split => typeof v === 'string' && Object.hasOwn(SPLITS, v)

export const ROLE_REPS: { readonly [R in Role]: RepRange } = {
  main: { min: 6, max: 8 },
  secondary: { min: 8, max: 10 },
  isolation: { min: 10, max: 15 },
  abs: { min: 10, max: 15 },
}

export const ROLE_WEEKS: { readonly [R in Role]: number | null } = {
  main: null,
  secondary: 8,
  isolation: 8,
  abs: 8,
}

export const ROLE_LABEL: { readonly [R in Role]: string } = {
  main: 'Principal',
  secondary: 'Secundário',
  isolation: 'Isolamento',
  abs: 'Abs',
}

export const isRole = (v: unknown): v is Role => typeof v === 'string' && Object.hasOwn(ROLE_LABEL, v)

export const DEFAULT_SETS = 3

export const LIGHT_RIR_EXTRA = 2

const DEFAULT_BLOCK_WEEKS = 8

export function defaultRole(name: string): Role {
  const entry = catalogEntry(name)
  if (!entry) return 'isolation'
  return entry.pattern === 'core' ? 'abs' : entry.kind === 'compound' ? 'secondary' : 'isolation'
}

export const splitForDayCount = (n: number): Split | null => SPLIT_IDS.find((s) => SPLITS[s].days.length === n) ?? null

const sameDayCount = <S extends Split>(days: readonly WorkoutDay[], like: DaysOf<S>): days is DaysOf<S> => days.length === like.length

export function mapDays<S extends Split>(block: BlockOf<S>, fn: (day: WorkoutDay, index: number) => WorkoutDay): DaysOf<S> {
  const days = block.days.map(fn)
  if (!sameDayCount(days, block.days)) throw new Error('Mapping the days of a block changed their count')
  return days
}

export const daysOf = (block: WorkoutBlock): readonly WorkoutDay[] => block.days

export const blocksOf = (plan: WorkoutPlan): readonly WorkoutBlock[] => plan.blocks

export function forSplit<R>(split: Split, make: <S extends Split>(split: S) => R): R {
  switch (split) {
    case 'ppf':
      return make('ppf')
    case 'ul':
      return make('ul')
  }
}

export function withPlan(plan: WorkoutPlan, fn: <S extends Split>(plan: PlanOf<S>) => PlanOf<S>): WorkoutPlan {
  switch (plan.split) {
    case 'ppf':
      return fn(plan)
    case 'ul':
      return fn(plan)
  }
}

export const hasSplitDays = <S extends Split>(split: S, days: readonly WorkoutDay[]): days is DaysOf<S> => days.length === SPLITS[split].days.length

export const templateDayNames = (split: Split): readonly string[] => {
  const days: readonly DaySpec[] = SPLITS[split].days
  return days.map((d) => d.name)
}

export const blockDayId = (blockId: WorkoutBlockId, index: number): WorkoutDayId => mint(`${blockId}-d${index + 1}`, isWorkoutDayId)

export function templateBlock<S extends Split>(
  split: S,
  blockId: WorkoutBlockId,
  name: string,
  since: IsoDate,
  exercises: readonly Exercise[],
  newExerciseId: (catalogId: CatalogId) => ExerciseId,
): { block: BlockOf<S>; exercises: readonly Exercise[] } | null {
  let known = exercises
  let refused = false
  const idOf = (catalogId: CatalogId): ExerciseId => {
    const fresh = newExerciseId(catalogId)
    const resolved = resolveExercise(known, catalogById(catalogId).name, fresh)
    if (!resolved) {
      refused = true
      return fresh
    }
    known = resolved.exercises
    return resolved.id
  }
  const specs: readonly DaySpec[] = SPLITS[split].days
  const days = specs.map((spec, i) => ({
    id: blockDayId(blockId, i),
    name: spec.name,
    exercises: spec.slots.map((slot) => ({ exerciseId: idOf(slot.exercise), role: slot.role, sets: DEFAULT_SETS, reps: ROLE_REPS[slot.role] })),
  }))
  if (refused) return null
  if (!hasSplitDays(split, days)) throw new Error(`The ${split} template does not have its split's days`)
  const fresh = days.flatMap((d) => d.exercises.map((p) => ({ exerciseId: p.exerciseId, weeks: ROLE_WEEKS[p.role], since })))
  return { block: syncRuns({ id: blockId, name, weeks: DEFAULT_BLOCK_WEEKS, light: false, days, runs: [] }, fresh), exercises: known }
}
