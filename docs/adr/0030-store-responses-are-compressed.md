# Store responses are compressed with brotli at quality 4

A year of stores is about 2.6 MB of JSON, which the phone fetches from the Mac on every open. `server/compress.ts` compresses text responses with brotli or gzip, whichever the request accepts. Brotli's default quality takes seconds on megabytes; quality 4 compresses about as well as gzip's default, and faster. Images, fonts and wasm are sent as they are: they are compressed already, or too large to compress on every request.
