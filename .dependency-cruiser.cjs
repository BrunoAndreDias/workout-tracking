const PACKAGES_ROOT = "src/modules";

const R = PACKAGES_ROOT;
const PACKAGE_INTERNALS = `^${R}/[^/]+/[^/]+/`;

module.exports = {
  forbidden: [
    {
      name: "entrypoint-boundary-from-app",
      comment:
        "App/root code may import a module's entry points (its root files), but nothing inside its subfolders.",
      severity: "error",
      from: { pathNot: `^${R}/` },
      to: { path: PACKAGE_INTERNALS },
    },
    {
      name: "entrypoint-boundary-across-packages",
      comment:
        "A module's own files import each other freely, but may reach OTHER modules only through their entry points, never their internals.",
      severity: "error",
      from: { path: `^${R}/([^/]+)/`, pathNot: `^${R}/[^/]+/tests/` },
      to: {
        path: PACKAGE_INTERNALS,
        pathNot: `^${R}/$1/`,
      },
    },
    {
      name: "tests-through-entrypoints",
      comment:
        "A module's tests exercise it through its entry points like everyone else: they may import any module's entry points and their own tests/ fixtures, but never any module's internals, not even their own.",
      severity: "error",
      from: { path: `^${R}/([^/]+)/tests/` },
      to: {
        path: PACKAGE_INTERNALS,
        pathNot: `^${R}/$1/tests/`,
      },
    },
    {
      name: "tests-folder-is-private",
      comment:
        "A module's tests/ folder is reachable only from tests: nothing else may import fixtures.",
      severity: "error",
      from: { pathNot: `^${R}/[^/]+/tests/` },
      to: { path: `^${R}/[^/]+/tests/` },
    },
    {
      name: "test-fakes-only-from-tests",
      comment:
        "A module's testing.ts entry point and its lib/testing/ folder hold fakes for other modules' tests to share. Only tests import them, so app code never runs on a fake.",
      severity: "error",
      from: {
        pathNot: [
          `^${R}/[^/]+/tests/`,
          "\\.test\\.tsx?$",
          `^${R}/[^/]+/testing\\.ts$`,
          `^${R}/[^/]+/lib/testing/`,
        ],
      },
      to: { path: [`^${R}/[^/]+/testing\\.ts$`, `^${R}/[^/]+/lib/testing/`] },
    },
    {
      name: "no-circular",
      comment:
        "No dependency cycles. A cycle made only of type imports compiles away, so it does not count.",
      severity: "error",
      from: {},
      to: { circular: true, viaOnly: { dependencyTypesNot: ["type-only"] } },
    },
    {
      name: "domain-no-ui",
      comment:
        "src/domain holds the data and rules; the UI depends on it, never the reverse. It imports no UI code and no React.",
      severity: "error",
      from: { path: "^src/domain/" },
      to: {
        path: [
          "^src/(ui|design-system)/",
          "^src/(App|main)\\.tsx$",
          "(^|/)node_modules/(react|react-dom)/",
        ],
      },
    },
    {
      name: "domain-no-modules",
      comment:
        "Modules build on src/domain (its parsers and rules), so the domain never imports a module.",
      severity: "error",
      from: { path: "^src/domain/" },
      to: { path: `^${R}/` },
    },
    {
      name: "modules-no-ui",
      comment:
        "A module in src/modules holds behaviour the UI depends on, never the reverse. It imports no screen code, no App or main, and no React.",
      severity: "error",
      from: { path: `^${R}/` },
      to: {
        path: [
          "^src/(ui|design-system)/",
          "^src/(App|main)\\.tsx$",
          "(^|/)node_modules/(react|react-dom)/",
        ],
      },
    },
    {
      name: "browser-no-server",
      comment:
        "Code in src/ ships to the browser, so it never imports server/: that code opens the database and runs only in Node. Talk to it over the store API.",
      severity: "error",
      from: { path: "^src/" },
      to: { path: "^server/" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.app.json" },
    enhancedResolveOptions: {
      extensions: [".ts", ".tsx", ".js", ".jsx", ".json"],
    },
  },
};
