import { activationByName, catalogMuscle, MUSCLE_GROUPS, REGIONS } from './anatomy.ts'
import type { MuscleGroup } from './anatomy.ts'
import type { Region } from './catalogMuscles.ts'
import { catalogEntry } from './exerciseCatalog.ts'
import type { ExerciseId } from './types.ts'
import { doneSets } from './workouts.ts'
import type { WorkoutDay, WorkoutSession } from './workouts.ts'

interface NamedSets {
  readonly name: string
  readonly sets: number
}

interface MuscleSets {
  readonly muscles: ReadonlyMap<MuscleGroup, number>
  readonly ungrouped: readonly NamedSets[]
}

export interface DayMuscle {
  readonly muscle: MuscleGroup
  readonly sets: number
}

const INDIRECT_SET = 0.5

export function setShares(name: string): readonly DayMuscle[] | null {
  const entry = catalogEntry(name)
  const activation = activationByName(name)
  if (!entry || !activation) return null
  const groups = (regions: readonly Region[]) => new Set(regions.flatMap((r) => REGIONS[r].group ?? []))
  const targeted = groups(activation.target)
  const worked = groups([...activation.target, ...activation.assist])
  const direct = (g: MuscleGroup) => targeted.has(g) && entry.primary.some((m) => m === catalogMuscle(g))
  return MUSCLE_GROUPS.filter((g) => worked.has(g)).map((muscle) => ({ muscle, sets: direct(muscle) ? 1 : INDIRECT_SET }))
}

function muscleSets(items: readonly NamedSets[]): MuscleSets {
  const muscles = new Map(MUSCLE_GROUPS.map((m) => [m, 0]))
  const ungrouped = new Map<string, number>()
  for (const { name, sets } of items) {
    if (sets === 0) continue
    const shares = setShares(name)
    if (!shares) ungrouped.set(name, (ungrouped.get(name) ?? 0) + sets)
    else for (const share of shares) muscles.set(share.muscle, (muscles.get(share.muscle) ?? 0) + sets * share.sets)
  }
  return { muscles, ungrouped: [...ungrouped].map(([name, n]) => ({ name, sets: n })) }
}

const planned = (day: WorkoutDay, nameOf: (id: ExerciseId) => string): NamedSets[] => day.exercises.map((p) => ({ name: nameOf(p.exerciseId), sets: p.sets }))

export const doneMuscleSets = (sessions: readonly WorkoutSession[], nameOf: (id: ExerciseId) => string): MuscleSets =>
  muscleSets(sessions.flatMap((s) => s.exercises.map((e) => ({ name: nameOf(e.exerciseId), sets: doneSets(e) }))))

export function dayMuscleSets(day: WorkoutDay, nameOf: (id: ExerciseId) => string): DayMuscle[] {
  const { muscles } = muscleSets(planned(day, nameOf))
  return MUSCLE_GROUPS.filter((m) => (muscles.get(m) ?? 0) > 0).map((muscle) => ({ muscle, sets: muscles.get(muscle) ?? 0 }))
}

export interface MuscleVolume {
  readonly muscle: MuscleGroup
  readonly sets: number
  readonly days: readonly string[]
}

interface BlockMuscles {
  readonly muscles: readonly MuscleVolume[]
  readonly ungrouped: readonly NamedSets[]
}

export function blockMuscles(days: readonly WorkoutDay[], nameOf: (id: ExerciseId) => string): BlockMuscles {
  const week = muscleSets(days.flatMap((d) => planned(d, nameOf)))
  const trains = days.map((d) => ({ name: d.name, muscles: dayMuscleSets(d, nameOf).map((m) => m.muscle) }))
  return {
    muscles: MUSCLE_GROUPS.map((muscle) => ({ muscle, sets: week.muscles.get(muscle) ?? 0, days: trains.filter((d) => d.muscles.includes(muscle)).map((d) => d.name) })),
    ungrouped: week.ungrouped,
  }
}
