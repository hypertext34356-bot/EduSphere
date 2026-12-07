// Compiles the pure-logic parts of the physics engine and runs the tests with
// Node's built-in test runner. No extra test framework is needed.
//
//   npm test                         run everything
//   npm test -- content-core assess  run only test files whose name contains one of the words
//
// A filtered run compiles ONLY the matching test files (and what they import)
// into its own private folder, so several runs can happen at the same time
// without disturbing each other.
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ui = join(dirname(fileURLToPath(import.meta.url)), "..");
const filters = process.argv.slice(2).filter(a => !a.startsWith("-"));
const isFiltered = filters.length > 0;

const outName = isFiltered ? `.test-out-${process.pid}` : ".test-out";
const out = join(ui, outName);
const tempConfig = join(ui, `.tsconfig.test.${process.pid}.json`);

function cleanup() {
  rmSync(out, { recursive: true, force: true });
  rmSync(tempConfig, { force: true });
}
cleanup();

let configFile = "tsconfig.test.json";
if (isFiltered) {
  const tests = readdirSync(join(ui, "tests"))
    .filter(n => n.endsWith(".test.ts") && filters.some(f => n.includes(f)))
    .map(n => `tests/${n}`);
  if (!tests.length) {
    console.error(`No test file matches: ${filters.join(", ")}`);
    process.exit(1);
  }
  writeFileSync(tempConfig, JSON.stringify({
    extends: "./tsconfig.test.json",
    compilerOptions: { outDir: outName },
    include: [],
    files: tests
  }));
  configFile = `.tsconfig.test.${process.pid}.json`;
}

const tsc = spawnSync("npx", ["--no-install", "tsc", "-p", configFile], {
  cwd: ui, stdio: "inherit", shell: process.platform === "win32"
});
if (tsc.status !== 0) { cleanup(); process.exit(tsc.status ?? 1); }

// The emitted files are ES modules.
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "package.json"), '{"type":"module"}');

function collect(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return collect(path);
    return name.endsWith(".test.js") ? [path] : [];
  });
}

const files = collect(join(out, "tests"));
const run = spawnSync(process.execPath, ["--test", ...files], { cwd: ui, stdio: "inherit" });
if (isFiltered) cleanup();
process.exit(run.status ?? 1);
