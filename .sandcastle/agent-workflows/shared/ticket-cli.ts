import * as fs from 'node:fs'
import { issueMarkdown, issueSchema } from './ticket-markdown.ts'

process.stdout.write(issueMarkdown(issueSchema.parse(JSON.parse(fs.readFileSync(0, 'utf8')))))
