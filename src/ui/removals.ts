import type { TimedNote } from '../domain/notes.ts'
import { kgText } from '../domain/numbers.ts'
import type { WorkoutDayId } from '../domain/types.ts'
import type { LoggedSet } from '../domain/workouts.ts'
import type { RunState } from '../modules/block-state/index.ts'
import { plural, quoted, SESSIONS_STAY, weeksDone } from './texts.ts'

const holdsData = (set: LoggedSet) => set.done || set.kg !== null || set.reps !== null || set.rir !== null

const listed = (parts: readonly string[]) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}`)

interface ExerciseLogged {
  readonly sets: readonly LoggedSet[]
  readonly note: TimedNote | undefined
  readonly pain: number | null
  readonly afterEffects: number
}

export function removeExerciseQuestion(name: string, exercise: ExerciseLogged): string | null {
  const logged = exercise.sets.filter(holdsData).length
  const lost = [
    ...(logged > 0 ? [plural(logged, 'série registada', 'séries registadas')] : []),
    ...(exercise.note ? ['a nota'] : []),
    ...(exercise.pain === null ? [] : [`a dor registada (${exercise.pain})`]),
    ...(exercise.afterEffects > 0 ? [plural(exercise.afterEffects, 'nota de depois do treino', 'notas de depois do treino')] : []),
  ]
  return lost.length === 0 ? null : `Remover ${quoted(name)}? Perdes ${listed(lost)}.`
}

export function removeSetQuestion(name: string, index: number, set: LoggedSet): string | null {
  if (!holdsData(set)) return null
  const load = set.kg === null ? (set.reps === null ? '' : `${set.reps} reps`) : set.reps === null ? kgText(set.kg) : `${kgText(set.kg)} × ${set.reps}`
  const held = [...(load ? [load] : []), ...(set.rir === null ? [] : [`RIR ${set.rir}`]), ...(set.done ? ['feita'] : [])]
  return `Remover a série ${index + 1} de ${quoted(name)} (${held.join(', ')})?`
}

export const removeCardioQuestion = (minutes: number | null): string | null => (minutes === null ? null : `Remover o cardio e os ${minutes} min registados?`)

export function removePlannedQuestion(name: string, day: { readonly id: WorkoutDayId; readonly name: string }, run: RunState | undefined): string | null {
  if (!run || run.done === 0 || run.dayIds.some((id) => id !== day.id)) return null
  return `Remover ${quoted(name)} de ${day.name}? Perdes a contagem de ${weeksDone(run.done)} até trocar.`
}

export const removeSessionQuestion = (title: string): string => `Eliminar o treino ${quoted(title)}?`

export const removePlanQuestion = (name: string): string => `Eliminar o plano de treino ${quoted(name)}? ${SESSIONS_STAY}`

export const removeBlockQuestion = (name: string): string => `Remover o ${quoted(name)} e os seus dias? ${SESSIONS_STAY}`

export const removeGymQuestion = (name: string): string => `Remover o local ${quoted(name)}?`

export const removeOwnEquipmentQuestion = (name: string): string => `Remover ${quoted(name)}? Sai dos locais e dos exercícios que o pedem.`

export const confirmRemoval = (question: string | null): boolean => question === null || window.confirm(question)
