const DATA_DIR = '.workout-tracking'

const isEmptyObject = (node) => node?.type === 'ObjectExpression' && node.properties.length === 0

const oneRealDatabaseCheck = {
  meta: { type: 'problem', docs: { description: 'Only server/storeApi.ts knows where the real database lives; everything else asks isRealDatabase or dbPath(config).' } },
  create(context) {
    return {
      Literal(node) {
        if (typeof node.value === 'string' && node.value.includes(DATA_DIR))
          context.report({ node, message: `\`${DATA_DIR}\` names the real database by hand: call \`isRealDatabase\` or \`dbPath(config)\` from server/storeApi.ts, which follow symlinks.` })
      },
      CallExpression(node) {
        if (node.callee.type === 'Identifier' && node.callee.name === 'dbPath' && isEmptyObject(node.arguments[0]))
          context.report({ node, message: '`dbPath({})` is the real database: compare a path with `isRealDatabase`, or pass the resolved `test` and `db` so `WORKOUT_TEST=1` and `WORKOUT_DB` count.' })
      },
    }
  },
}

export default { meta: { name: 'treino-db' }, rules: { 'one-real-database-check': oneRealDatabaseCheck } }
