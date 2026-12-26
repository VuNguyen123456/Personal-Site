/**
 * Moves inline SVG data URIs out of eeveelution-dividers.css into src/dividers/css/*.svg,
 * so the browser only downloads the art for the palette that is active.
 * Also starts every looping animation mid-cycle, so no piece waits and then jumps.
 *
 * The build-*.mjs divider scripts write inline SVGs, so run this after any of them.
 * Safe to re-run: extracted rules and already-shifted animations are left alone.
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

/**
 * SMIL shows an element's resting position until its `begin` time, then jumps to the first
 * keyframe. Moving `begin` back by whole cycles (to zero or below) removes that wait and
 * keeps the pieces staggered exactly as before.
 */
function startLoopsMidCycle(svg) {
  return svg.replace(/<animate(?:Transform)?\s[^>]*>/g, (tag) => {
    const begin = Number(tag.match(/\sbegin=["']([\d.]+)s["']/)?.[1]);
    const dur = Number(tag.match(/\sdur=["']([\d.]+)s["']/)?.[1]);
    if (!(begin > 0) || !(dur > 0) || !/repeatCount=["']indefinite["']/.test(tag)) return tag;
    const shifted = begin - Math.ceil(begin / dur) * dur;
    return tag.replace(/(\sbegin=["'])[\d.]+s/, `$1${shifted.toFixed(3)}s`);
  });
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

for (const file of fs.readdirSync(outDir).filter((name) => name.endsWith(".svg"))) {
  const svgPath = path.join(outDir, file);
  const svg = fs.readFileSync(svgPath, "utf8");
  const shifted = startLoopsMidCycle(svg);
  if (shifted !== svg) fs.writeFileSync(svgPath, shifted);
}
console.log(`CSS: ${(css.length / 1024).toFixed(0)} KB -> ${(next.length / 1024).toFixed(0)} KB`);
