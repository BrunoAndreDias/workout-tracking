import { describe, expect, it } from 'vitest'
import { missingScreenshots, NO_SCREENSHOTS, withScreenshotWarning } from './screenshots.ts'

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
