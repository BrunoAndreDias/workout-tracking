import { catalogEntry } from '../../../domain/exerciseCatalog.ts'
import type { Role } from '../../../domain/workouts.ts'

export function startingRole(name: string): Role {
  const entry = catalogEntry(name)
  if (!entry) return 'isolation'
  return entry.pattern === 'core' ? 'abs' : entry.kind === 'compound' ? 'secondary' : 'isolation'
}
