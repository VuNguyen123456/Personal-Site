/**
 * Moves inline SVG data URIs out of eeveelution-dividers.css into src/dividers/css/*.svg,
 * so the browser only downloads the art for the palette that is active.
 *
 * The build-*.mjs divider scripts write inline SVGs, so run this after any of them.
 * Safe to re-run: rules that already point at a file are left alone.
 * Run: node scripts/extract-divider-svgs.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cssPath = path.join(root, "src", "eeveelution-dividers.css");
const outDir = path.join(root, "src", "dividers", "css");

const css = fs.readFileSync(cssPath, "utf8");
const written = new Map();

/** Name a file after the rule it came from, e.g. leafeon-ltr or jolteon-static. */
function nameForRule(offset) {
  const before = css.slice(0, offset);
  const selector = before.slice(before.lastIndexOf("}") + 1);
  const palette = selector.match(/data-palette="([a-z]+)"/)?.[1];
  if (!palette) throw new Error(`No palette selector found before offset ${offset}`);
  if (selector.includes("prefers-reduced-motion")) return `${palette}-static`;
  const ltr = selector.includes("--crawl-ltr");
  const rtl = selector.includes("--crawl-rtl");
  if (ltr === rtl) return palette;
  return `${palette}-${ltr ? "ltr" : "rtl"}`;
}

const next = css.replace(/url\("data:image\/svg\+xml,([^"]*)"\)/g, (_match, encoded, offset) => {
  const svg = decodeURIComponent(encoded);
  const name = nameForRule(offset);

  // Both directions often share identical art; keep one file for them.
  const twin = [...written].find(([, content]) => content === svg)?.[0];
  if (twin) return `url("./dividers/css/${twin}.svg")`;

  if (written.has(name)) throw new Error(`Two different SVGs would be named ${name}.svg`);
  written.set(name, svg);
  return `url("./dividers/css/${name}.svg")`;
});

fs.mkdirSync(outDir, { recursive: true });
for (const [name, svg] of written) {
  fs.writeFileSync(path.join(outDir, `${name}.svg`), svg);
  console.log(`${name}.svg ${(svg.length / 1024).toFixed(0)} KB`);
}
fs.writeFileSync(cssPath, next);
console.log(`CSS: ${(css.length / 1024).toFixed(0)} KB -> ${(next.length / 1024).toFixed(0)} KB`);
