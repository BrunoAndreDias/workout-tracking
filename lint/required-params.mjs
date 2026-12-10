import { readFileSync } from 'node:fs'
import { relative } from 'node:path'

const BASELINE = new URL('./params-baseline.json', import.meta.url)
const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'))

const FUNCTIONS = [
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
  'TSDeclareFunction',
  'TSFunctionType',
  'TSConstructorType',
  'TSMethodSignature',
  'TSCallSignatureDeclaration',
  'TSConstructSignatureDeclaration',
]

const unwrap = (param) => (param.type === 'TSParameterProperty' ? param.parameter : param)

const referenceName = (type) => (type?.type === 'TSTypeReference' && type.typeName.type === 'Identifier' ? type.typeName.name : null)

const WRAPPERS = new Set(['Partial', 'Readonly', 'Required', 'Pick', 'Omit', 'NonNullable'])

const partialsIn = (type) => {
  if (type === null || type === undefined) return []
  if (type.type === 'TSUnionType' || type.type === 'TSIntersectionType') return type.types.flatMap(partialsIn)
  const args = type.typeArguments?.params ?? type.typeParameters?.params ?? []
  if (referenceName(type) === 'Partial') return namesIn(args[0])
  return WRAPPERS.has(referenceName(type)) ? partialsIn(args[0]) : []
}

const namesIn = (type) => {
  if (type === null || type === undefined) return []
  if (type.type === 'TSUnionType' || type.type === 'TSIntersectionType') return type.types.flatMap(namesIn)
  const name = referenceName(type)
  if (name === null) return []
  const args = type.typeArguments?.params ?? type.typeParameters?.params ?? []
  return WRAPPERS.has(name) ? [name, ...namesIn(args[0])] : [name]
}

const exported = (node) => node.parent?.type === 'ExportNamedDeclaration' || node.parent?.type === 'ExportDefaultDeclaration'

const literalMembers = (type) => {
  if (type.type === 'TSTypeLiteral') return type.members
  if (type.type === 'TSIntersectionType' || type.type === 'TSUnionType') return type.types.flatMap(literalMembers)
  return []
}

const optionalMembers = (members) => members.filter((member) => member.type === 'TSPropertySignature' && member.optional)

export const requiredParams = {
  meta: { type: 'suggestion', docs: { description: 'Bans optional and defaulted function parameters and options; files in lint/params-baseline.json may keep at most their count.' } },
  create(context) {
    const found = []
    const declared = new Map()
    const referenced = new Set()
    const partial = new Set()
    const checkPattern = (node) => {
      if (node.type === 'AssignmentPattern') {
        found.push(node)
        checkPattern(node.left)
        return
      }
      if (node.optional) found.push(node)
      if (node.type === 'ObjectPattern') for (const property of node.properties) if (property.type === 'Property') checkPattern(property.value)
      if (node.type === 'ArrayPattern') for (const element of node.elements) if (element !== null) checkPattern(element)
      const type = node.typeAnnotation?.typeAnnotation
      if (type !== undefined) {
        found.push(...optionalMembers(literalMembers(type)))
        for (const name of namesIn(type)) referenced.add(name)
        for (const name of partialsIn(type)) partial.add(name)
      }
    }
    const membersOf = (name, seen) => {
      if (seen.has(name) || !declared.has(name)) return []
      seen.add(name)
      const { members, bases } = declared.get(name)
      return [...members, ...bases.flatMap((base) => membersOf(base, seen))]
    }
    const checkFunction = (node) => {
      for (const param of node.params) checkPattern(unwrap(param))
    }
    return {
      ...Object.fromEntries(FUNCTIONS.map((type) => [type, checkFunction])),
      TSInterfaceDeclaration(node) {
        if (!exported(node)) declared.set(node.id.name, { members: node.body.body, bases: (node.extends ?? []).flatMap((base) => (base.expression.type === 'Identifier' ? [base.expression.name] : [])) })
      },
      TSTypeAliasDeclaration(node) {
        if (!exported(node)) declared.set(node.id.name, { members: literalMembers(node.typeAnnotation), bases: namesIn(node.typeAnnotation) })
      },
      'Program:exit'(node) {
        const seen = new Set()
        for (const name of referenced) found.push(...optionalMembers(membersOf(name, seen)))
        for (const name of partial) found.push(...membersOf(name, new Set()).filter((member) => member.type === 'TSPropertySignature'))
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
