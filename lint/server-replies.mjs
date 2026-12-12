const RAW_REPLY = new Set(['writeHead', 'headersSent', 'statusCode', 'setHeader'])

const repliesThroughJson = {
  meta: { type: 'problem', docs: { description: 'Server endpoints reply only through send and endpoint from server/json.ts, and read their URL only from endpoint.' } },
  create(context) {
    const report = (node, name) =>
      context.report({ node, message: `\`${name}\` writes a reply by hand: answer with \`send\` from server/json.ts, so every endpoint replies the same way, and a body over its limit is read to its end before the 413, which the browser then sees instead of a dropped connection it would retry for ever.` })
    return {
      MemberExpression(node) {
        if (node.computed || node.property.type !== 'Identifier') return
        if (RAW_REPLY.has(node.property.name)) report(node.property, node.property.name)
        if (node.property.name === 'url' && node.object.type === 'Identifier' && node.object.name === 'req')
          context.report({ node, message: '`req.url` parses a request by hand: write the handler as an `endpoint` from server/json.ts, which hands it the parsed URL and turns a throw into a JSON 500.' })
      },
      ImportSpecifier(node) {
        if (node.imported.type === 'Identifier' && node.imported.name === 'endCompressed') report(node, 'endCompressed')
      },
    }
  },
}

export default { meta: { name: 'treino-server' }, rules: { 'replies-through-json': repliesThroughJson } }
