const FETCH_HOSTS = new Set(['globalThis', 'window', 'self'])

const callsFetch = (callee) =>
  (callee.type === 'Identifier' && callee.name === 'fetch') ||
  (callee.type === 'MemberExpression' && !callee.computed && callee.property.name === 'fetch' && callee.object.type === 'Identifier' && FETCH_HOSTS.has(callee.object.name))

const fetchThroughRequestJson = {
  meta: { type: 'problem', docs: { description: 'Every request the browser makes goes through requestJson, which has a timeout and checks the body (ADR-0024).' } },
  create(context) {
    return {
      CallExpression(node) {
        if (callsFetch(node.callee))
          context.report({ node, message: 'A bare `fetch` has no timeout, so a server that hangs leaves the screen waiting forever. Pass `globalThis.fetch` to a function that calls `requestJson` (src/requestJson.ts) with a timeout and a body check (ADR-0024).' })
      },
    }
  },
}

const undefinedKeys = (object) =>
  object.properties.flatMap((property) => {
    if (property.type !== 'Property') return []
    if (property.value.type === 'Identifier' && property.value.name === 'undefined') return [property]
    return property.value.type === 'ObjectExpression' ? undefinedKeys(property.value) : []
  })

const noUndefinedInToMatchObject = {
  meta: { type: 'problem', docs: { description: 'toMatchObject({ k: undefined }) cannot tell a missing key from one set to undefined.' } },
  create(context) {
    return {
      CallExpression(node) {
        const { callee } = node
        if (callee.type !== 'MemberExpression' || callee.computed || callee.property.name !== 'toMatchObject') return
        const [expected] = node.arguments
        if (expected?.type !== 'ObjectExpression') return
        for (const property of undefinedKeys(expected))
          context.report({ node: property, message: '`toMatchObject({ k: undefined })` passes when `k` is set to undefined and fails when `k` is left out. Assert the absence with `expect(x).not.toHaveProperty(\'k\')`.' })
      },
    }
  },
}

export default { meta: { name: 'treino-review' }, rules: { 'fetch-through-request-json': fetchThroughRequestJson, 'no-undefined-in-to-match-object': noUndefinedInToMatchObject } }
