import { catalogById, catalogEntry } from './exerciseCatalog.ts'
import { resolveExercise } from './names.ts'
import { syncRuns } from './exerciseRuns.ts'
import { mint } from './brands.ts'
import { isWorkoutDayId } from './ids.ts'
import type { CatalogId } from './catalogEntries.ts'
import type { ExerciseId, IsoDate, WorkoutBlockId, WorkoutDayId } from './types.ts'
import { SPLIT_IDS } from './workouts.ts'
import type { BlockOf, DaysOf, Exercise, PlanOf, RepRange, RirRange, RirTarget, Role, Split, WorkoutBlock, WorkoutDay, WorkoutPlan } from './workouts.ts'

interface SlotSpec {
  readonly role: Role
  readonly exercise: CatalogId
}

interface DaySpec {
  readonly name: string
  readonly slots: readonly SlotSpec[]
}

type Each<T, V> = { readonly [K in keyof T]: V }
type DaySpecsOf<S extends Split> = Each<DaysOf<S>, DaySpec>

const main = (exercise: CatalogId): SlotSpec => ({ role: 'main', exercise })
const secondary = (exercise: CatalogId): SlotSpec => ({ role: 'secondary', exercise })
const isolation = (exercise: CatalogId): SlotSpec => ({ role: 'isolation', exercise })
const abs = (exercise: CatalogId): SlotSpec => ({ role: 'abs', exercise })

const PPF_DAYS: DaySpecsOf<'ppf'> = [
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
]

const UL_DAYS: DaySpecsOf<'ul'> = [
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
]

export const SPLITS: { readonly [S in Split]: { readonly label: string; readonly days: DaySpecsOf<S> } } = {
  ppf: { label: '3 dias', days: PPF_DAYS },
  ul: { label: '4 dias', days: UL_DAYS },
}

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

const ROLE_RIR: { readonly [R in Role]: RirRange } = {
  main: { min: 2, max: 2 },
  secondary: { min: 2, max: 2 },
  isolation: { min: 1, max: 3 },
  abs: { min: 1, max: 3 },
}

export const LIGHT_RIR_EXTRA = 2

export function withLight(target: RirTarget, light: boolean): RirTarget {
  if (target.light === light) return target
  const shift = light ? LIGHT_RIR_EXTRA : -LIGHT_RIR_EXTRA
  return { min: target.min + shift, max: target.max + shift, light }
}

export const roleRir = (role: Role, light: boolean): RirTarget => withLight({ ...ROLE_RIR[role], light: false }, light)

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

export const blockExercises = (block: WorkoutBlock): ExerciseId[] => [...new Set(daysOf(block).flatMap((d) => d.exercises.map((p) => p.exerciseId)))]

export const withPlan = (plan: WorkoutPlan, fn: <S extends Split>(plan: PlanOf<S>) => PlanOf<S>): WorkoutPlan => (plan.split === 'ppf' ? fn(plan) : fn(plan))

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
): { block: BlockOf<S>; exercises: readonly Exercise[] } {
  let known = exercises
  const idOf = (catalogId: CatalogId): ExerciseId => {
    const resolved = resolveExercise(known, catalogById(catalogId).name, newExerciseId(catalogId))
    if (!resolved) throw new Error(`The catalog Exercise "${catalogId}" has a blank name`)
    known = resolved.exercises
    return resolved.id
  }
  const specs: readonly DaySpec[] = SPLITS[split].days
  const days = specs.map((spec, i) => ({
    id: blockDayId(blockId, i),
    name: spec.name,
    exercises: spec.slots.map((slot) => ({ exerciseId: idOf(slot.exercise), role: slot.role, sets: DEFAULT_SETS, reps: ROLE_REPS[slot.role] })),
  }))
  if (!hasSplitDays(split, days)) throw new Error(`The ${split} template does not have its split's days`)
  const fresh = days.flatMap((d) => d.exercises.map((p) => ({ exerciseId: p.exerciseId, weeks: ROLE_WEEKS[p.role], since })))
  return { block: syncRuns({ id: blockId, name, weeks: DEFAULT_BLOCK_WEEKS, light: false, days, runs: [] }, fresh), exercises: known }
}
