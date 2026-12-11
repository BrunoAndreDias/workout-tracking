import { describe, expect, it } from 'vitest'
import { SUPINO } from '../../../domain/workoutFixtures.ts'
import { nudge } from '../restTimer.ts'
import type { Rest } from '../restTimer.ts'
import { restSignals } from '../restSignals.ts'
import { fakeDevice } from './deviceFixtures.ts'
import { NOW, S1 } from './restFixtures.ts'

const rest: Rest = { sessionId: S1, exerciseId: SUPINO, setIndex: 0, startedAt: NOW, endsAt: NOW + 180_000, total: 180_000 }
const ignoreGone = () => {}

describe('the end of the ended window', () => {
  it('reports the rest gone 4 s after its end and lets the wake lock go, with no bar on screen to notice', async () => {
    const device = fakeDevice(NOW)
    let gone = 0
    const signals = restSignals(device, () => gone++)
    signals.follow(rest, true)
    await device.settle()
    device.runFor(183_999)
    await device.settle()
    expect([gone, device.held()]).toEqual([0, 1])
    device.runFor(1)
    await device.settle()
    expect([gone, device.held()]).toEqual([1, 0])
    device.runFor(600_000)
    expect(gone).toBe(1)
  })

  it('reports nothing for a rest dismissed before then, and times a nudged rest from its new end', () => {
    const device = fakeDevice(NOW)
    let gone = 0
    const signals = restSignals(device, () => gone++)
    signals.follow(rest, true)
    signals.follow(null, true)
    device.runFor(600_000)
    expect(gone).toBe(0)

    const next = { ...rest, startedAt: device.now(), endsAt: device.now() + 180_000 }
    signals.follow(next, true)
    signals.follow(nudge(next, 15, device.now()), true)
    device.runFor(198_999)
    expect(gone).toBe(0)
    device.runFor(1)
    expect(gone).toBe(1)
  })
})

describe('the beep at the end of a rest', () => {
  it('plays a triple tone once, at the end, with Som on', () => {
    const device = fakeDevice(NOW)
    const signals = restSignals(device, ignoreGone)
    signals.unlock()
    signals.follow(rest, true)
    device.runFor(179_999)
    expect(device.tones()).toBe(0)
    device.runFor(1)
    expect(device.tones()).toBe(3)
    device.runFor(600_000)
    expect(device.tones()).toBe(3)
  })

  it('never plays with Som off, and reads Som at the end, not at the start', () => {
    const device = fakeDevice(NOW)
    const signals = restSignals(device, ignoreGone)
    signals.follow(rest, false)
    device.runFor(180_000)
    expect(device.tones()).toBe(0)

    const next = { ...rest, startedAt: NOW + 180_000, endsAt: NOW + 360_000 }
    signals.follow(next, false)
    signals.follow(next, true)
    device.runFor(180_000)
    expect(device.tones()).toBe(3)
  })

  it('plays nothing for a rest dismissed with Saltar or cancelled before its end', () => {
    const device = fakeDevice(NOW)
    const signals = restSignals(device, ignoreGone)
    signals.follow(rest, true)
    device.runFor(60_000)
    signals.follow(null, true)
    device.runFor(600_000)
    expect(device.tones()).toBe(0)
  })

  it('moves with +15 and −15, and ticking another set times the new rest alone', () => {
    const device = fakeDevice(NOW)
    const signals = restSignals(device, ignoreGone)
    signals.follow(rest, true)
    const longer = nudge(rest, 15, NOW)
    signals.follow(longer, true)
    device.runFor(180_000)
    expect(device.tones()).toBe(0)
    device.runFor(15_000)
    expect(device.tones()).toBe(3)

    const second = { ...rest, setIndex: 1, startedAt: device.now(), endsAt: device.now() + 90_000 }
    signals.follow(second, true)
    signals.follow({ ...second, setIndex: 2, endsAt: device.now() + 120_000 }, true)
    device.runFor(90_000)
    expect(device.tones()).toBe(3)
    device.runFor(30_000)
    expect(device.tones()).toBe(6)
  })

  it('stays silent when the rest ends while the page is hidden, and when the page comes back after the end', () => {
    const device = fakeDevice(NOW)
    const signals = restSignals(device, ignoreGone)
    signals.follow(rest, true)
    device.hide()
    device.runFor(180_000)
    device.show()
    expect(device.tones()).toBe(0)
  })

  it('stays silent for a timer that fires late because the page slept', () => {
    const device = fakeDevice(NOW)
    const signals = restSignals(device, ignoreGone)
    signals.follow(rest, true)
    device.runFor(170_000)
    device.sleepFor(60_000)
    expect(device.tones()).toBe(0)
  })

  it('stays silent for a rest that had already ended when it was handed over', () => {
    const device = fakeDevice(NOW + 181_000)
    restSignals(device, ignoreGone).follow(rest, true)
    device.runFor(600_000)
    expect(device.tones()).toBe(0)
  })

  it('makes the audio inside the tick tap, resumed, with the silent switch overridden', () => {
    const device = fakeDevice(NOW)
    const signals = restSignals(device, ignoreGone)
    signals.unlock()
    expect([device.contexts(), device.resumes(), device.sessionType()]).toEqual([1, 1, 'playback'])
    signals.unlock()
    signals.follow(rest, true)
    device.runFor(180_000)
    expect([device.contexts(), device.tones()]).toEqual([1, 3])
  })

  it('beeps where the browser has no audio session', () => {
    const device = fakeDevice(NOW, { audioSession: false })
    const signals = restSignals(device, ignoreGone)
    signals.unlock()
    signals.follow(rest, true)
    device.runFor(180_000)
    expect(device.tones()).toBe(3)
  })
})

describe('keeping the screen awake', () => {
  it('holds a wake lock while a rest is up and lets it go when the rest goes', async () => {
    const device = fakeDevice(NOW)
    const signals = restSignals(device, ignoreGone)
    signals.follow(rest, true)
    await device.settle()
    expect(device.held()).toBe(1)
    signals.follow(nudge(rest, 15, NOW), true)
    await device.settle()
    expect([device.requests(), device.held()]).toEqual([1, 1])
    signals.follow(null, true)
    await device.settle()
    expect(device.held()).toBe(0)
  })

  it('asks again when the page comes back during a rest, since a hidden page loses the lock', async () => {
    const device = fakeDevice(NOW)
    const signals = restSignals(device, ignoreGone)
    signals.follow(rest, true)
    await device.settle()
    device.hide()
    expect(device.held()).toBe(0)
    device.show()
    signals.shown()
    await device.settle()
    expect([device.requests(), device.held()]).toEqual([2, 1])
  })

  it('does not ask when the page comes back with no rest up', async () => {
    const device = fakeDevice(NOW)
    restSignals(device, ignoreGone).shown()
    await device.settle()
    expect(device.requests()).toBe(0)
  })

  it('lets go of a lock that arrives after the rest already went', async () => {
    const device = fakeDevice(NOW)
    const signals = restSignals(device, ignoreGone)
    signals.follow(rest, true)
    signals.follow(null, true)
    await device.settle()
    expect([device.requests(), device.held()]).toEqual([1, 0])
  })

  it.each(['none', 'refused'] as const)('runs the rest as usual when the wake lock is %s', async (wakeLock) => {
    const device = fakeDevice(NOW, { wakeLock })
    const signals = restSignals(device, ignoreGone)
    signals.follow(rest, true)
    await device.settle()
    device.runFor(180_000)
    expect([device.held(), device.tones()]).toEqual([0, 3])
  })
})
