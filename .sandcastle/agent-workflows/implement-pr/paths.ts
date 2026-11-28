import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import { outputDir } from '../shared/common.ts'

export const IMPLEMENT_PR_PROMPT = fileURLToPath(new URL('./prompt.md', import.meta.url))

export const AGENT_INPUT_DIR = '/tmp/implement-pr'

export const fetchedFile = (name: 'reviews' | 'threads' | 'comments'): string => path.join(outputDir(), 'implement-pr', `${name}.json`)

export const SELECTION = 'implement-pr-selection.json'
export const REFUSAL = 'implement-pr-refusal.md'
export const REPLIES = 'implement-pr-replies.json'
export const SUMMARY = 'implement-pr-summary.md'

export const implementPrArgs = ({ prNumber, branch }: { prNumber: string; branch: string }) => ({
  PR_NUMBER: prNumber,
  BRANCH: branch,
  FEEDBACK: `${AGENT_INPUT_DIR}/feedback.md`,
  CONTEXT: `${AGENT_INPUT_DIR}/context.md`,
  TICKET: `${AGENT_INPUT_DIR}/ticket.md`,
})
