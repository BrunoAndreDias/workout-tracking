import { describe, expect, it } from 'vitest'
import { removedWording, staleDocsReport, staleMentions, touchedLines } from './staleDocs.ts'

const diffOf = (file: string, removedLines: readonly string[]) =>
  [`diff --git a/${file} b/${file}`, `--- a/${file}`, `+++ b/${file}`, '@@ -1,3 +0,0 @@', ...removedLines.map((line) => `-${line}`)].join('\n')

describe('removedWording', () => {
  it('finds string literals and JSX text on removed lines', () => {
    const diff = diffOf('src/ui/TopBar.tsx', [
      `      <button aria-label="Mudar para modo escuro" onClick={toggle}>`,
      `        Mudar tema`,
      `      <span className="top-bar-label">Trocar exercício</span>`,
      `  const label = 'Guardar plano'`,
    ])
    expect(removedWording(diff).sort()).toEqual(['Guardar plano', 'Mudar para modo escuro', 'Mudar tema', 'Trocar exercício'])
  })

  it('splits JSX text and templates at expressions', () => {
    const diff = diffOf('src/ui/Plan.tsx', [`  <p>{name}: {count}. Usa {plan} no primeiro bloco.</p>`, `  label: \`Mudar para modo \${next}\`,`])
    expect(removedWording(diff)).toEqual(['no primeiro bloco.', 'Mudar para modo'])
  })

  it('keeps a capitalised label of one word and drops code-like strings', () => {
    const diff = diffOf('src/ui/Tabs.tsx', [
      `  { id: 'material', label: 'Material' },`,
      `  <div className="tabs-row is-open" data-kind={kind}>`,
      `  import { useState } from 'react'`,
      `  const key = 'workout-tracking:theme'`,
      `  if (count > 0 && open) return null`,
      `  const short = 'Sim'`,
      `  const path = \`/plans/\${id}\``,
      `  case 'light':`,
      `  readonly nextDay: WorkoutDay`,
      `  return read.value`,
    ])
    expect(removedWording(diff)).toEqual(['Material'])
  })

  it('ignores comments, added lines, tests and files outside src', () => {
    const diff = [
      diffOf('src/ui/A.tsx', [`  // Mostra o botão de tema`]),
      '+  <p>Texto novo aqui</p>',
      diffOf('src/ui/A.test.tsx', [`  expect(screen.getByText('Mudar tema')).toBeVisible()`]),
      diffOf('src/modules/sync/tests/sync.test.ts', [`  it('Sincroniza agora', () => {})`]),
      diffOf('server/api.ts', [`  res.end('Servidor parado')`]),
      diffOf('src/styles/top-bar.css', [`.top-bar .theme-toggle,`]),
    ].join('\n')
    expect(removedWording(diff)).toEqual([])
  })
})

describe('staleMentions', () => {
  const docs = [
    { file: 'features/theme.md', text: '# Theme\n\n- `theme-toggle` the button `Mudar tema` in the top bar\n- Material lists `Materiais`' },
    { file: 'GLOSSARY.md', text: 'A **Plan** is saved with "Guardar plano".' },
  ]

  it('names the file and line of each doc that still mentions removed wording', () => {
    expect(staleMentions(['Mudar tema', 'Guardar plano'], 'export const x = 1', docs, new Set())).toEqual([
      { file: 'features/theme.md', line: 3, wording: 'Mudar tema' },
      { file: 'GLOSSARY.md', line: 1, wording: 'Guardar plano' },
    ])
  })

  it('does not fire for wording that moved elsewhere in the app', () => {
    expect(staleMentions(['Mudar tema'], `<button>Mudar tema</button>`, docs, new Set())).toEqual([])
  })

  it('does not fire for a message the app now builds from constants or a template', () => {
    const doc = [{ file: 'backup.md', text: '`Não foi possível guardar os dados: o armazenamento do navegador não tem espaço. Não foi alterado nada.`\n`Bloco A` opens first' }]
    const removed = ['Não foi possível guardar os dados: o armazenamento do navegador não tem espaço. Não foi alterado nada.', 'Bloco A']
    const app = 'const FULL = `Não foi possível guardar os dados: o armazenamento do navegador não tem espaço. ${UNCHANGED}`\nconst label = `Bloco ${letter}`'
    expect(staleMentions(removed, app, doc, new Set())).toEqual([])
  })

  it('matches whole words only, and case-sensitively', () => {
    expect(staleMentions(['Material', 'mudar tema'], '', [{ file: 'a.md', text: 'the `Materiais` list' }], new Set())).toEqual([])
    expect(staleMentions(['Material'], '', [{ file: 'a.md', text: 'tab `Material`' }], new Set())).toEqual([{ file: 'a.md', line: 1, wording: 'Material' }])
  })

  it('leaves out a line the branch wrote itself, such as one saying the button is gone', () => {
    const touched = touchedLines('+++ b/features/theme.md\n@@ -3 +3 @@\n-old\n+- there is no `Mudar tema` button')
    expect(staleMentions(['Mudar tema'], '', docs, touched)).toEqual([])
    expect(staleMentions(['Mudar tema'], '', docs, touchedLines('+++ b/features/theme.md\n@@ -1,0 +1,2 @@'))).toHaveLength(1)
  })

  it('reports each mention with a hint to update the line', () => {
    const report = staleDocsReport([{ file: 'features/theme.md', line: 3, wording: 'Mudar tema' }])
    expect(report).toContain('features/theme.md:3  "Mudar tema"')
    expect(report).toContain('Update or delete')
  })
})
