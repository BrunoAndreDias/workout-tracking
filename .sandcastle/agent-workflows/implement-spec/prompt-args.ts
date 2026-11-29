import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import { actionsImplementArgs, IMPLEMENT_PROMPT, PR_BODY_RULES } from '../implement/prompt-args.ts'
import { outputDir } from '../shared/common.ts'

export const SPEC_PROMPT = fileURLToPath(new URL('./prompt.md', import.meta.url))

export const AGENT_INPUT_DIR = '/tmp/implement-spec'
export const TICKET_FILE = `${AGENT_INPUT_DIR}/ticket.md`
export const COMBINED_PROMPT = `${AGENT_INPUT_DIR}/prompt.md`

export const fetchedSpec = (): string => path.join(outputDir(), 'implement-spec', 'spec.json')

export const SELECTION = 'implement-spec-selection.json'
export const REFUSAL = 'implement-spec-refusal.md'

export const specPrompt = (): string => `${fs.readFileSync(IMPLEMENT_PROMPT, 'utf8').trimEnd()}\n\n${fs.readFileSync(SPEC_PROMPT, 'utf8')}`

type SpecRun = { readonly specNumber: string; readonly subIssueNumber: string; readonly branch: string; readonly base: string }

export const specImplementArgs = ({ specNumber, subIssueNumber, branch, base }: SpecRun) => ({
  ...actionsImplementArgs(branch),
  TICKET: `sub-issue #${subIssueNumber} of spec #${specNumber}, in ${TICKET_FILE}: the sub-issue, then the spec and its sub-issues as context, each with the comments from people with write access to this repo`,
  FINISH: [
    ...PR_BODY_RULES,
    "The workflow pushes and closes the sub-issue. On the spec's first run your body opens the draft pull request; on a later run it goes on that pull request as a comment, with the screenshots.",
  ].join(' '),
  SPEC_NUMBER: specNumber,
  SUB_ISSUE_NUMBER: subIssueNumber,
  BASE: base,
})
