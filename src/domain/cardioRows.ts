import type { ExerciseId } from './types.ts'

interface CardioHolder<E, C extends { readonly at: number }> {
  readonly exercises: readonly E[]
  readonly cardio?: C
}

type CardioRow<E, C> = { readonly kind: 'exercise'; readonly exercise: E } | { readonly kind: 'cardio'; readonly cardio: C }

export function cardioRows<E, C extends { readonly at: number }>(holder: CardioHolder<E, C>): CardioRow<E, C>[] {
  const rows = holder.exercises.map((exercise): CardioRow<E, C> => ({ kind: 'exercise', exercise }))
  if (holder.cardio) rows.splice(holder.cardio.at, 0, { kind: 'cardio', cardio: holder.cardio })
  return rows
}

export function withCardio<T extends { readonly cardio?: { readonly at: number } }>(holder: T, cardio: NonNullable<T['cardio']> | null): Omit<T, 'cardio'> & { readonly cardio?: T['cardio'] } {
  const { cardio: _old, ...rest } = holder
  return cardio === null ? rest : { ...rest, cardio }
}

export function withoutExercise<T extends CardioHolder<{ readonly exerciseId: ExerciseId }, { readonly at: number }>>(holder: T, exerciseId: ExerciseId): T {
  const index = holder.exercises.findIndex((e) => e.exerciseId === exerciseId)
  if (index === -1) return holder
  const exercises = holder.exercises.filter((_, i) => i !== index)
  const { cardio } = holder
  return cardio && index < cardio.at ? { ...holder, exercises, cardio: { ...cardio, at: cardio.at - 1 } } : { ...holder, exercises }
}
