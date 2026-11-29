import { execFileSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { outputDir, withFailureReason, writeJson } from '../shared/common.ts'
import { nextSubIssue, specBranch } from './next-sub-issue.ts'
import { AGENT_INPUT_DIR, fetchedSpec, REFUSAL, SELECTION, TICKET_FILE } from './prompt-args.ts'
import { specSchema } from './spec-data.ts'
import { ticketMarkdown } from './ticket-markdown.ts'

const spec = await withFailureReason('Reading the spec failed', async () => specSchema.parse(JSON.parse(fs.readFileSync(fetchedSpec(), 'utf8'))))
const choice = nextSubIssue(spec)

if (!choice.act) {
  fs.writeFileSync(path.join(outputDir(), REFUSAL), `Refused to build spec #${spec.number}: ${choice.refusal}\n`)
  console.log(choice.refusal)
} else {
  const remote = execFileSync('git', ['for-each-ref', '--format=%(refname:lstrip=3)', 'refs/remotes/origin/spec/'], { encoding: 'utf8' }).split('\n').filter(Boolean)
  const branch = specBranch(spec.number, spec.title, remote)
  fs.mkdirSync(AGENT_INPUT_DIR, { recursive: true })
  fs.writeFileSync(TICKET_FILE, ticketMarkdown(spec, choice.subIssue))
  writeJson(SELECTION, { subIssue: choice.subIssue.number, title: choice.subIssue.title, branch: branch.name, resume: branch.resume })
  console.log(`Building #${choice.subIssue.number} on ${branch.name}${branch.resume ? ', resumed from origin' : ', new from main'}.`)
}
