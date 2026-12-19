export const SESSION_RULES = {
  names: 'an Exercise name is not blank',
  exerciseIdTaken: 'a new Exercise id is not taken',
  knownExercise: 'the Exercise is in the session',
  knownSet: 'the set is in its Exercise',
  kg: 'kg are 0 to 9999, or none',
  reps: 'reps are whole, 0 to 9999, or none',
  rir: 'RIR is whole, 0 to 10',
  pain: 'a pain score is whole, 0 to 10',
  lowerLoad: 'a lower-load mark is true, on an Exercise with pain above 5',
  doneSet: 'a done set has reps',
  cardio: 'the session has a Cardio',
  cardioMinutes: 'logged Cardio minutes are whole, 0 to 9999, or none',
  cardioDone: 'a done Cardio has minutes',
  afterEffectFits: 'an After-effect is dated after its session, on the session or one of its Exercises',
  target: 'a target’s kg, reps and RIR are in range, and its RIR range runs upward',
  targetLight: 'a target is marked light with true, or not at all',
  reason: 'a reason is text',
  planned: 'a kept plan has a Role, 1 to 9999 sets and a rep range',
  dayName: 'a kept Workout Day name is not blank',
  keptPlan: 'only a session started from a Workout Day keeps its plan',
  onceInSession: 'an Exercise appears once in a session',
  supersetShape: 'a superset holds two or more Exercises of the session, each in at most one superset, with a whole offset',
  oneAfterEffect: 'one After-effect per date and Exercise',
  cardioPlace: 'a Cardio sits among the session’s rows',
  sessionIds: 'session ids are unique',
  startedDay: 'a started day is in the current block of the active plan',
} as const

export type SessionRule = (typeof SESSION_RULES)[keyof typeof SESSION_RULES]

export type Edited<T> = { readonly kind: 'edited'; readonly value: T } | { readonly kind: 'refused'; readonly rule: SessionRule }

export const edited = <T>(value: T): Edited<T> => ({ kind: 'edited', value })

export const refusedBy = <T>(rule: SessionRule): Edited<T> => ({ kind: 'refused', rule })

export const thenEdit = <T, U>(was: Edited<T>, fn: (value: T) => U): Edited<U> => (was.kind === 'refused' ? was : edited(fn(was.value)))
