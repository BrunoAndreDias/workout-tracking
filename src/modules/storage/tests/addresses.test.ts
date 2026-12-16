import { describe, expect, it } from 'vitest'
import source from '../addresses.ts?raw'
import { DEVICE_ADDRESS, isStoreAddress, STORE_ADDRESS, STORE_ADDRESSES } from '../addresses.ts'

describe('the Storage addresses', () => {
  it('match the addresses browsers and the server database already hold, so a renamed constant still finds saved data', () => {
    expect(STORE_ADDRESS).toEqual({
      exercises: 'workout-tracking:exercises',
      workoutPlans: 'workout-tracking:workout-plans',
      workoutSessions: 'workout-tracking:workout-sessions',
      equipment: 'workout-tracking:equipment',
      settings: 'workout-tracking:settings',
    })
    expect(DEVICE_ADDRESS).toEqual({
      theme: 'workout-tracking:theme',
      sync: 'workout-tracking:sync',
      syncedText: 'workout-tracking:synced-text',
      rest: 'workout-tracking:rest',
      sidebar: 'workout-tracking:sidebar',
    })
  })

  it('list the five Store addresses', () => {
    expect(STORE_ADDRESSES).toEqual([
      'workout-tracking:exercises',
      'workout-tracking:workout-plans',
      'workout-tracking:workout-sessions',
      'workout-tracking:equipment',
      'workout-tracking:settings',
    ])
  })

  it('tell a Store address from a device value or a copy kept aside', () => {
    expect(isStoreAddress('workout-tracking:workout-plans')).toBe(true)
    expect(isStoreAddress('workout-tracking:theme')).toBe(false)
    expect(isStoreAddress('workout-tracking:workout-plans:replaced:1')).toBe(false)
  })
})

describe('addresses.ts', () => {
  it('imports nothing, so the Node server can import it without the browser’s domain graph', () => {
    expect(source).not.toMatch(/^import /m)
  })
})
