import { describe, expect, it } from 'vitest'
import indexHtml from '../../index.html?raw'
import source from './storeKeys.ts?raw'
import { DEVICE_KEY, STORE_KEY } from './storeKeys.ts'

describe('the storage keys', () => {
  it('match the keys browsers and the server database already hold, so a renamed constant still finds saved data', () => {
    expect(STORE_KEY).toEqual({
      exercises: 'workout-tracking:exercises',
      workoutPlans: 'workout-tracking:workout-plans',
      workoutSessions: 'workout-tracking:workout-sessions',
      equipment: 'workout-tracking:equipment',
    })
    expect(DEVICE_KEY).toEqual({
      theme: 'workout-tracking:theme',
      sync: 'workout-tracking:sync',
      syncedText: 'workout-tracking:synced-text',
    })
  })
})

describe('DEVICE_KEY', () => {
  it('is the theme key index.html reads before the bundle loads', () => {
    expect(indexHtml).toContain(`localStorage.getItem('${DEVICE_KEY.theme}')`)
  })
})

describe('storeKeys.ts', () => {
  it('imports nothing, so the Node server can import it without the browser’s domain graph', () => {
    expect(source).not.toMatch(/^import /m)
  })
})
