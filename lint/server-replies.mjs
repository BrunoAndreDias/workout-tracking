const RAW_REPLY = new Set(['writeHead', 'headersSent', 'statusCode', 'setHeader'])

const repliesThroughJson = {
  meta: { type: 'problem', docs: { description: 'Server endpoints reply only through send and sendFailure from server/json.ts.' } },
  create(context) {
    const report = (node, name) =>
      context.report({ node, message: `\`${name}\` writes a reply by hand: answer with \`send\` or \`sendFailure\` from server/json.ts, so every endpoint replies the same way (ADR-0023).` })
    return {
      MemberExpression(node) {
        if (!node.computed && node.property.type === 'Identifier' && RAW_REPLY.has(node.property.name)) report(node.property, node.property.name)
      },
      ImportSpecifier(node) {
        if (node.imported.type === 'Identifier' && node.imported.name === 'endCompressed') report(node, 'endCompressed')
      },
    }
  },
}

export default { meta: { name: 'treino-server' }, rules: { 'replies-through-json': repliesThroughJson } }
