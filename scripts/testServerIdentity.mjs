import { sameFile } from '../server/storeApi.ts'
import { USER_DEV_PORT } from '../server/userDevPort.ts'

export async function answersWith(url, db) {
  try {
    const reply = await fetch(new URL('api/test-server', url), { signal: AbortSignal.timeout(1000) })
    if (!reply.ok) return false
    const held = (await reply.json()).db
    return typeof held === 'string' && sameFile(held, db)
  } catch {
    return false
  }
}

export async function assertTestServer(url, db) {
  if (Number(new URL(url).port) === USER_DEV_PORT) throw new Error(`refusing ${url}: port ${USER_DEV_PORT} is the user's own dev server`)
  if (!(await answersWith(url, db))) throw new Error(`APP_URL ${url} is not a test server holding WORKOUT_DB ${db}: start one with npm run e2e, verify-treino launch.sh or npm run show`)
}
