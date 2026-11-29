export function fakeServer(initial: Record<string, { doc: string; rev: number }> = {}) {
  const stores = new Map(Object.entries(initial))
  const server = {
    stores,
    pulls: [] as string[],
    up: true,
    fetch: async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
      if (!server.up) throw new TypeError('Failed to fetch')
      const [path, query] = String(url).split('?')
      server.pulls.push(String(url))
      if (!init?.method && path === '/api/stores') {
        const have = new URLSearchParams(query).get('have')?.split(',') ?? []
        return Response.json(Object.fromEntries([...stores].map(([key, s]) => [key, have.includes(`${key}:${s.rev}`) ? { rev: s.rev } : s])))
      }
      const key = decodeURIComponent(path.slice('/api/stores/'.length))
      if (!init?.method) return Response.json(stores.get(key) ?? { doc: null, rev: 0 })
      const { doc, baseRev } = JSON.parse(String(init.body)) as { doc: string; baseRev: number | null }
      const current = stores.get(key)
      if (current?.doc !== doc && (current?.rev ?? null) !== baseRev) return Response.json({ doc: current?.doc ?? null, rev: current?.rev ?? 0 }, { status: 409 })
      const rev = current?.doc === doc ? current.rev : (current?.rev ?? 0) + 1
      stores.set(key, { doc, rev })
      return Response.json({ rev })
    },
  }
  return server
}

export const hang = (_url: string | URL | Request, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal?.reason)))
