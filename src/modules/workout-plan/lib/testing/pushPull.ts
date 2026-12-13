const planned = (exerciseId: string, role: string, sets: number) => ({ exerciseId, role, sets, reps: { min: 8, max: 12 } })
const run = (exerciseId: string, weeks: number | null) => ({ exerciseId, weeks, since: '2026-09-07' })

const PUSH = ['old-bench', 'supino', 'old-raises', 'old-pressdowns', 'old-crunches']
const PULL = ['old-rows', 'old-pull-ups', 'old-flyes', 'old-curls', 'old-leg-raises']
const FULL_BODY = ['old-bench', 'old-squats', 'old-rdl']

export const PUSH_PULL_EXERCISES = [
  { id: 'old-bench', name: 'Flat Barbell Bench Press' },
  { id: 'supino', name: 'Supino' },
  { id: 'old-raises', name: 'Dumbbell Lateral Raises' },
  { id: 'old-pressdowns', name: 'Cable Press-Downs' },
  { id: 'old-crunches', name: 'Cable Crunches' },
  { id: 'old-rows', name: 'Bent Over Barbell Rows' },
  { id: 'old-pull-ups', name: 'Pull-Ups' },
  { id: 'old-flyes', name: 'Dumbbell Rear Delt Flyes' },
  { id: 'old-curls', name: 'Standing Barbell Curls' },
  { id: 'old-leg-raises', name: 'Hanging Leg Raises' },
  { id: 'old-squats', name: 'Barbell Squats' },
  { id: 'old-rdl', name: 'Barbell Romanian Deadlifts' },
]

const pushPullBlock = (id: string, light: boolean) => ({
  id,
  name: light ? 'Semana leve' : 'Bloco A',
  weeks: light ? 1 : 8,
  light,
  days: [
    { id: `${id}-push`, name: 'Push', exercises: PUSH.map((e, i) => planned(e, i === 0 ? 'main' : 'isolation', light ? 2 : 4)) },
    { id: `${id}-pull`, name: 'Pull', exercises: PULL.map((e, i) => planned(e, i === 0 ? 'main' : 'isolation', 3)), cardio: { minutes: 20, at: 5 } },
    { id: `${id}-full`, name: 'Full body', exercises: FULL_BODY.map((e) => planned(e, 'main', 3)) },
  ],
  runs: [...new Set([...PUSH, ...PULL, ...FULL_BODY])].map((e) => run(e, e === 'old-bench' ? null : 8)),
})

const upperLowerPlan = {
  id: 'quatro',
  name: 'Quatro dias',
  split: 'ul',
  blocks: [{ id: 'q1', name: 'Bloco A', weeks: 8, light: false, days: ['q1-a', 'q1-b', 'q1-c', 'q1-d'].map((id) => ({ id, name: id, exercises: [planned('old-squats', 'main', 3)] })), runs: [run('old-squats', null)] }],
  start: null,
}

export const pushPullPlans = (version: number) => ({
  version,
  plans: [{ id: 'tres', name: 'Três dias', split: 'ppf', blocks: [pushPullBlock('a', false), pushPullBlock('b', true)], start: { blockId: 'a', since: '2026-09-07' } }, upperLowerPlan],
  activePlanId: 'tres',
})
