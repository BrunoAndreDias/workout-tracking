import { slugify } from './lib/impl.ts'

export function toSlug(title: string): string {
  return slugify(title)
}
