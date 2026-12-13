import { describe, expect, it } from 'vitest'
import { prBodyProblems } from './pr-body.ts'

const DANGER = '**Door:** two-way\n\n**Blast Radius:** Registo\n\nCallers outside the diff: none found.\n\nOnly the session card changes.'

const body = (danger = DANGER) =>
  [
    '## Summary',
    '',
    '```diff',
    ' <SessionCard>',
    '+  <RirTarget />',
    '```',
    '',
    '## Verified',
    '',
    '- **plano:** passed — the button sat below `Importar dados`; now it floats bottom-right.',
    '',
    'Checks run: `npm run check` passed. Not run locally: none.',
    '',
    '## Decisions',
    '',
    'None.',
    '',
    '## Merge Danger',
    '',
    danger,
    '',
  ].join('\n')

describe('the pull request body check', () => {
  it('passes a body with the four sections, one door, a blast radius and the callers', () => {
    expect(prBodyProblems(body())).toEqual([])
    expect(prBodyProblems(body('**Door:** one-way\n\nThe stored document gains a key.\n\n**Blast Radius:** sync\n\nCallers outside the diff:\n- `e2e/sync.mjs` reads the new key.'))).toEqual([])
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
    expect(prBodyProblems('## Summary\n\n## Verified\n\nran the tests\n')).toEqual([
      'The `## Summary` section is empty.',
      'The body has no `## Decisions` section.',
      'The body has no `## Merge Danger` section.',
      '`## Merge Danger` needs exactly one `**Door:**` line.',
      '`## Merge Danger` needs exactly one `**Blast Radius:**` line.',
      '`## Merge Danger` needs a `Callers outside the diff:` line: search the whole repo for callers of what changed, and list them or write that none were found.',
    ])
  })

  it('refuses the old Evidence heading by naming the missing Verified section', () => {
    expect(prBodyProblems(body().replace('## Verified', '## Evidence'))).toEqual(['The body has no `## Verified` section.'])
  })

  it('refuses a doubled section', () => {
    expect(prBodyProblems(`${body()}\n## Verified\n\nmore\n`)).toEqual(['The body has 2 `## Verified` sections; keep one.'])
  })

  it('takes only one-way or two-way as the door', () => {
    expect(prBodyProblems(body(DANGER.replace('two-way', 'two way')))).toEqual(['The door line must read `**Door:** one-way` or `**Door:** two-way`, not `**Door:** two way`.'])
    expect(prBodyProblems(body(DANGER.replace('two-way', 'two-way, mostly')))).toHaveLength(1)
  })

  it('needs a description after the blast radius', () => {
    expect(prBodyProblems(body(DANGER.replace('**Blast Radius:** Registo', '**Blast Radius:**')))).toEqual(['The `**Blast Radius:**` line needs a description after it.'])
  })

  it('needs the callers outside the diff in Merge Danger', () => {
    expect(prBodyProblems(body(DANGER.replace('Callers outside the diff: none found.\n\n', '')))).toEqual([
      '`## Merge Danger` needs a `Callers outside the diff:` line: search the whole repo for callers of what changed, and list them or write that none were found.',
    ])
  })

  it('finds a door outside Merge Danger as missing from it', () => {
    const moved = body(DANGER.replace('**Door:** two-way\n\n', '')).replace('## Verified', '**Door:** two-way\n\n## Verified')
    expect(prBodyProblems(moved)).toEqual(['`## Merge Danger` needs exactly one `**Door:**` line.'])
  })

  it('refuses the template left as it was', () => {
    const template = body('**Door:** <one-way or two-way>\n\n**Blast Radius:** <one-word description>\n\nCallers outside the diff: <each one checked, and what happens to it>')
    expect(prBodyProblems(template.replace('None.', '- <a call made without the owner, with the recommended answer>'))).toEqual([
      'The door line must read `**Door:** one-way` or `**Door:** two-way`, not `**Door:** <one-way or two-way>`.',
      'The template placeholder `<a call made without the owner, with the recommended answer>` is still in the body.',
      'The template placeholder `<one-way or two-way>` is still in the body.',
      'The template placeholder `<one-word description>` is still in the body.',
      'The template placeholder `<each one checked, and what happens to it>` is still in the body.',
    ])
  })
})
