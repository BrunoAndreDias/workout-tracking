import type { CatalogId } from './catalogEntries.ts'
import { mapSame } from './mapSame.ts'
import { SPLIT_IDS } from './workouts.ts'
import type { BlockOf, DaysOf, PlanOf, RepRange, Role, Split, WorkoutBlock, WorkoutDay, WorkoutPlan } from './workouts.ts'

interface SlotSpec {
  readonly role: Role
  readonly exercise: CatalogId
}

export interface DaySpec {
  readonly name: string
  readonly slots: readonly SlotSpec[]
}

const main = (exercise: CatalogId): SlotSpec => ({ role: 'main', exercise })
const secondary = (exercise: CatalogId): SlotSpec => ({ role: 'secondary', exercise })
const isolation = (exercise: CatalogId): SlotSpec => ({ role: 'isolation', exercise })
const abs = (exercise: CatalogId): SlotSpec => ({ role: 'abs', exercise })

const ULF_DAYS = [
  {
    name: 'Upper',
    slots: [
      main('flat-barbell-bench-press'),
      main('bent-over-barbell-rows'),
      secondary('standing-overhead-barbell-press'),
      secondary('pull-ups'),
      isolation('dumbbell-lateral-raises'),
      isolation('standing-barbell-curls'),
      isolation('cable-press-downs'),
      abs('cable-crunches'),
    ],
  },
  {
    name: 'Lower',
    slots: [
      main('barbell-squats'),
      main('barbell-romanian-deadlifts'),
      secondary('leg-press'),
      secondary('leg-curls'),
      isolation('leg-extensions'),
      isolation('standing-calf-raises'),
      abs('hanging-leg-raises'),
    ],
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
      isolation('flat-dumbbell-flyes'),
      isolation('dumbbell-lateral-raises'),
    ],
  },
  {
    name: 'Lower A',
    slots: [
      main('barbell-squats'),
      main('barbell-romanian-deadlifts'),
      secondary('single-leg-dumbbell-romanian-deadlifts'),
      secondary('dumbbell-step-ups'),
      isolation('dumbbell-lunges'),
      isolation('standing-dumbbell-calf-raises'),
      isolation('cable-pull-throughs'),
      abs('cable-crunches'),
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
      isolation('overhead-cable-triceps-extensions'),
      isolation('dumbbell-rear-delt-flyes'),
    ],
  },
  {
    name: 'Lower B',
    slots: [
      main('barbell-romanian-deadlifts'),
      main('barbell-squats'),
      secondary('dumbbell-split-squats'),
      secondary('single-leg-dumbbell-romanian-deadlifts'),
      isolation('dumbbell-goblet-squats'),
      isolation('standing-dumbbell-calf-raises'),
      abs('hanging-leg-raises'),
    ],
  },
] as const satisfies readonly DaySpec[]

export const SPLITS = {
  ulf: { label: '3 dias', days: ULF_DAYS },
  ul: { label: '4 dias', days: UL_DAYS },
} as const satisfies { readonly [S in Split]: { readonly label: string; readonly days: readonly DaySpec[] } }

export type SplitTemplates = typeof SPLITS

export const PLAN_LAYOUTS = ['varied', 'repeated'] as const
export type PlanLayout = (typeof PLAN_LAYOUTS)[number]

export const templateDays = (split: Split, layout: PlanLayout): readonly DaySpec[] => {
  const days: readonly DaySpec[] = SPLITS[split].days
  if (split !== 'ul' || layout === 'varied') return days
  return days.map((day, i) => {
    const first = days[i - 2]
    return first ? { name: day.name, slots: first.slots } : day
  })
}

export const isSplit = (v: unknown): v is Split => typeof v === 'string' && Object.hasOwn(SPLITS, v)

export const ROLE_REPS: { readonly [R in Role]: RepRange } = {
  main: { min: 6, max: 8 },
  secondary: { min: 8, max: 10 },
  isolation: { min: 10, max: 15 },
  abs: { min: 10, max: 15 },
}

export const ACCESSORY_WEEKS = 12

export const ROLE_WEEKS: { readonly [R in Role]: number | null } = {
  main: null,
  secondary: ACCESSORY_WEEKS,
  isolation: ACCESSORY_WEEKS,
  abs: ACCESSORY_WEEKS,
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

export const DEFAULT_BLOCK_WEEKS = 12

export const DEFAULT_LIGHT_EVERY = 6

export const splitForDayCount = (n: number): Split | null => SPLIT_IDS.find((s) => SPLITS[s].days.length === n) ?? null

const sameDayCount = <S extends Split>(days: readonly WorkoutDay[], like: DaysOf<S>): days is DaysOf<S> => days.length === like.length

export function mapDays<S extends Split>(block: BlockOf<S>, fn: (day: WorkoutDay, index: number) => WorkoutDay): DaysOf<S> {
  const days = mapSame(block.days, fn)
  if (!sameDayCount(days, block.days)) throw new Error('Mapping the days of a block changed their count')
  return days
}

export const daysOf = (block: WorkoutBlock): readonly WorkoutDay[] => block.days

export const blocksOf = (plan: WorkoutPlan): readonly WorkoutBlock[] => plan.blocks

export function forSplit<R>(split: Split, make: <S extends Split>(split: S) => R): R {
  switch (split) {
    case 'ulf':
      return make('ulf')
    case 'ul':
      return make('ul')
  }
}

export function withPlan(plan: WorkoutPlan, fn: <S extends Split>(plan: PlanOf<S>) => PlanOf<S>): WorkoutPlan {
  switch (plan.split) {
    case 'ulf':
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
