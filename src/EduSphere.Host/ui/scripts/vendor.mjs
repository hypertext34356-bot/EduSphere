// Copies the browser builds of Three.js and KaTeX out of node_modules into
// wwwroot/vendor so the physics page works fully offline (no CDN needed).
// Run automatically after `npm install`, and again by `npm run build`.
import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, "..");
const vendor = join(ui, "..", "wwwroot", "vendor");

function copyIfPresent(from, to, label) {
  if (!existsSync(from)) {
    console.warn(`[vendor] ${label}: ${from} not found - run "npm install" in the ui folder.`);
    return false;
  }
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true });
  return true;
}

// Three.js (r17x+ splits the build into two files that import each other).
const threeBuild = join(ui, "node_modules", "three", "build");
const threeOut = join(vendor, "three");
for (const file of ["three.module.js", "three.core.js"]) {
  copyIfPresent(join(threeBuild, file), join(threeOut, file), "three");
}

// KaTeX: ES module, stylesheet and the fonts the stylesheet refers to.
const katexDist = join(ui, "node_modules", "katex", "dist");
const katexOut = join(vendor, "katex");
copyIfPresent(join(katexDist, "katex.mjs"), join(katexOut, "katex.mjs"), "katex");
copyIfPresent(join(katexDist, "katex.min.css"), join(katexOut, "katex.min.css"), "katex");

const fonts = join(katexDist, "fonts");
if (existsSync(fonts)) {
  mkdirSync(join(katexOut, "fonts"), { recursive: true });
  for (const f of readdirSync(fonts)) {
    // Every current browser supports woff2; skipping woff/ttf keeps the folder small.
    if (f.endsWith(".woff2")) cpSync(join(fonts, f), join(katexOut, "fonts", f));
  }
}

console.log("[vendor] done ->", vendor);
