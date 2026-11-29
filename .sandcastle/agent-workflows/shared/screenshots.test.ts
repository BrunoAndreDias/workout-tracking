import { describe, expect, it } from 'vitest'
import { missingScreenshots, NO_SCREENSHOTS, screenshotPairs, screenshotTable, withScreenshotTable, withScreenshotWarning } from './screenshots.ts'

describe('the screenshot check', () => {
  it('wants a screenshot when the change touches the UI or the styles and none was saved', () => {
    expect(missingScreenshots(['src/ui/SessionCard.tsx'], [])).toBe(true)
    expect(missingScreenshots(['src/styles/session.css'], ['notes.txt'])).toBe(true)
  })

  it('is satisfied by any PNG', () => {
    expect(missingScreenshots(['src/ui/SessionCard.tsx'], ['after.PNG'])).toBe(false)
  })

  it('asks nothing of a change that does not show in the UI', () => {
    expect(missingScreenshots(['src/domain/rir.ts', 'server/storeApi.ts', 'e2e/ui.mjs'], [])).toBe(false)
  })

  it('puts the warning on top of the body once', () => {
    const warned = withScreenshotWarning('## Summary\n')
    expect(warned).toBe(`${NO_SCREENSHOTS}\n\n## Summary\n`)
    expect(withScreenshotWarning(warned)).toBe(warned)
  })
})

describe('the screenshot table', () => {
  it('puts each BEFORE on the left of the AFTER of the same view', () => {
    expect(screenshotTable(['after-plano.png', 'before-plano.png', 'before-registo.png', 'after-registo.png'], '/tmp/evidence')).toBe(
      [
        '| View | Before | After |',
        '|---|---|---|',
        '| **plano** | ![before-plano](/tmp/evidence/before-plano.png) | ![after-plano](/tmp/evidence/after-plano.png) |',
        '| **registo** | ![before-registo](/tmp/evidence/before-registo.png) | ![after-registo](/tmp/evidence/after-registo.png) |',
      ].join('\n'),
    )
  })

  it('pairs a bare before.png with after.png and puts it first', () => {
    expect(screenshotPairs(['after-mobile.png', 'after.png', 'before.png', 'before-mobile.png'])).toEqual([
      { view: '', before: 'before.png', after: 'after.png' },
      { view: 'mobile', before: 'before-mobile.png', after: 'after-mobile.png' },
    ])
  })

  it('leaves a dash where a view has only one side, and files any other PNG as an AFTER', () => {
    const table = screenshotTable(['before-panel.png', 'after-sync.png', 'menu.png', 'notes.txt'], '/tmp/evidence')
    expect(table).toContain('| **panel** | ![before-panel](/tmp/evidence/before-panel.png) | — |')
    expect(table).toContain('| **sync** | — | ![after-sync](/tmp/evidence/after-sync.png) |')
    expect(table).toContain('| **menu** | — | ![menu](/tmp/evidence/menu.png) |')
    expect(table).not.toContain('notes')
  })

  it('drops the Before column when there is no BEFORE at all', () => {
    expect(screenshotTable(['after-panel.png'], '/tmp/evidence')).toBe(['| View | After |', '|---|---|', '| **panel** | ![after-panel](/tmp/evidence/after-panel.png) |'].join('\n'))
  })

  it('is empty without a PNG', () => {
    expect(screenshotTable([])).toBe('')
    expect(withScreenshotTable('## Summary\n', '')).toBe('## Summary\n')
  })

  it('goes at the end of the Evidence section', () => {
    const body = '## Summary\n\nx\n\n## Evidence\n\n- the test\n\n## Merge Danger\n\n**Door:** two-way\n'
    expect(withScreenshotTable(body, 'TABLE')).toBe('## Summary\n\nx\n\n## Evidence\n\n- the test\n\n### Screenshots\n\nTABLE\n\n## Merge Danger\n\n**Door:** two-way\n')
    expect(withScreenshotTable('## Evidence\n\n- the test\n', 'TABLE')).toBe('## Evidence\n\n- the test\n\n### Screenshots\n\nTABLE\n')
    expect(withScreenshotTable('Fixed it.\n', 'TABLE')).toBe('Fixed it.\n\n### Screenshots\n\nTABLE\n')
  })
})
