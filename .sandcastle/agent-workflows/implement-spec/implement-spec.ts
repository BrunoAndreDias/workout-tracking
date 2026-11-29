import * as fs from 'node:fs'
import { runImplementer } from '../implement/run-implementer.ts'
import { required } from '../shared/common.ts'
import { AGENT_INPUT_DIR, COMBINED_PROMPT, specImplementArgs, specPrompt } from './prompt-args.ts'

const specNumber = required('SPEC_NUMBER')
const subIssueNumber = required('SUB_ISSUE_NUMBER')
const base = required('BASE')

fs.mkdirSync(AGENT_INPUT_DIR, { recursive: true })
fs.writeFileSync(COMBINED_PROMPT, specPrompt())

await runImplementer({
  name: `implement-spec-${specNumber}-${subIssueNumber}`,
  promptFile: COMBINED_PROMPT,
  promptArgs: specImplementArgs({ specNumber, subIssueNumber, branch: required('BRANCH'), base }),
  diffBase: base,
})
