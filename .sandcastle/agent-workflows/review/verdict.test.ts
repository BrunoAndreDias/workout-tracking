import { describe, expect, it } from 'vitest'
import { verdictFeedback, verdictProblems } from './verdict.ts'

const verdict = (standards = 'PASS', spec = 'CHANGES REQUESTED') =>
  [`## Standards: ${standards}`, 'Follows the rules table.', '', `## Spec: ${spec}`, 'The ticket asks for a second view.', '', '## Browser', '', 'Drove `plano`: the button floats bottom-right.', ''].join('\n')

describe('the review verdict check', () => {
  it('passes a verdict with one status line per axis', () => {
    expect(verdictProblems(verdict())).toEqual([])
    expect(verdictProblems(verdict('CHANGES REQUESTED', 'PASS'))).toEqual([])
  })

  it('refuses a missing or empty verdict', () => {
    expect(verdictProblems(undefined)).toEqual(['There is no verdict: the file is missing or empty.'])
    expect(verdictProblems('  \n')).toEqual(['There is no verdict: the file is missing or empty.'])
  })

  it('refuses a missing axis, a repeated one and a status that is neither PASS nor CHANGES REQUESTED', () => {
    expect(verdictProblems(verdict().replace('## Spec: CHANGES REQUESTED', 'Spec looks fine'))).toEqual(['The verdict needs exactly one `## Spec: PASS | CHANGES REQUESTED` line, not 0.'])
    expect(verdictProblems(`${verdict()}\n## Standards: PASS\n`)).toEqual(['The verdict needs exactly one `## Standards: PASS | CHANGES REQUESTED` line, not 2.'])
    expect(verdictProblems(verdict('MOSTLY'))).toEqual(['`## Standards: MOSTLY` must say PASS or CHANGES REQUESTED.'])
  })

  it('refuses a screenshot embedded from the evidence folder, which the upload table already shows', () => {
    expect(verdictProblems(verdict().replace('Drove', '![after](/tmp/evidence/after-plano.png) Drove'))).toEqual([
      'The verdict embeds a screenshot from `/tmp/evidence/`. Leave the images out and name each view in text: the workflow posts the screenshots in their own comment.',
    ])
  })

  it('sends the problems back with the retry count', () => {
    expect(verdictFeedback('/tmp/review-verdict.md', ['There is no verdict: the file is missing or empty.'], 1, 1)).toContain('## The verdict failed its check (retry 1 of 1)\n\n`/tmp/review-verdict.md` must follow')
  })
})
