// Runs in the browser: draws every painting through the painted renderer, as Scene does,
// and lays them out on one sheet. Bundled and driven by contact-sheet.mjs.
import { Painter } from "../../lib/painter";
import { ART_H, ART_W, paintings } from "../../lib/paintings";
import { PaintRaster } from "../../lib/raster";

const COLS = 8;
const TW = 320;
const TH = 200;
const LABEL = 22;

const gl = document.createElement("canvas");
const painter = Painter.create(gl);
if (!painter) throw new Error("no WebGL");
painter.resize(TW * 2, TH * 2);
const r = new PaintRaster(ART_W, ART_H, 5);
const sheet = document.createElement("canvas");
const rows = Math.ceil(paintings.length / COLS);
sheet.width = COLS * TW;
sheet.height = rows * (TH + LABEL);
document.body.append(sheet);
const ctx = sheet.getContext("2d")!;
ctx.fillStyle = "#111";
ctx.fillRect(0, 0, sheet.width, sheet.height);
ctx.font = "13px sans-serif";

const report: { id: string; mean: number; spread: number; lit: boolean }[] = [];
paintings.forEach((p, i) => {
  const subject = new Uint8Array(p.colors.length);
  for (const c of p.look?.subject?.colors ?? []) subject[c] = 128;
  const colors = new Uint8Array(p.colors.length * 3);
  p.colors.forEach((h, j) => {
    const n = parseInt(h.slice(1), 16);
    colors.set([n >> 16, (n >> 8) & 255, n & 255], j * 3);
  });
  r.begin();
  p.render(r, { t: 30, still: false });
  painter.upload(0, r, colors, subject, p.look);
  painter.draw({ t: 30, level: 0.6, bass: 0.4, treb: 0.5, lift: 0, ripples: p.look?.water?.ripple ? [{ x: p.look.water.ripple[0], y: p.look.water.ripple[1], age: 0.9, v: 1 }] : [], fade: 0, pool: null, dim: 0, view: [0, 0, 1, 1] });
  const x = (i % COLS) * TW;
  const y = Math.floor(i / COLS) * (TH + LABEL);
  ctx.drawImage(gl, x, y, TW, TH);
  ctx.fillStyle = "#ddd";
  ctx.fillText(p.id, x + 6, y + TH + 15);
  // A broken picture shows as black, blown out, or one flat colour.
  const px = ctx.getImageData(x, y, TW, TH).data;
  let sum = 0;
  let sq = 0;
  for (let k = 0; k < px.length; k += 4) {
    const l = (px[k] * 0.3 + px[k + 1] * 0.59 + px[k + 2] * 0.11) / 255;
    sum += l;
    sq += l * l;
  }
  const n = px.length / 4;
  const mean = sum / n;
  report.push({ id: p.id, mean, spread: Math.sqrt(Math.max(0, sq / n - mean * mean)), lit: Boolean(p.look?.light || p.look?.none) });
});
(window as unknown as { report: unknown }).report = report;
