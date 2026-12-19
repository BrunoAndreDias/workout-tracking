import { isPainful } from '../domain/workouts.ts'
import type { ExerciseRow } from '../modules/workout-session/sessionCard.ts'
import type { DialItem } from './DialButton.tsx'

export const rirItems = (dial: ExerciseRow['dial']): DialItem[] => {
  const top = dial.at(-1)?.rir
  return dial.map(({ rir, inTarget }) => ({ value: rir, text: rir === top ? `${rir}+` : String(rir), tone: inTarget ? 'target' : null }))
}

const PAIN_SCORES = 11

export const PAIN_ITEMS: readonly DialItem[] = Array.from({ length: PAIN_SCORES }, (_, pain) => ({ value: pain, text: String(pain), tone: isPainful(pain) ? 'alarm' : null }))
