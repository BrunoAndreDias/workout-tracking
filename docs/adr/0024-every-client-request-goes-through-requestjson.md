# Every client request goes through requestJson

**Deprecated** on 2026-12-03. The rule is in `CODING_STANDARDS.md` (Every server request goes through requestJson). The record below is kept for its reasons and is not maintained.

The app called the server two ways. Sync used its own `requestJson`, with a timeout, the status sorting of [ADR-0008](0008-refused-changes-and-the-crash-page.md) and [ADR-0016](0016-a-sync-error-is-not-offline.md), and a parser that checks the body. The feedback form used a bare `fetch` with no timeout and cast `res.json()`. Its POST waits on `gh issue create`, so a `gh` that hung kept the form on `A criar a issue…` forever, and the next endpoint would have copied the shorter version.

`requestJson` now lives in `src/requestJson.ts`, and every request the browser makes to the server goes through it, with a timeout and a check function the caller must pass. Its answer keeps the HTTP status and the checked body of every reply, not only a 2xx, so a caller can show the server's error. A request that never reached the server has the status `unreachable`, and one that ran past its timeout has the status `timeout`; both are `offline` to sync. The feedback form tells them apart, because after a timeout the issue may have been filed anyway, so it asks the user to look on GitHub before trying again.

## Considered options

- Keep the bare `fetch` in the feedback form and only add a timeout and a guard. Smaller, but two templates stay for the next endpoint.
- Leave it as it was. The form could hang forever.
