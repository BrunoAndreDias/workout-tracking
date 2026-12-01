export interface E2eCopy {
  file: string
  name: string
}

export function driverExports(driver: string): string[] {
  const declared = [...driver.matchAll(/^export\s+(?:async\s+)?(?:const|let|function\*?|class)\s+([\w$]+)/gm)].map((m) => m[1])
  const listed = [...driver.matchAll(/^export\s*\{([^}]*)\}/gm)].flatMap((m) => m[1].split(',').map((part) => part.trim().split(/\s+as\s+/).pop() ?? '').filter(Boolean))
  return [...declared, ...listed]
}

const escapeName = (name: string) => name.replace(/\$/g, '\\$')

const destructured = (source: string) =>
  [...source.matchAll(/\b(?:const|let|var)\s*[{[]([^{}[\]]*)[}\]]\s*=/g)].flatMap((m) =>
    m[1].split(',').map((part) => part.split('=')[0].split(':').pop()?.replace('...', '').trim() ?? ''),
  )

const defines = (source: string, name: string) =>
  new RegExp(`\\b(?:const|let|var|function\\*?|class)\\s+${escapeName(name)}(?![\\w$])`).test(source) || destructured(source).includes(name)

export function e2eCopies(driver: string, scripts: Record<string, string>): E2eCopy[] {
  const names = driverExports(driver)
  return Object.entries(scripts).flatMap(([file, source]) => names.filter((name) => defines(source, name)).map((name) => ({ file, name })))
}
