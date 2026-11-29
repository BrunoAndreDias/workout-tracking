import * as fs from 'node:fs'
import { keepTrustedComments } from './trusted-comments.ts'

process.stdout.write(`${JSON.stringify(keepTrustedComments(JSON.parse(fs.readFileSync(0, 'utf8'))), null, 2)}\n`)
