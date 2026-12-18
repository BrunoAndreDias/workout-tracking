import { describe, expect, it } from 'vitest'
import { DEFAULT_PROGRESSION } from '../../../domain/progression.ts'
import { STORE_ADDRESS } from '../../storage/addresses.ts'
import { ids } from '../../../domain/workoutFixtures.ts'
import { EQUIPMENT_DOC, GINASIO, open, openPage, P1, P2, PLANS_DOC, serverWithData } from './fakeBrowser.ts'

describe('a read-only page', () => {
  it('shows a switch of Workout Plan or Local, ignores every other change and saves nothing', async () => {
    const server = serverWithData()
    const page = await openPage(null, server)
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    page.changeWorkouts({ type: 'renamePlan', planId: P1, name: 'Outro' })
    expect(page.changeEquipment({ type: 'setActiveGym', gymId: GINASIO }).kind).toBe('accepted')
    expect(page.changeEquipment({ type: 'addGym', gymId: ids.gym('gym-rua'), name: 'Rua' })).toEqual({ kind: 'unchanged' })
    page.changeSettings({ type: 'setRestLength', role: 'abs', seconds: 45 })
    page.changeSettings({ type: 'resetRestLength', role: 'main' })
    page.changeSettings({ type: 'setSound', sound: false })
    const { workouts, equipment, settings } = page.current()
    expect(workouts.activePlanId).toBe(P2)
    expect(workouts.plans.map((plan) => plan.name)).toEqual(['Força', 'Volume'])
    expect(equipment.activeGymId).toBe(GINASIO)
    expect(equipment.gyms).toHaveLength(2)
    expect(settings).toEqual({ rest: { main: 240, secondary: 120, isolation: 90, abs: 60 }, sound: true, automaticRest: true, progression: DEFAULT_PROGRESSION })
    expect(server.saves).toEqual([])
    expect(page.exportable?.getItem(STORE_ADDRESS.workoutPlans)).toBe(PLANS_DOC)
    expect(page.exportable?.getItem(STORE_ADDRESS.equipment)).toBe(EQUIPMENT_DOC)
  })

  it('saves nothing when the page is hidden or left after a switch', async () => {
    const server = serverWithData()
    const { opening, document, window } = open(null, server)
    const page = await opening
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('pagehide'))
    expect(page.current().workouts.activePlanId).toBe(P2)
    expect(server.saves).toEqual([])
  })

  it('ignores every change on a page that holds nothing, and saves nothing', async () => {
    const server = serverWithData()
    server.down = true
    const page = await openPage(null, server)
    const before = page.current()
    page.changeEquipment({ type: 'addGym', gymId: ids.gym('gym-rua'), name: 'Rua' })
    page.changeEquipment({ type: 'setActiveGym', gymId: GINASIO })
    page.changeWorkouts({ type: 'activatePlan', planId: P2 })
    expect(page.current()).toBe(before)
    server.down = false
    expect(server.saves).toEqual([])
  })
})
