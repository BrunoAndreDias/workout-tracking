import { runImplementer } from '../implement/run-implementer.ts'
import { required } from '../shared/common.ts'
import { specImplementArgs, specPrompt } from './prompt-args.ts'

const specNumber = required('SPEC_NUMBER')
const subIssueNumber = required('SUB_ISSUE_NUMBER')
const base = required('BASE')

await runImplementer({
  name: `implement-spec-${specNumber}-${subIssueNumber}`,
  prompt: { prompt: specPrompt() },
  promptArgs: specImplementArgs({ specNumber, subIssueNumber, branch: required('BRANCH'), base }),
  diffBase: base,
})
