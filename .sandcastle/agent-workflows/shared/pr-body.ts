import { EVIDENCE_DIR } from './screenshots.ts'

const SECTIONS = ['## Summary', '## Verified', '## Decisions', '## Merge Danger'] as const

const TEMPLATE_PLACEHOLDERS = [
  '<diagram, diff-sketch, or tree>',
  '<flow>',
  '<outcome>',
  '<evidence>',
  '<screenshot/output/failing test run>',
  '<screenshot/output/passing test run>',
  '<commands, each with its result>',
  '<named, or "none">',
  '<a call made without the owner, with the recommended answer>',
  '<one-way or two-way>',
  '<one-word description>',
  '<each one checked, and what happens to it>',
]

const sectionBodies = (body: string): Map<string, string[]> => {
  const sections: { heading: string; lines: string[] }[] = []
  for (const line of body.split('\n')) {
    if (line.startsWith('## ')) sections.push({ heading: line.trimEnd(), lines: [] })
    else sections.at(-1)?.lines.push(line)
  }
  const bodies = new Map<string, string[]>()
  for (const { heading, lines } of sections) bodies.set(heading, [...(bodies.get(heading) ?? []), lines.join('\n')])
  return bodies
}

export const prBodyProblems = (body: string): string[] => {
  const problems: string[] = []
  const sections = sectionBodies(body)

  for (const heading of SECTIONS) {
    const found = sections.get(heading) ?? []
    if (found.length === 0) problems.push(`The body has no \`${heading}\` section.`)
    else if (found.length > 1) problems.push(`The body has ${found.length} \`${heading}\` sections; keep one.`)
    else if (!/\S/.test(found[0])) problems.push(`The \`${heading}\` section is empty.`)
  }

  const danger = sections.get('## Merge Danger')?.[0] ?? ''
  const doors = danger.split('\n').filter((line) => line.startsWith('**Door:**'))
  if (doors.length !== 1) problems.push('`## Merge Danger` needs exactly one `**Door:**` line.')
  else if (!/^\*\*Door:\*\* (one-way|two-way)$/.test(doors[0].trimEnd())) problems.push(`The door line must read \`**Door:** one-way\` or \`**Door:** two-way\`, not \`${doors[0].trim()}\`.`)

  const radius = danger.split('\n').filter((line) => line.startsWith('**Blast Radius:**'))
  if (radius.length !== 1) problems.push('`## Merge Danger` needs exactly one `**Blast Radius:**` line.')
  else if (!/^\*\*Blast Radius:\*\* \S/.test(radius[0])) problems.push('The `**Blast Radius:**` line needs a description after it.')

  if (!danger.split('\n').some((line) => line.startsWith('Callers outside the diff:')))
    problems.push('`## Merge Danger` needs a `Callers outside the diff:` line: search the whole repo for callers of what changed, and list them or write that none were found.')

  if (body.includes(`](${EVIDENCE_DIR}/`)) problems.push(`The body embeds a screenshot from \`${EVIDENCE_DIR}/\`. Leave the images out. The workflow adds a table that puts each BEFORE beside its AFTER, so name each view in text instead.`)

  for (const placeholder of TEMPLATE_PLACEHOLDERS) if (body.includes(placeholder)) problems.push(`The template placeholder \`${placeholder}\` is still in the body.`)

  return problems
}
