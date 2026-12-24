// Measures every recording in lib/site.ts ahead of time, so the paintings can follow the
// music without the browser ever touching the audio (no AnalyserNode, no audio graph).
//
//   node scripts/envelopes.mjs            # every piece that has no envelope yet
//   node scripts/envelopes.mjs --all      # measure everything again
//   node scripts/envelopes.mjs swan       # only pieces whose id contains "swan"
//
// Needs ffmpeg on the PATH and a network connection to upload.wikimedia.org.
// For each piece it writes public/envelopes/<piece id>.json:
//
//   { "v": 1, "duration": 183.589, "rate": 10, "data": "<base64>" }
//
// `data` holds `rate` frames a second, four bytes a frame (0–255): overall level, low band
// (below ~200 Hz), high band (above ~3 kHz) and onset strength. Each is scaled to the piece's
// own loud passages, so a quiet nocturne still reaches full light at its climax.
// `duration` is the exact decoded length of the Ogg file, in seconds.
// It also rewrites lib/durations.ts, every piece's duration by id.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pieceId, site } from "../lib/site.ts";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public", "envelopes");
const RATE = 22050; // decode rate: plenty for a 3 kHz high band
const FPS = 10; // envelope frames a second
const HOP = 512; // onset hop, about 23 ms
const JOBS = 1; // Wikimedia refuses bursts of parallel downloads
const AGENT = "classican-envelopes/1 (https://github.com/jaequery/classican)"; // Wikimedia asks every client to name itself

const args = process.argv.slice(2);
const all = args.includes("--all");
const filter = args.find((a) => !a.startsWith("--"));

/** RBJ biquad, run in place over a copy of `x`. */
function biquad(x, type, f0, q = Math.SQRT1_2) {
  const w = (2 * Math.PI * f0) / RATE;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  let b0, b1, b2;
  if (type === "low") {
    b0 = (1 - cos) / 2;
    b1 = 1 - cos;
    b2 = b0;
  } else {
    b0 = (1 + cos) / 2;
    b1 = -(1 + cos);
    b2 = b0;
  }
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = v;
    y[i] = v;
  }
  return y;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Download a recording, waiting and retrying while Wikimedia says to slow down. */
async function download(url, file) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": AGENT } });
    if (res.ok) {
      writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      return Number(res.headers.get("x-content-duration")) || null;
    }
    if ((res.status === 429 || res.status >= 500) && attempt < 6) {
      const wait = Number(res.headers.get("retry-after")) * 1000 || 5000 * 2 ** attempt;
      console.log(`  ${res.status}, waiting ${Math.round(wait / 1000)}s`);
      await sleep(wait);
      continue;
    }
    throw new Error(`download failed: HTTP ${res.status}`);
  }
}

function ffmpeg(file) {
  return new Promise((resolve, reject) => {
    const ff = spawn("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"]);
    const chunks = [];
    let err = "";
    ff.stdout.on("data", (c) => chunks.push(c));
    ff.stderr.on("data", (c) => (err += c));
    ff.on("error", reject);
    ff.on("close", (code) => {
      if (code !== 0) return reject(new Error(`ffmpeg exited ${code}: ${err.trim()}`));
      const buf = Buffer.concat(chunks);
      resolve(new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 4)));
    });
  });
}

async function decode(url) {
  const dir = mkdtempSync(path.join(tmpdir(), "envelope-"));
  try {
    const file = path.join(dir, "audio.ogg");
    const expected = await download(url, file);
    const x = await ffmpeg(file);
    const seconds = x.length / RATE;
    // A truncated download decodes without complaint, so check it against the length Commons reports.
    if (seconds < 5 || (expected && Math.abs(seconds - expected) > 1)) throw new Error(`decoded ${seconds.toFixed(1)}s, expected ${expected ?? "more"}`);
    return x;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const quantile = (values, q) => {
  const s = Float64Array.from(values).sort();
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(q * (s.length - 1))))];
};
const db = (ms) => 10 * Math.log10(ms + 1e-12);

/** Map decibels onto 0–1: the piece's loud passages (95th percentile) reach 1, `range` dB below is 0. */
function scale(dbs, range) {
  const top = quantile(dbs, 0.95);
  return dbs.map((d) => Math.max(0, Math.min(1, (d - (top - range)) / range)));
}

function analyse(x) {
  const low = biquad(x, "low", 200);
  const high = biquad(x, "high", 3000);
  const win = RATE / FPS;
  const frames = Math.ceil(x.length / win);
  const all = new Float64Array(frames);
  const lo = new Float64Array(frames);
  const hi = new Float64Array(frames);
  for (let f = 0; f < frames; f++) {
    let a = 0, b = 0, c = 0;
    const end = Math.min(x.length, (f + 1) * win);
    for (let i = f * win; i < end; i++) {
      a += x[i] * x[i];
      b += low[i] * low[i];
      c += high[i] * high[i];
    }
    const n = Math.max(1, end - f * win);
    all[f] = db(a / n);
    lo[f] = db(b / n);
    hi[f] = db(c / n);
  }

  // Onsets: the rise in log energy of three bands from one hop to the next, strongest hop per frame.
  const flux = new Float64Array(frames);
  let prev = null;
  for (let s = 0; s + HOP <= x.length; s += HOP) {
    let a = 0, b = 0, c = 0;
    for (let i = s; i < s + HOP; i++) {
      a += low[i] * low[i];
      c += high[i] * high[i];
      const mid = x[i] - low[i] - high[i];
      b += mid * mid;
    }
    const e = [db(a / HOP), db(b / HOP), db(c / HOP)];
    if (prev) {
      let rise = 0;
      for (let k = 0; k < 3; k++) rise += Math.max(0, e[k] - Math.max(prev[k], -90));
      const f = Math.min(frames - 1, Math.floor(s / win));
      if (rise > flux[f]) flux[f] = rise;
    }
    prev = e;
  }
  const floor = quantile(flux, 0.5);
  const peak = Math.max(floor + 1, quantile(flux, 0.99));

  const level = scale(Array.from(all), 36);
  const bass = scale(Array.from(lo), 30);
  const treb = scale(Array.from(hi), 30);
  const bytes = new Uint8Array(frames * 4);
  for (let f = 0; f < frames; f++) {
    bytes[f * 4] = Math.round(level[f] * 255);
    bytes[f * 4 + 1] = Math.round(bass[f] * 255);
    bytes[f * 4 + 2] = Math.round(treb[f] * 255);
    bytes[f * 4 + 3] = Math.round(Math.max(0, Math.min(1, (flux[f] - floor) / (peak - floor))) * 255);
  }
  return { duration: Math.round((x.length / RATE) * 1000) / 1000, data: Buffer.from(bytes).toString("base64") };
}

mkdirSync(OUT, { recursive: true });
const tracks = site.tracks.map((t) => ({ id: pieceId(t), url: t.ogg }));
const todo = tracks.filter((t) => (!filter || t.id.includes(filter)) && (all || filter || !existsSync(path.join(OUT, `${t.id}.json`))));
console.log(`${todo.length} of ${tracks.length} pieces to measure`);

let failed = 0;
const queue = [...todo];
await Promise.all(
  Array.from({ length: JOBS }, async () => {
    for (let t = queue.shift(); t; t = queue.shift()) {
      try {
        const env = analyse(await decode(t.url));
        writeFileSync(path.join(OUT, `${t.id}.json`), JSON.stringify({ v: 1, duration: env.duration, rate: FPS, data: env.data }) + "\n");
        console.log(`${t.id}: ${env.duration}s`);
      } catch (e) {
        failed++;
        console.error(`${t.id}: ${e.message}`);
      }
    }
  }),
);

// Every measured piece's duration, for code that needs it without loading an envelope.
const durations = {};
for (const t of tracks) {
  const file = path.join(OUT, `${t.id}.json`);
  if (existsSync(file)) durations[t.id] = JSON.parse(readFileSync(file, "utf8")).duration;
}
writeFileSync(
  path.join(ROOT, "lib", "durations.ts"),
  `// Written by scripts/envelopes.mjs: each recording's exact length in seconds, by piece id.\n// Run the script again after adding or changing a recording.\n\nexport const durations: Record<string, number> = ${JSON.stringify(durations, null, 2)};\n`,
);
console.log(`${Object.keys(durations).length} durations written${failed ? `, ${failed} failed` : ""}`);
process.exit(failed ? 1 : 0);
