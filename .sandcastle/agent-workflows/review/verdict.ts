import { EVIDENCE_DIR } from '../shared/screenshots.ts'

const AXES = ['## Standards:', '## Spec:'] as const

const STATUS = /^(PASS|CHANGES REQUESTED)\b/

export const verdictProblems = (verdict: string | undefined): string[] => {
  if (verdict === undefined || !/\S/.test(verdict)) return ['There is no verdict: the file is missing or empty.']
  const problems: string[] = []
  const lines = verdict.split('\n')
  for (const axis of AXES) {
    const found = lines.filter((line) => line.startsWith(axis))
    if (found.length !== 1) problems.push(`The verdict needs exactly one \`${axis} PASS | CHANGES REQUESTED\` line, not ${found.length}.`)
    else if (!STATUS.test(found[0].slice(axis.length).trim())) problems.push(`\`${found[0].trim()}\` must say PASS or CHANGES REQUESTED.`)
  }
  if (verdict.includes(`](${EVIDENCE_DIR}/`)) problems.push(`The verdict embeds a screenshot from \`${EVIDENCE_DIR}/\`. Leave the images out and name each view in text: the workflow posts the screenshots in their own comment.`)
  return problems
}
