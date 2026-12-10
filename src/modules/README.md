# Modules

Each folder in `src/modules/` is a **deep module**: a lot of behaviour behind a small interface.

```
src/modules/
  <name>/
    index.ts          ← an entry point (public). Import this from outside.
    other-entry.ts    ← another entry point. A module may expose several.
    lib/              ← implementation: private, free to import each other.
    tests/            ← tests + fixtures: private, test through the entry points.
```

Copy `example/` to start a new module.

**Import only through a module's entry points (its root files).** Anything in a subfolder is private, whatever the folder is called.

**Expose several small entry points** rather than one barrel `index.ts` that re-exports a whole subtree.

Modules are flat: a module never contains another module. `npm run lint:boundaries` checks the import rules in `.dependency-cruiser.cjs` and prints the reason for each one it finds broken.
