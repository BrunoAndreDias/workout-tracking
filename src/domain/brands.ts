type Branded = string & { readonly __brand: string }

export type Guard<T> = (v: unknown) => v is T

export const brandGuard =
  <T extends Branded>(fits: (text: string) => boolean): Guard<T> =>
  (v: unknown): v is T =>
    typeof v === 'string' && fits(v)

export function mint<T extends Branded>(text: string, is: Guard<T>): T {
  if (!is(text)) throw new Error(`"${text}" does not fit its brand`)
  return text
}
