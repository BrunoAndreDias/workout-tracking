# The Store server module owns the conversation with the server's Stores

The app talks to the server's Stores in two ways. It lists them as it opens and when it retries, and it saves one Store at a time. Before this, sync built the list and save URLs, wrote the "revisions I hold" list and passed `requestJson` a check that filled in Stores the server left out. Read-only mode had its own path. Sync's tests and Page Data's tests each carried a fake server that routed a fake `fetch` by splitting URLs, and the e2e driver built the same URLs a third time. The rules both ends share sat in a loose file in `src/`, beside the feedback reply checks. A change to a URL or to the conflict rule touched four places, and nothing checked that the fakes answered as the server does.

A deep module, `src/modules/store-server/`, now owns that conversation. It is the only code that knows the server's Store URLs, and it holds the rules for conflicts and for listing. It has three entry points:

- `storeServer.ts`, the client. A Store server has two calls. `list` takes the revisions this device holds and gives each Store as its document and revision, or as unchanged at a revision the caller holds. `save` takes an address, a document and a base revision and gives the new revision. Each answer is ok, conflict, refused, broken (with the status and body) or offline; a conflict or refusal while listing is broken. The real version, `httpStoreServer`, speaks HTTP through `requestJson` ([ADR-0024](0024-every-client-request-goes-through-requestjson.md)) and is built once with a `fetch`, the server's address (the app's own by default) and its timeouts. `storePath` gives a Store's path, for e2e request matching.
- `memoryStoreServer.ts`, the in-memory version for tests. It applies the same rules, records every list and save, and has switches for down, broken, a refused Store, a broken Store and a throw on the next list or save. A conflict in a test happens the real way, after another device saves first.
- `serverRules.ts`, the rules the server applies. They are the conflict rule, the listing rule, reading a save body and the "revisions I hold" list, and the reply for one Store. The server imports them, so the server and the in-memory version run the same code.

Sync and Page Data take a Store server instead of `fetch`, and the app's startup builds the real one. Read-only mode lists with nothing held. The e2e driver seeds and reads Stores through the real version pointed at the test server. One test on the server side runs the same script of lists and saves through the real version on the real endpoint and through the in-memory version, and expects the same outcomes. The feedback reply checks moved next to the feedback requests.

## Considered options

- Keep the shared rules in one file and give each test its own fake `fetch`. Smaller, but the fakes keep speaking HTTP and can drift from the server.
- A third call to read one Store for read-only mode. Listing with nothing held already gives every Store whole.
