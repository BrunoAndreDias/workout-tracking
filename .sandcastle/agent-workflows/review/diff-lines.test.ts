import { describe, expect, it } from 'vitest'
import { diffLines } from './diff-lines.ts'

const diff = [
  'diff --git a/src/a.ts b/src/a.ts',
  'index 1..2 100644',
  '--- a/src/a.ts',
  '+++ b/src/a.ts',
  '@@ -1,3 +1,4 @@',
  ' one',
  '-two',
  '+deux',
  '+trois',
  ' four',
  '@@ -20,2 +21,2 @@',
  ' twenty',
  '+twenty-two',
  'diff --git a/gone.ts b/gone.ts',
  'deleted file mode 100644',
  '--- a/gone.ts',
  '+++ /dev/null',
  '@@ -1 +0,0 @@',
  '-gone',
].join('\n')

describe('diffLines', () => {
  it('lists the new-side lines of every hunk, per file', () => {
    expect([...(diffLines(diff).get('src/a.ts') ?? [])]).toEqual([1, 2, 3, 4, 21, 22])
  })

  it('has no entry for a deleted file', () => {
    expect([...diffLines(diff).keys()]).toEqual(['src/a.ts'])
  })
})
