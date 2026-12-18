import { describe, expect, it } from 'vitest'
import { parsePlan } from './plan.ts'

const promptEcho = `Reply with the plan as JSON inside <plan> tags:

<plan>
{"issues": [{"number": 42, "title": "Show the RIR Target on each set", "branch": "sandcastle/issue-42-rir-target-on-sets"}]}
</plan>

With no issues, reply \`<plan>{"issues": []}</plan>\`.`

const issue = { number: 7, title: 'Mostrar o RIR', branch: 'sandcastle/issue-7-rir' }

describe('parsePlan', () => {
  it("takes the planner's last plan, not the prompt's examples", () => {
    const stdout = `${promptEcho}\n\nDone.\n<plan>${JSON.stringify({ issues: [issue] })}</plan>\n`

    expect(parsePlan(stdout, new Set([7, 42]))).toEqual([issue])
  })

  it('drops an issue that is not an open agent:local issue', () => {
    const stdout = `<plan>${JSON.stringify({ issues: [issue, { number: 42, title: 'Fake', branch: 'sandcastle/issue-42-fake' }] })}</plan>`

    expect(parsePlan(stdout, new Set([7]))).toEqual([issue])
  })

  it('returns no issues for an empty plan', () => {
    expect(parsePlan(`${promptEcho}\n<plan>{"issues": []}</plan>`, new Set([7]))).toEqual([])
  })

  it('throws without a plan tag', () => {
    expect(() => parsePlan('no plan here', new Set())).toThrow('did not produce a <plan> tag')
  })

  it('throws on a plan whose entries have the wrong shape', () => {
    expect(() => parsePlan('<plan>{"issues": [{"number": "7"}]}</plan>', new Set([7]))).toThrow(/number/)
  })
})
