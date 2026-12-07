import type { Server } from 'node:http'

export async function listenOnFreePort(server: Server): Promise<URL> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (typeof address !== 'object' || address === null) throw new Error('The test server has no TCP port')
  return new URL(`http://127.0.0.1:${address.port}/`)
}
