import { readFileSync } from 'node:fs'

const TYPES = readFileSync(new URL('../src/domain/types.ts', import.meta.url), 'utf8')
const BRANDS = new Set([...TYPES.matchAll(/export type (\w+) = Brand</g)].map((m) => m[1]))

const brandIn = (type) => {
  if (type.type === 'TSTypeReference' && type.typeName.type === 'Identifier' && BRANDS.has(type.typeName.name)) return type.typeName.name
  if (type.type === 'TSUnionType') return type.types.map(brandIn).find((name) => name !== null) ?? null
  return null
}

const noBrandCasts = {
  meta: { type: 'problem', docs: { description: 'Bans casting to a branded type from src/domain/types.ts; build it through its checked constructor.' } },
  create(context) {
    const check = (node) => {
      const name = brandIn(node.typeAnnotation)
      if (name !== null)
        context.report({ node, message: `\`as ${name}\` skips the brand's check: build it with its guard and \`mint\`, its parser, or a helper from src/domain/workoutFixtures.ts in a test (ADR-0021).` })
    }
    return { TSAsExpression: check, TSTypeAssertion: check }
  },
}

export default { meta: { name: 'treino-brands' }, rules: { 'no-brand-casts': noBrandCasts } }
