import { execFileSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as path from 'node:path'
import * as sandcastle from '@ai-hero/sandcastle'
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox'
import { claudeAgent, fail, outputDir, required, withFailureReason } from '../shared/common.ts'
import { extractionPrompt } from '../shared/extraction-prompt.ts'
import { runWithExtraction } from '../shared/run-with-extraction.ts'
import { mergeSchema } from './merge-schema.ts'
import { COMMENT, MERGE_PROMPT, mergeArgs } from './paths.ts'
import { renumberClashingAdrs } from './renumber-adrs.ts'

const prNumber = required('PR_NUMBER')
const branch = required('BRANCH')
const mergeState = required('MERGE_STATE')

const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8' }).trim()
const isAncestor = (ancestor: string, descendant: string): boolean => {
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', ancestor, descendant], { stdio: 'inherit' })
    return true
  } catch (e) {
    const status = typeof e === 'object' && e !== null && 'status' in e ? e.status : undefined
    if (status === 1) return false
    return fail(`git merge-base --is-ancestor ${ancestor} ${descendant} failed (${status === undefined || status === null ? String(e) : `exit code ${String(status)}`}), so the merge could not be checked. Nothing was pushed.`)
  }
}
const unresolved = (): string[] => git('diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean)
const writeComment = (body: string): void => fs.writeFileSync(path.join(outputDir(), COMMENT), `${body.trimEnd()}\n`)
const renumberAndComment = (body: string): void => {
  const moved = renumberClashingAdrs()
  writeComment(moved.length === 0 ? body : `${body}\n\n\`main\` already had these ADR numbers, so they moved: ${moved.join(', ')}.`)
}

const main = git('rev-parse', '--short', 'origin/main')

if (mergeState === 'up-to-date') {
  renumberAndComment(`\`${branch}\` already has every commit on \`main\` (\`${main}\`), so there was nothing to merge in.`)
  process.exit(0)
}

if (mergeState === 'clean') {
  renumberAndComment(`Merged \`main\` (\`${main}\`) into \`${branch}\` with no conflicts.`)
  process.exit(0)
}

if (mergeState !== 'conflict') fail(`Unknown MERGE_STATE \`${mergeState}\`: the workflow step that merges \`main\` in sets up-to-date, clean or conflict.`)

const conflicts = unresolved()
if (conflicts.length === 0) fail('MERGE_STATE is conflict, but git reports no conflicting file.')
console.log(`Merging main left conflicts in ${conflicts.length} file(s): ${conflicts.join(', ')}`)

const result = await withFailureReason('The merge agent stopped', () =>
  runWithExtraction({
    name: 'merge',
    agent: claudeAgent(),
    sandbox: noSandbox(),
    logging: { type: 'stdout' },
    promptFile: MERGE_PROMPT,
    promptArgs: mergeArgs({ prNumber, branch, conflicts }),
    output: sandcastle.Output.object({ tag: 'merge', schema: mergeSchema }),
    extractionPrompt: extractionPrompt('merge', mergeSchema),
  }),
)

const left = unresolved()
if (left.length > 0) fail(`The agent left conflicts in ${left.map((file) => `\`${file}\``).join(', ')}. Nothing was pushed.`)
if (fs.existsSync(git('rev-parse', '--git-path', 'MERGE_HEAD'))) fail('The agent resolved the conflicts but never committed the merge. Nothing was pushed.')
if (!isAncestor('origin/main', 'HEAD')) fail('The branch does not contain `main` after the agent ran: it aborted or undid the merge. Nothing was pushed.')

renumberAndComment(`Merged \`main\` (\`${main}\`) into \`${branch}\`. It conflicted in ${conflicts.length} file(s).\n\n${result.output.comment}`)
if (!result.output.safeToMerge) fail(`The agent judged a conflict to be a decision for a person, so nothing was pushed or merged:\n\n${result.output.comment}`)
