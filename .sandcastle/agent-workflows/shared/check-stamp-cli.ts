import { stampIsFresh, writeStamp } from './check-stamp.ts'

const [command] = process.argv.slice(2)
if (command === 'write') writeStamp(process.cwd())
else if (command === 'fresh') process.exit(stampIsFresh(process.cwd()) ? 0 : 1)
else {
  console.error('Usage: check-stamp-cli.ts write | fresh')
  process.exit(2)
}
