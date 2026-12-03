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

## The rules

dependency-cruiser enforces them (`.dependency-cruiser.cjs`). Run `npm run lint:boundaries`, or `npm run check` for everything.

1. **Entry-point boundary.** Code outside a module (routes, UI, other modules) imports only that module's root files, never anything in its subfolders.
2. **Intra-module freedom.** A module's own files import each other freely.
3. **Tests through the entry points.** Files in `<module>/tests/` import entry points and their own `tests/` fixtures, never any module's subfolder internals, not even their own. Nothing outside `tests/` imports from it.
4. **No cycles.** No dependency cycles anywhere in `src/`.
5. **Every module has tests.** `scripts/check-module-tests.mjs` fails a module without a `tests/` folder holding at least one test.

Modules are flat: one level of folders under `src/modules/`. A module never contains another module.

Four layer rules sit beside them: `src/domain/` imports no UI code and no React (`domain-no-ui`) and no module (`domain-no-modules`), a module imports no screen code, no `App` or `main` and no React (`modules-no-ui`), and nothing in `src/` imports `server/` (`browser-no-server`).

If a rule ever has to land with violations already in the code, record them with `npx depcruise src --baseline`, which writes `.dependency-cruiser-known-violations.json`. That list only shrinks: rerun the command after fixing one, and never add to it by hand.
