import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'

export function lintSources(rule: string, header: string, sources: string[][]): Set<string> {
  const dir = mkdtempSync(join(tmpdir(), 'lint-'))
  try {
    const files = sources.map(([name, source]) => {
      const file = join(dir, `${name}.ts`)
      writeFileSync(file, `${header}${source}\n`)
      return file
    })
    const run = spawnSync(resolve('node_modules/.bin/oxlint'), ['-c', '.oxlintrc.json', '-f', 'unix', ...files], { encoding: 'utf8' })
    const flagged = new Set<string>()
    for (const line of run.stdout.split('\n')) {
      if (line.includes(rule)) flagged.add(basename(line.slice(0, line.indexOf(':')), '.ts'))
    }
    return flagged
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
