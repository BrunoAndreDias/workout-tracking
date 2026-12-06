# One body reader: drain the body, then answer 413

Every server endpoint is written as `endpoint(failureBody, handle)` from `server/json.ts`. It hands `handle` the parsed URL, and turns anything `handle` throws into a logged JSON 500 with that endpoint's `failureBody`. The handler reads a request body with `readBody(req, maxBytes)` and answers with `send(res, status, body)`. `apiHandler` in `server/api.ts` routes the reset, feedback and store endpoints, and is the one API that vite and `server/serve.ts` mount. The store API passes 64 MiB, the feedback endpoint 64 KiB, and the test server's reset answers through the same `send`.

`readBody` reads a body over the limit to its end, keeping none of the bytes past it, and returns null; the endpoint then answers 413. A server that stops reading and closes the socket instead saves the bandwidth of a huge body, but the browser sees a dropped connection rather than the 413. The sync layer reads a dropped connection as offline and retries every 15 seconds forever, where a 413 is a refusal the app shows the user ([ADR-0008](0008-refused-changes-and-the-crash-page.md)). The server takes no request from the internet, only from the owner's devices and, under `serve:phone`, the same Wi-Fi ([ADR-0009](0009-software-factory-security-model.md)), so the bandwidth a huge body costs is not worth the dropped connection.

## Consequences

The feedback endpoint used its own reader, `readJson`, which closed the connection past 64 KiB. It now drains like the store API, so the panel gets `O feedback é demasiado longo.` instead of a network error.

The `treino-server/replies-through-json` oxlint rule (`lint/server-replies.mjs`) fails a file in `server/` or `scripts/` that writes a reply by hand (`writeHead`, `headersSent`, `statusCode`, `setHeader` or `endCompressed`) or reads `req.url` instead of the URL `endpoint` passes. Only `server/json.ts`, `server/compress.ts` under it, and `server/static.ts`, which serves files rather than JSON, may.
