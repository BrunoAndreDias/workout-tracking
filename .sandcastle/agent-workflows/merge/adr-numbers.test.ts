import { describe, expect, it } from 'vitest'
import { planRenumbers, relink } from './adr-numbers.ts'

describe('planRenumbers', () => {
  it('leaves an ADR whose number main does not have', () => {
    expect(planRenumbers(['0012-a.md', '0013-b.md'], ['0014-c.md'])).toEqual([])
  })

  it('moves a branch ADR that main took to the next free number', () => {
    expect(planRenumbers(['0013-merge.md'], ['0013-sync.md'])).toEqual([{ from: '0013-sync.md', to: '0014-sync.md' }])
  })

  it('gives two clashing branch ADRs different numbers above every existing one', () => {
    expect(planRenumbers(['0013-a.md', '0014-b.md'], ['0013-c.md', '0013-d.md', '0015-e.md'])).toEqual([
      { from: '0013-c.md', to: '0016-c.md' },
      { from: '0013-d.md', to: '0017-d.md' },
    ])
  })

  it('ignores files that are not numbered ADRs', () => {
    expect(planRenumbers(['README.md'], ['template.md'])).toEqual([])
  })
})

describe('relink', () => {
  const move = { from: '0013-sync.md', to: '0016-sync.md' }

  it('renames the link target and its ADR- label', () => {
    expect(relink('see ([ADR-0013](docs/adr/0013-sync.md)).', move)).toBe('see ([ADR-0016](docs/adr/0016-sync.md)).')
  })

  it('fixes a relative link from another ADR', () => {
    expect(relink('[ADR-0013](0013-sync.md)', move)).toBe('[ADR-0016](0016-sync.md)')
  })

  it('leaves a link to the ADR that kept the number', () => {
    const text = '[ADR-0013](docs/adr/0013-merge.md)'
    expect(relink(text, move)).toBe(text)
  })
})
