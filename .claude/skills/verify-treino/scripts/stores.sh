#!/usr/bin/env bash
# Prints what the instance's SQLite database holds, read-only: the server's side of a persistence proof.
# Usage: stores.sh RUN_DIR [store] [--snapshots]
#   no store     one line per store: key, rev, updated_at, bytes
#   store        that store's doc, pretty-printed; a store is named by its address after the colon, such as workout-plans
#   --snapshots  the daily snapshots instead: day, key, bytes (or that store's snapshot docs)
# It only opens $RUN_DIR/workout.sqlite, never the user's database, through server/diskStores.ts.
set -euo pipefail
RUN_DIR="${1:?usage: stores.sh RUN_DIR [store] [--snapshots]}"
shift
ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
DB="$RUN_DIR/workout.sqlite"
[ -f "$DB" ] || { echo "stores: no database at $DB" >&2; exit 1; }
exec node --no-warnings --input-type=module -e '
const [root, db, ...args] = process.argv.slice(1)
const { readDiskStores } = await import(`${root}/server/diskStores.ts`)
const { STORE_ADDRESSES } = await import(`${root}/src/modules/storage/addresses.ts`)
const names = new Map(STORE_ADDRESSES.map((address) => [address.slice(address.indexOf(":") + 1), address]))
const snapshots = args.includes("--snapshots")
const named = args.filter((arg) => arg !== "--snapshots")
const unknown = named.find((arg) => !names.has(arg))
if (unknown !== undefined) {
  console.error(`stores: unknown store '"'"'${unknown}'"'"' (${[...names.keys()].join(", ")})`)
  process.exit(1)
}
const store = names.get(named.at(-1))
const pretty = (doc) => { try { return JSON.stringify(JSON.parse(doc), null, 2) } catch { return doc } }
const disk = readDiskStores(db)
if (snapshots) {
  const rows = disk.snapshots.filter((r) => store === undefined || r.key === store)
  if (rows.length === 0) console.log("stores: no snapshots")
  for (const r of rows) console.log(store ? `== ${r.day} ${r.key}\n${pretty(r.doc)}` : `${r.day}  ${r.key}  ${[...r.doc].length} bytes`)
} else if (store) {
  const r = disk.stores.find((s) => s.key === store)
  if (!r) { console.log(`stores: ${store} is not on the server`); process.exit(0) }
  console.log(`== ${store} rev ${r.rev} updated ${r.updatedAt}\n${pretty(r.doc)}`)
} else {
  if (disk.stores.length === 0) console.log("stores: the server holds no store")
  for (const r of disk.stores) console.log(`${r.key}  rev ${r.rev}  ${r.updatedAt}  ${[...r.doc].length} bytes`)
}
' "$ROOT" "$DB" "$@"
