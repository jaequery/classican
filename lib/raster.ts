// A tiny indexed-colour rasterizer. Paintings are drawn into a low-resolution
// buffer of palette indices, so every edge lands on a whole pixel and the page
// scales the result up with `image-rendering: pixelated`.

export type Pt = [number, number];

// 4×4 ordered dither: a plane with `level` n shows its second colour on n of 16 pixels.
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export class Raster {
  readonly w: number;
  readonly h: number;
  readonly buf: Uint8Array;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.buf = new Uint8Array(w * h);
  }

  clear(c: number) {
    this.buf.fill(c);
  }

  dot(x: number, y: number, c: number) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.buf[y * this.w + x] = c;
  }

  /** Even-odd scanline fill, sampling pixel centres. */
  fill(pts: Pt[], a: number, b = a, level = 0) {
    this.scan(pts, (x, y) => (level > 0 && BAYER[(y & 3) * 4 + (x & 3)] < level ? b : a));
  }

  /** Light what is already inside `pts`: swap colours through `map` on `level` of 16 pixels. */
  tint(pts: Pt[], map: Partial<Record<number, number>>, level: number) {
    this.scan(pts, (x, y, c) => (BAYER[(y & 3) * 4 + (x & 3)] < level ? (map[c] ?? c) : c));
  }

  /** Called with each run of pixels a fill or tint has just painted. */
  protected mark(_from: number, _to: number) {}

  /** Visit every pixel centre inside `pts` and replace it with `paint(x, y, current)`. */
  protected scan(pts: Pt[], paint: (x: number, y: number, c: number) => number) {
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    const y0 = Math.max(0, Math.floor(minY));
    const y1 = Math.min(this.h - 1, Math.ceil(maxY));
    const xs: number[] = [];
    for (let y = y0; y <= y1; y++) {
      const sy = y + 0.5;
      xs.length = 0;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if (yi > sy !== yj > sy) xs.push(xi + ((sy - yi) / (yj - yi)) * (xj - xi));
      }
      xs.sort((m, n) => m - n);
      const row = y * this.w;
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.max(0, Math.ceil(xs[k] - 0.5));
        const xb = Math.min(this.w - 1, Math.ceil(xs[k + 1] - 0.5) - 1);
        for (let x = xa; x <= xb; x++) this.buf[row + x] = paint(x, y, this.buf[row + x]);
        this.mark(row + xa, row + xb + 1);
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: number) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.dot(x0, y0, c);
      if (x0 === x1 && y0 === y1) return;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  stroke(pts: Pt[], c: number, closed = true) {
    const n = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % pts.length];
      this.line(p[0], p[1], q[0], q[1], c);
    }
  }
}

export function ellipse(cx: number, cy: number, rx: number, ry: number, from = 0, to = Math.PI * 2, n = 28): Pt[] {
  // At least one vertex every ~2/3 art pixel of rim, so a small disc drawn with a few points
  // stays round when the painted renderer draws it at 5×; the pixel painting barely changes.
  n = Math.max(n, Math.min(96, Math.ceil(Math.max(rx, ry) * Math.abs(to - from) * 1.5)));
  const pts: Pt[] = [];
  const full = Math.abs(to - from - Math.PI * 2) < 1e-6;
  const steps = full ? n : n + 1;
  for (let i = 0; i < steps; i++) {
    const a = from + ((to - from) * i) / n;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

export function rect(x: number, y: number, w: number, h: number): Pt[] {
  return [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
}

/** Rotate by `angle` about the origin, then move to (x, y). */
export function place(pts: Pt[], x: number, y: number, angle = 0, scale = 1): Pt[] {
  const c = Math.cos(angle) * scale;
  const s = Math.sin(angle) * scale;
  return pts.map(([px, py]) => [x + px * c - py * s, y + px * s + py * c]);
}

/** Seeded PRNG (mulberry32), so each painting composes the same way every visit. */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Keep the side of a convex polygon where (p - o)·n >= 0 (Sutherland–Hodgman, one edge). */
export function clipHalf(poly: Pt[], o: Pt, n: Pt): Pt[] {
  const side = (p: Pt) => (p[0] - o[0]) * n[0] + (p[1] - o[1]) * n[1];
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const sp = side(p);
    const sq = side(q);
    if (sp >= 0) out.push(p);
    if (sp >= 0 !== sq >= 0) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

/** Clip any convex polygon to the inside of a convex `clipper`. */
export function clipConvex(poly: Pt[], clipper: Pt[]): Pt[] {
  let area = 0;
  for (let i = 0, j = clipper.length - 1; i < clipper.length; j = i++) {
    area += (clipper[j][0] - clipper[i][0]) * (clipper[j][1] + clipper[i][1]);
  }
  const sign = area > 0 ? 1 : -1;
  let out = poly;
  for (let i = 0; i < clipper.length && out.length; i++) {
    const a = clipper[i];
    const b = clipper[(i + 1) % clipper.length];
    out = clipHalf(out, a, [-(b[1] - a[1]) * sign, (b[0] - a[0]) * sign]);
  }
  return out;
}

/**
 * The same drawing calls at `k` times the resolution, for the painted renderer. The
 * paintings only ever call these methods, so every one of them redraws sharp without
 * being edited. Coordinates stay in art pixels (ART_W×ART_H); `buf` is (w·k)×(h·k).
 *
 * `ids` records which fill each pixel came from (tints keep it), so the renderer can turn
 * a fill's dither into one smooth colour without blurring across the edge of a plane.
 */
export class PaintRaster extends Raster {
  readonly k: number;
  readonly ids: Uint8Array;
  private id = 0;
  private tinting = false;

  constructor(w: number, h: number, k: number) {
    super(w * k, h * k);
    this.k = k;
    this.ids = new Uint8Array(this.buf.length);
  }

  private up(pts: Pt[]): Pt[] {
    const k = this.k;
    return pts.map(([x, y]) => [x * k, y * k]);
  }

  protected mark(from: number, to: number) {
    if (!this.tinting) this.ids.fill(this.id, from, to);
  }

  clear(c: number) {
    super.clear(c);
    this.ids.fill(0);
    this.id = 0;
  }

  /** Start a fresh frame: ids count from the beginning again. */
  begin() {
    this.id = 0;
  }

  fill(pts: Pt[], a: number, b = a, level = 0) {
    this.id = (this.id + 1) & 255;
    super.fill(this.up(pts), a, b, level);
  }

  tint(pts: Pt[], map: Partial<Record<number, number>>, level: number) {
    this.tinting = true;
    super.tint(this.up(pts), map, level);
    this.tinting = false;
  }

  /** One art pixel, as a small round dab. */
  dot(x: number, y: number, c: number) {
    const k = this.k;
    // Not rounded to the art grid, so a dab that moves glides instead of hopping.
    const cx = (x + 0.5) * k;
    const cy = (y + 0.5) * k;
    const r = k * 0.62;
    const pts: Pt[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    this.id = (this.id + 1) & 255;
    super.fill(pts, c);
  }

  /** A one-art-pixel-wide line, as a stroke of the brush rather than a stair of pixels. */
  line(x0: number, y0: number, x1: number, y1: number, c: number) {
    const k = this.k;
    const w = k * 0.42;
    // Ends stay where they are asked to be: a moving line, or a curve built of short ones, stays smooth.
    let ax = (x0 + 0.5) * k;
    let ay = (y0 + 0.5) * k;
    let bx = (x1 + 0.5) * k;
    let by = (y1 + 0.5) * k;
    const d = Math.hypot(bx - ax, by - ay) || 1;
    const ux = (bx - ax) / d;
    const uy = (by - ay) / d;
    ax -= ux * w;
    ay -= uy * w;
    bx += ux * w;
    by += uy * w;
    const nx = -uy * w;
    const ny = ux * w;
    this.id = (this.id + 1) & 255;
    super.fill(
      [
        [ax + nx, ay + ny],
        [bx + nx, by + ny],
        [bx - nx, by - ny],
        [ax - nx, ay - ny],
      ],
      c,
    );
  }
}
