import { describe, expect, it } from 'vitest'
import { prBodyFeedback, prBodyProblems } from './pr-body.ts'

const body = (danger = '**Door:** two-way\n\n**Blast Radius:** Registo\n\nOnly the session card changes.') =>
  ['## Summary', '', '```diff', ' <SessionCard>', '+  <RirTarget />', '```', '', '## Evidence', '', '- **plano:** the button sat below `Importar dados`; now it floats bottom-right.', '', '## Merge Danger', '', danger, ''].join('\n')

describe('the pull request body check', () => {
  it('passes a body with the three sections, one door and a blast radius', () => {
    expect(prBodyProblems(body())).toEqual([])
    expect(prBodyProblems(body('**Door:** one-way\n\nThe stored document gains a key.\n\n**Blast Radius:** sync'))).toEqual([])
  })

  it('refuses a screenshot embedded in the body, which the table would show twice', () => {
    expect(prBodyProblems(body().replace('now it floats', '![after](/tmp/evidence/after-plano.png) now it floats'))).toEqual([
      'The body embeds a screenshot from `/tmp/evidence/`. Leave the images out. The workflow adds a table that puts each BEFORE beside its AFTER, so name each view in text instead.',
    ])
  })

  it('allows a warning above the sections and more sections after them', () => {
    expect(prBodyProblems(`> ⚠️ No screenshots\n\n${body()}\n## Follow-ups\n\n- a hack to fix\n`)).toEqual([])
  })

  it('names each missing or empty section', () => {
    expect(prBodyProblems('## Summary\n\n## Evidence\n\nran the tests\n')).toEqual([
      'The `## Summary` section is empty.',
      'The body has no `## Merge Danger` section.',
      '`## Merge Danger` needs exactly one `**Door:**` line.',
      '`## Merge Danger` needs exactly one `**Blast Radius:**` line.',
    ])
  })

  it('refuses a doubled section', () => {
    expect(prBodyProblems(`${body()}\n## Evidence\n\nmore\n`)).toEqual(['The body has 2 `## Evidence` sections; keep one.'])
  })

  it('takes only one-way or two-way as the door', () => {
    expect(prBodyProblems(body('**Door:** two way\n\n**Blast Radius:** Registo'))).toEqual(['The door line must read `**Door:** one-way` or `**Door:** two-way`, not `**Door:** two way`.'])
    expect(prBodyProblems(body('**Door:** two-way, mostly\n\n**Blast Radius:** Registo'))).toHaveLength(1)
  })

  it('needs a description after the blast radius', () => {
    expect(prBodyProblems(body('**Door:** two-way\n\n**Blast Radius:**'))).toEqual(['The `**Blast Radius:**` line needs a description after it.'])
  })

  it('finds a door outside Merge Danger as missing from it', () => {
    const moved = body('**Blast Radius:** Registo').replace('## Evidence', '**Door:** two-way\n\n## Evidence')
    expect(prBodyProblems(moved)).toEqual(['`## Merge Danger` needs exactly one `**Door:**` line.'])
  })

  it('refuses the template left as it was', () => {
    expect(prBodyProblems(body('**Door:** <one-way or two-way>\n\n**Blast Radius:** <one-word description>'))).toEqual([
      'The door line must read `**Door:** one-way` or `**Door:** two-way`, not `**Door:** <one-way or two-way>`.',
      'The template placeholder `<one-way or two-way>` is still in the body.',
      'The template placeholder `<one-word description>` is still in the body.',
    ])
  })

  it('tells the agent each problem, which retry this is, and to change only the body', () => {
    const feedback = prBodyFeedback('/tmp/pr-body.md', ['The body has no `## Evidence` section.'], 1, 2)
    expect(feedback).toContain('retry 1 of 2')
    expect(feedback).toContain('- The body has no `## Evidence` section.')
    expect(feedback).toContain('Change no code and make no commit')
  })
})
