// A contact sheet of every painting (the Moldau's scenes included) through the painted
// renderer, and a check that none of them comes out broken: black, blown out or flat, or
// without a light of its own (`look.light`, or a `look.none` note saying why not).
//
//   TOOLS_DIR=/path/with/node_modules/{playwright,esbuild} node scripts/contact-sheet/contact-sheet.mjs [out.jpg]
//
// Exits 1 if any painting looks broken.
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.TOOLS_DIR ?? process.cwd(), "noop.js"));
const { chromium } = require("playwright");
const esbuild = require("esbuild");

const out = process.argv[2] ?? "scripts/contact-sheet/contact-sheet.jpg";
const here = path.dirname(new URL(import.meta.url).pathname);
const { outputFiles } = await esbuild.build({ entryPoints: [path.join(here, "sheet.ts")], bundle: true, write: false, format: "iife" });

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 2560, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.setContent("<!doctype html><body style='margin:0;background:#111'></body>");
await page.addScriptTag({ content: outputFiles[0].text });
const report = await page.evaluate(() => window.report);
if (!report) throw new Error(errors.join("\n") || "the sheet did not draw");
await page.locator("canvas").screenshot({ path: out, type: "jpeg", quality: 82 });
await browser.close();

const broken = report.filter((r) => r.mean < 0.04 || r.mean > 0.92 || r.spread < 0.02 || !r.lit);
for (const r of report) console.log(`${r.id.padEnd(24)} mean ${r.mean.toFixed(2)}  spread ${r.spread.toFixed(2)}${r.lit ? "" : "  UNLIT"}${broken.includes(r) ? "  BROKEN" : ""}`);
console.log(`${report.length} paintings, ${broken.length} broken; sheet at ${out}`);
process.exit(broken.length ? 1 : 0);
