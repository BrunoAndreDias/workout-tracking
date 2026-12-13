import { withoutEmpty } from '../server/env.ts'

export function e2eEnv(env) {
  const set = withoutEmpty(env)
  return { ...set, SHOTS: set.SHOTS ?? 'e2e/shots' }
}
