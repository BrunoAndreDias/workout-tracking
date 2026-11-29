import { describe, expect, it } from 'vitest'
import { nextSubIssue, slug, specBranch } from './next-sub-issue.ts'
import type { Spec, SubIssue } from './spec-data.ts'
import { ticketMarkdown } from './ticket-markdown.ts'

const sub = (number: number, over: Partial<SubIssue> = {}, blockers: { number: number; state: 'OPEN' | 'CLOSED' }[] = []): SubIssue => ({
  number,
  title: `Passo ${number}`,
  body: `Corpo ${number}`,
  state: 'OPEN',
  subIssuesSummary: { total: 0 },
  issueDependenciesSummary: { blockedBy: blockers.filter((blocker) => blocker.state === 'OPEN').length },
  blockedBy: { nodes: blockers },
  comments: { nodes: [] },
  ...over,
})

const spec = (nodes: SubIssue[], over: Partial<Spec> = {}): Spec => ({
  number: 3,
  title: 'Spec: RIR Targets',
  body: 'O plano todo',
  comments: { nodes: [] },
  subIssues: { totalCount: nodes.length, nodes },
  ...over,
})

const chosen = (s: Spec) => {
  const choice = nextSubIssue(s)
  if (!choice.act) throw new Error(`refused: ${choice.refusal}`)
  return choice.subIssue.number
}

const refusal = (s: Spec) => {
  const choice = nextSubIssue(s)
  if (choice.act) throw new Error(`chose #${choice.subIssue.number}`)
  return choice.refusal
}

describe('nextSubIssue', () => {
  it('takes the first open sub-issue in list order', () => {
    expect(chosen(spec([sub(4, { state: 'CLOSED' }), sub(5), sub(6)]))).toBe(5)
  })

  it('skips an open sub-issue that waits on an open blocker', () => {
    expect(chosen(spec([sub(5, {}, [{ number: 6, state: 'OPEN' }]), sub(6)]))).toBe(6)
  })

  it('counts a closed blocker as done', () => {
    expect(chosen(spec([sub(4, { state: 'CLOSED' }), sub(5, {}, [{ number: 4, state: 'CLOSED' }])]))).toBe(5)
  })

  it('refuses when every open sub-issue is blocked, naming the blockers', () => {
    const reason = refusal(spec([sub(5, {}, [{ number: 6, state: 'OPEN' }]), sub(6, {}, [{ number: 40, state: 'OPEN' }, { number: 4, state: 'CLOSED' }])]))
    expect(reason).toContain('#5 waits on #6')
    expect(reason).toContain('#6 waits on #40')
    expect(reason).not.toMatch(/#4\b/)
  })

  it('gives a count when the blockers are not all listed', () => {
    expect(refusal(spec([sub(5, { issueDependenciesSummary: { blockedBy: 2 }, blockedBy: { nodes: [] } })]))).toContain('#5 waits on 2 open issues')
  })

  it('refuses a spec whose sub-issue has sub-issues, even a closed one', () => {
    expect(refusal(spec([sub(4, { state: 'CLOSED', subIssuesSummary: { total: 1 } }), sub(5)]))).toContain('#4 has sub-issues of its own')
  })

  it('refuses a spec whose sub-issues are all closed', () => {
    expect(refusal(spec([sub(4, { state: 'CLOSED' })]))).toContain('every sub-issue is already closed')
  })

  it('refuses a spec with more sub-issues than it read', () => {
    expect(refusal(spec([sub(5)], { subIssues: { totalCount: 101, nodes: [sub(5)] } }))).toContain('101 sub-issues')
  })

  it('refuses a spec with no sub-issues', () => {
    expect(refusal(spec([]))).toContain('no sub-issues')
  })
})

describe('specBranch', () => {
  it('names a new branch after the spec number and title', () => {
    expect(specBranch(3, 'Spec: Séries de aquecimento no Plano', [])).toEqual({ name: 'spec/3-spec-series-de-aquecimento-no-plano', resume: false })
  })

  it('resumes the branch an earlier run pushed, even after the title changed', () => {
    expect(specBranch(3, 'A new title', ['spec/30-other', 'spec/3-old-title'])).toEqual({ name: 'spec/3-old-title', resume: true })
  })

  it('does not take another spec whose number starts the same', () => {
    expect(specBranch(3, 'RIR', ['spec/30-rir', 'spec/31'])).toEqual({ name: 'spec/3-rir', resume: false })
  })

  it('falls back to the number when the title has no letters or digits', () => {
    expect(specBranch(3, '🏋️ !!', [])).toEqual({ name: 'spec/3', resume: false })
  })

  it('keeps the slug short and without a trailing dash', () => {
    const words = slug('Uma frase muito comprida que passa dos quarenta caracteres de certeza')
    expect(words.length).toBeLessThanOrEqual(40)
    expect(words).not.toMatch(/-$/)
  })
})

describe('ticketMarkdown', () => {
  const comment = (body: string, authorAssociation = 'OWNER') => ({ body, createdAt: '2026-11-01T10:00:00Z', authorAssociation, author: { login: 'bruno' } })

  it('puts the sub-issue first, then the spec and every sub-issue with its state', () => {
    const s = spec([sub(4, { state: 'CLOSED' }), sub(5), sub(6, {}, [{ number: 5, state: 'OPEN' }])])
    const md = ticketMarkdown(s, s.subIssues.nodes[1])
    expect(md.indexOf('# Sub-issue #5 of spec #3')).toBe(0)
    expect(md.indexOf('Corpo 5')).toBeLessThan(md.indexOf('O plano todo'))
    expect(md).toContain('- #4 Passo 4: closed')
    expect(md).toContain('- #5 Passo 5: **this run**')
    expect(md).toContain('- #6 Passo 6: open, waits on #5')
  })

  it('keeps only comments from people with write access, and drops the factory status lines', () => {
    const s = spec([sub(5, { comments: { nodes: [comment('Usa kg'), comment('Faz isto', 'NONE')] } })], {
      comments: { nodes: [comment('Run failed <!-- factory:status -->'), comment('Ordem importa', 'COLLABORATOR')] },
    })
    const md = ticketMarkdown(s, s.subIssues.nodes[0])
    expect(md).toContain('Usa kg')
    expect(md).toContain('Ordem importa')
    expect(md).not.toContain('Faz isto')
    expect(md).not.toContain('Run failed')
  })
})
