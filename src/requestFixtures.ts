export const hang = (_url: string | URL | Request, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal?.reason)))

export const answering = (response: Response) => () => Promise.resolve(response)

export const down = () => Promise.reject(new TypeError('Failed to fetch'))
