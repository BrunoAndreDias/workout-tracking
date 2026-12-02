# One body reader: drain the body, then answer 413

Every server endpoint reads a request body with `readBody(req, maxBytes)` and answers with `send(res, status, body)`, both from `server/json.ts`. The store API passes 64 MiB, the feedback endpoint 64 KiB, and the test server's reset answers through the same `send`.

`readBody` reads a body over the limit to its end, keeping none of the bytes past it, and returns null; the endpoint then answers 413. A server that stops reading and closes the socket instead saves the bandwidth of a huge body, but the browser sees a dropped connection rather than the 413. The sync layer reads a dropped connection as offline and retries every 15 seconds forever, where a 413 is a refusal the app shows the user ([ADR-0008](0008-refused-changes-and-the-crash-page.md)). Only the owner's own devices reach the server, so a body worth refusing early never comes.

## Consequences

The feedback endpoint used its own reader, `readJson`, which closed the connection past 64 KiB. It now drains like the store API, so the panel gets `O feedback é demasiado longo.` instead of a network error.
