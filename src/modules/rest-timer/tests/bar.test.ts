import { describe, expect, it } from 'vitest'
import { SUPINO } from '../../../domain/workoutFixtures.ts'
import { nudge, restView } from '../restTimer.ts'
import type { Rest } from '../restTimer.ts'
import { NOW, S1 } from './restFixtures.ts'

const rest: Rest = { sessionId: S1, exerciseId: SUPINO, setIndex: 0, startedAt: NOW, endsAt: NOW + 180_000, total: 180_000 }
const at = (seconds: number) => NOW + seconds * 1000

describe('what the bar shows at an instant', () => {
  it('counts down in m:ss from the length, with the share of the rest left', () => {
    expect(restView(rest, NOW)).toEqual({ label: '3:00', secondsLeft: 180, fraction: 1, phase: 'counting' })
    expect(restView(rest, at(45))).toEqual({ label: '2:15', secondsLeft: 135, fraction: 0.75, phase: 'counting' })
  })

  it('shows a part second left as the whole second, so it reads 0:01 until zero, never 0:00', () => {
    expect(restView(rest, at(179.2))).toMatchObject({ label: '0:01', secondsLeft: 1, phase: 'counting' })
    expect(restView(rest, at(0.5))).toMatchObject({ label: '3:00', secondsLeft: 180 })
  })

  it('at zero says “Vai!” for a few seconds, then is gone', () => {
    expect(restView(rest, at(180))).toEqual({ label: 'Vai!', secondsLeft: 0, fraction: 0, phase: 'ended' })
    expect(restView(rest, at(183))).toMatchObject({ phase: 'ended' })
    expect(restView(rest, at(184))).toMatchObject({ label: 'Vai!', secondsLeft: 0, phase: 'gone' })
  })

  it('reads the time from the end instant alone, so a page that slept for an hour shows the rest gone', () => {
    expect(restView(rest, at(3600))).toMatchObject({ phase: 'gone' })
  })
})

describe('+15 and −15 change the running rest', () => {
  it('+15 moves the end 15 s later and lengthens the rest', () => {
    const longer = nudge(rest, 15, at(10))
    expect(longer).toEqual({ ...rest, endsAt: rest.endsAt + 15_000, total: 195_000 })
    expect(longer && restView(longer, at(10))).toMatchObject({ label: '3:05' })
  })

  it('−15 moves the end 15 s sooner', () => {
    const shorter = nudge(rest, -15, at(10))
    expect(shorter && restView(shorter, at(10))).toMatchObject({ label: '2:35', phase: 'counting' })
  })

  it('−15 with 15 s or less left ends the rest, so the countdown never goes below zero', () => {
    expect(nudge(rest, -15, at(165))).toBeNull()
    expect(nudge(rest, -15, at(170))).toBeNull()
    expect(nudge(rest, -15, at(164))).not.toBeNull()
  })
})
