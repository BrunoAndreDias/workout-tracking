import { fileURLToPath } from 'node:url'

export const MERGE_PROMPT = fileURLToPath(new URL('./prompt.md', import.meta.url))

export const AGENT_INPUT_DIR = '/tmp/merge'

export const COMMENT = 'merge-comment.md'

export const mergeArgs = ({ prNumber, branch, conflicts }: { prNumber: string; branch: string; conflicts: readonly string[] }) => ({
  PR_NUMBER: prNumber,
  BRANCH: branch,
  CONFLICTS: conflicts.map((file) => `- \`${file}\``).join('\n'),
  TICKET: `${AGENT_INPUT_DIR}/ticket.md`,
})
