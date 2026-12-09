import { readFileSync } from 'node:fs'
import { relative } from 'node:path'

const BASELINE = new URL('./params-baseline.json', import.meta.url)
const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'))

const FUNCTIONS = ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'TSDeclareFunction']

const unwrap = (param) => (param.type === 'TSParameterProperty' ? param.parameter : param)

const typeName = (annotation) => {
  const type = annotation?.typeAnnotation
  return type?.type === 'TSTypeReference' && type.typeName.type === 'Identifier' ? type.typeName.name : null
}

const exported = (node) => node.parent?.type === 'ExportNamedDeclaration' || node.parent?.type === 'ExportDefaultDeclaration'

const literalMembers = (type) => {
  if (type.type === 'TSTypeLiteral') return type.members
  if (type.type === 'TSIntersectionType') return type.types.flatMap(literalMembers)
  return []
}

const optionalMembers = (members) => members.filter((member) => member.type === 'TSPropertySignature' && member.optional)

export const requiredParams = {
  meta: { type: 'suggestion', docs: { description: 'Bans optional and defaulted function parameters and options; files in lint/params-baseline.json may keep at most their count.' } },
  create(context) {
    const found = []
    const declared = new Map()
    const referenced = new Set()
    const checkPattern = (node) => {
      if (node.type === 'AssignmentPattern') {
        found.push(node)
        checkPattern(node.left)
        return
      }
      if (node.optional) found.push(node)
      if (node.type === 'ObjectPattern') for (const property of node.properties) if (property.type === 'Property') checkPattern(property.value)
      const literal = node.typeAnnotation?.typeAnnotation
      if (literal?.type === 'TSTypeLiteral') found.push(...optionalMembers(literal.members))
      const name = typeName(node.typeAnnotation)
      if (name !== null) referenced.add(name)
    }
    const checkFunction = (node) => {
      for (const param of node.params) checkPattern(unwrap(param))
    }
    return {
      ...Object.fromEntries(FUNCTIONS.map((type) => [type, checkFunction])),
      TSInterfaceDeclaration(node) {
        if (!exported(node)) declared.set(node.id.name, node.body.body)
      },
      TSTypeAliasDeclaration(node) {
        if (!exported(node)) declared.set(node.id.name, literalMembers(node.typeAnnotation))
      },
      'Program:exit'(node) {
        for (const name of referenced) found.push(...optionalMembers(declared.get(name) ?? []))
        const file = relative(process.cwd(), context.filename).split('\\').join('/')
        const allowed = baseline[file] ?? 0
        const sorted = [...new Set(found)].sort((a, b) => a.range[0] - b.range[0])
        if (sorted.length > allowed) {
          for (const extra of sorted.slice(allowed))
            context.report({ node: extra, message: `optional=${sorted.length} allowed=${allowed}: make the parameter required and update its callers, passing \`null\` where none is meant.` })
        } else if (sorted.length < allowed) {
          context.report({ node, message: `optional=${sorted.length} allowed=${allowed}: the baseline is loose, run \`npm run params:ratchet\`.` })
        }
      },
    }
  },
}
