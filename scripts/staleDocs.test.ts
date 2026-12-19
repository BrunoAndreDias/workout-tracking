import { describe, expect, it } from 'vitest'
import { removedWording, showsWording, staleDocsReport, staleMentions, writtenLines } from './staleDocs.ts'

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
    expect(staleMentions(['Mudar tema', 'Guardar plano'], 'export const x = 1', docs, new Map())).toEqual([
      { file: 'features/theme.md', line: 3, wording: 'Mudar tema' },
      { file: 'GLOSSARY.md', line: 1, wording: 'Guardar plano' },
    ])
  })

  it('does not fire for wording that moved elsewhere in the app', () => {
    expect(staleMentions(['Mudar tema'], `<button>Mudar tema</button>`, docs, new Map())).toEqual([])
  })

  it('does not fire for a message the app now builds from constants or a template', () => {
    const doc = [{ file: 'backup.md', text: '`Não foi possível guardar os dados: o armazenamento do navegador não tem espaço. Não foi alterado nada.`\n`Bloco A` opens first' }]
    const removed = ['Não foi possível guardar os dados: o armazenamento do navegador não tem espaço. Não foi alterado nada.', 'Bloco A']
    const app = 'const FULL = `Não foi possível guardar os dados: o armazenamento do navegador não tem espaço. ${UNCHANGED}`\nconst label = `Bloco ${letter}`'
    expect(staleMentions(removed, app, doc, new Map())).toEqual([])
  })

  it('counts wording the server, index.html or the manifest still shows, but not tests or images', () => {
    expect(['server/feedback.ts', 'index.html', 'public/manifest.webmanifest', 'src/ui/App.tsx'].every(showsWording)).toBe(true)
    expect(['server/api.test.ts', 'public/icon-192.png', 'src/ui/App.test.tsx', 'e2e/backup.mjs'].some(showsWording)).toBe(false)
  })

  it('matches whole words only, and case-sensitively', () => {
    expect(staleMentions(['Material', 'mudar tema'], '', [{ file: 'a.md', text: 'the `Materiais` list' }], new Map())).toEqual([])
    expect(staleMentions(['Material'], '', [{ file: 'a.md', text: 'tab `Material`' }], new Map())).toEqual([{ file: 'a.md', line: 1, wording: 'Material' }])
  })

  it('leaves out wording the branch added to a doc line, such as saying the button is gone', () => {
    const written = writtenLines('+++ b/features/theme.md\n@@ -3 +3 @@\n-- `theme-toggle` the button in the top bar\n+- there is no `Mudar tema` button')
    expect(staleMentions(['Mudar tema'], '', docs, written)).toEqual([])
  })

  it('leaves out wording whose sentence the branch rewrote on a line', () => {
    const doc = [{ file: 'home.md', text: '- **Empty.** `Esta semana` reads `0 treinos`, there is no `Último treino` tile.' }]
    const written = writtenLines('+++ b/home.md\n@@ -1 +1 @@\n-- **Empty.** `Esta semana` reads `0 treinos`, `Último treino` reads `—`.\n+x')
    expect(staleMentions(['Último treino'], '', doc, written)).toEqual([])
  })

  it('still fires on a doc line the branch edited for another reason but left the wording on', () => {
    const written = writtenLines('+++ b/features/theme.md\n@@ -3 +3 @@\n-- `theme-toggle` the button `Mudar tema` in the top bar, always\n+- `theme-toggle` the button `Mudar tema` in the top bar')
    expect(staleMentions(['Mudar tema'], '', docs, written)).toEqual([{ file: 'features/theme.md', line: 3, wording: 'Mudar tema' }])
  })

  it('reports each mention with a hint to update the line', () => {
    const report = staleDocsReport([{ file: 'features/theme.md', line: 3, wording: 'Mudar tema' }])
    expect(report).toContain('features/theme.md:3  "Mudar tema"')
    expect(report).toContain('Update or delete')
  })
})
