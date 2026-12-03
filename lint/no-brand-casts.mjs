import { readFileSync } from 'node:fs'

const TYPES = readFileSync(new URL('../src/domain/types.ts', import.meta.url), 'utf8')
const BRANDS = new Set([...TYPES.matchAll(/export type (\w+) = Brand</g)].map((m) => m[1]))

const isNode = (value) => value !== null && typeof value === 'object' && typeof value.type === 'string'

const children = (node) =>
  Object.entries(node)
    .filter(([key]) => key !== 'parent')
    .flatMap(([, value]) => (Array.isArray(value) ? value.filter(isNode) : isNode(value) ? [value] : []))

const referencedName = (typeName, aliases) => {
  if (typeName.type === 'Identifier') return aliases.get(typeName.name) ?? (BRANDS.has(typeName.name) ? typeName.name : null)
  if (typeName.type === 'TSQualifiedName' && BRANDS.has(typeName.right.name)) return typeName.right.name
  return null
}

const brandIn = (type, aliases) => {
  if (type.type === 'TSTypeReference') {
    const name = referencedName(type.typeName, aliases)
    if (name !== null) return name
  }
  for (const child of children(type)) {
    const name = brandIn(child, aliases)
    if (name !== null) return name
  }
  return null
}

const noBrandCasts = {
  meta: { type: 'problem', docs: { description: 'Bans casting to a branded type from src/domain/types.ts; build it through its checked constructor.' } },
  create(context) {
    const aliases = new Map()
    const check = (node) => {
      const name = brandIn(node.typeAnnotation, aliases)
      if (name !== null)
        context.report({ node, message: `\`as ${name}\` skips the brand's check: build it with its guard and \`mint\`, its parser, or a helper from src/domain/workoutFixtures.ts in a test (ADR-0021).` })
    }
    const rememberAlias = (node) => {
      const imported = node.imported.type === 'Identifier' ? node.imported.name : node.imported.value
      if (BRANDS.has(imported) && node.local.name !== imported) aliases.set(node.local.name, imported)
    }
    return { ImportSpecifier: rememberAlias, TSAsExpression: check, TSTypeAssertion: check }
  },
}

export default { meta: { name: 'treino-brands' }, rules: { 'no-brand-casts': noBrandCasts } }
