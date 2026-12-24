// The painted renderer: WebGL turns a painting drawn at k× resolution into brushwork and
// light. Three passes:
//   1. once: a relief map of brush strokes (height, plus a swirl that bends the paint);
//   2. whenever the picture changes: dither into paint, averaging each 4×4 cell inside one
//      fill only, so a plane's two colours blend while the edges between planes stay crisp;
//   3. every frame: the light (glow, rays, rim, path on the water, stars, ripples), the
//      dissolve between two paintings, the pool of light round a motif, a vignette and a
//      film-like roll-off of highlights.
// Scene.tsx falls back to the plain pixel painting when this cannot start.

import { ART_H, ART_W, type Look } from "./paintings";
import type { PaintRaster } from "./raster";

/** Everything that changes from frame to frame. */
export type Light = {
  /** Scene time, seconds. */
  t: number;
  level: number;
  bass: number;
  treb: number;
  /** A short lift of the light on an onset, for pictures without water to ripple. */
  lift: number;
  /** Onset ripples on the water: x, y in art pixels, age in seconds, strength 0–1. */
  ripples: { x: number; y: number; age: number; v: number }[];
  /** 0–1 through a dissolve into slot 1, or 0. */
  fade: number;
  /** The pool of light on a motif [x, y, r], and how far the rest has dimmed (0–1). */
  pool: [number, number, number] | null;
  dim: number;
  /** The part of the canvas on screen, in 0–1 canvas units: x, y, w, h. The vignette follows it. */
  view: [number, number, number, number];
};

const RELIEF_W = 1024;
const RELIEF_H = 640;
const NOISE = 256; // noise texture side; 4 texels a noise unit, so it repeats every 64 units
const MAX_RIPPLES = 8;

const VERT = `
attribute vec2 a;
varying vec2 v;
void main() {
  v = vec2(a.x * .5 + .5, .5 - a.y * .5);
  gl_Position = vec4(a, 0., 1.);
}`;

const HEAD = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;
`;

// The prototype's noise, so the strokes look the same.
const NOISE_GLSL = `
float h(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  float d = p.x * (p.x + 45.32) + p.y * (p.y + 45.32);
  return fract((p.x + d) * (p.y + d));
}
float n(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3. - 2. * f);
  float a = h(i), b = h(i + vec2(1., 0.)), c = h(i + vec2(0., 1.)), d = h(i + 1.);
  return a + (b - a) * f.x + (c - a) * f.y + (a - b - c + d) * f.x * f.y;
}
float fb(vec2 p) { return n(p) * .55 + n(p * 2.1) * .3 + n(p * 4.3) * .15; }
`;

const RELIEF = `${HEAD}${NOISE_GLSL}
void main() {
  // Into a framebuffer, rows run bottom-up: flip so row 0 is the top of the picture, as in the paint.
  vec2 p = vec2(v.x, 1. - v.y) * vec2(${ART_W}., ${ART_H}.);
  vec2 warp = (vec2(n(p * .05), n(p * .05 + vec2(40., 7.))) - .5) * 26.;
  float stroke = fb((p + warp) * vec2(.22, 1.5));
  gl_FragColor = vec4(stroke, fb(p * .55), fb(p * .55 + 9.), 1.);
}`;

const SMOOTH = `${HEAD}
uniform sampler2D src;
uniform vec2 texel;
void main() {
  vec2 uv = vec2(v.x, 1. - v.y); // framebuffer rows run bottom-up
  vec4 c = texture2D(src, uv);
  // Alpha holds the fill in its low 7 bits and the subject flag in its top bit. Blend by
  // fill alone, so a fill dithered between a subject colour and another still turns into
  // one paint, and call the blended pixel subject where most of its cell is.
  float id = mod(floor(c.a * 255. + .5), 128.);
  vec3 sum = vec3(0.);
  float k = 0.;
  float subj = 0.;
  for (int y = 0; y < 4; y++) {
    for (int x = 0; x < 4; x++) {
      vec4 s = texture2D(src, uv + (vec2(float(x), float(y)) - 2.) * texel);
      if (abs(mod(floor(s.a * 255. + .5), 128.) - id) < .5) {
        sum += s.rgb;
        k += 1.;
        subj += step(.5, s.a);
      }
    }
  }
  gl_FragColor = vec4(sum / max(k, 1.), subj * 2. >= max(k, 1.) ? 1. : 0.);
}`;

const LIGHT = `${HEAD}
uniform sampler2D paint0, paint1, relief, noise;
uniform float t, level, bass, treb, lift, fade, dim;
uniform vec4 pool, view;
uniform vec4 ripples[${MAX_RIPPLES}];
// Per slot: light (x, y, r, strength), colour, water (y, ripple x, ripple y, path), subject line and star line.
uniform vec4 L[2], W[2];
uniform vec3 C[2];
uniform vec2 S[2];
const vec2 ART = vec2(${ART_W}., ${ART_H}.);

float nz(vec2 p) { return texture2D(noise, p / 64.).r; }
float sm(float a, float b, float x) { return smoothstep(min(a, b), max(a, b), x) * (a < b ? 1. : -1.) + (a < b ? 0. : 1.); }
bool subj(vec4 s, float y, float above) { return s.a > .5 && y < above; }

vec3 shade(sampler2D tex, vec2 P, vec4 Lt, vec3 Lc, vec4 Wt, vec2 St) {
  vec4 rel = texture2D(relief, P / ART);
  float e = .24;
  float gx = (texture2D(relief, (P + vec2(e, 0.)) / ART).r - rel.r) / e;
  float gy = (texture2D(relief, (P + vec2(0., e)) / ART).r - rel.r) / e;
  vec2 toL = Lt.xy - P;
  float d = length(toL) + .001;
  vec2 dir = toL / d;
  float imp = 1. + dot(vec2(gx, gy), dir) * .24 + (rel.r - .5) * .34;
  // The paint swirls with the brush, except on the source's own disc.
  vec2 swirl = (rel.gb - .5) * 1.5 * (1. + bass * .35);
  if (Lt.z > 0.) swirl *= smoothstep(Lt.z + 1., Lt.z + 6., d);

  vec4 here = texture2D(tex, P / ART);
  bool sw = subj(here, P.y, St.x);
  bool wet = P.y > Wt.x;
  float wA = wet ? smoothstep(Wt.x - .5, Wt.x + 2., P.y) : 0.;
  vec2 Q = P + swirl;
  float ring = 0.;
  if (wet && !sw) {
    Q.x += wA * sin(P.y * 1.35 - t * 2.1) * (.25 + bass * 2.2) + wA * sin(P.y * 2.9 + t * 1.3 + P.x * .08) * (.1 + bass * .8);
    for (int i = 0; i < ${MAX_RIPPLES}; i++) {
      vec4 r = ripples[i];
      if (r.w <= 0.) continue;
      vec2 dd = vec2(P.x - r.x, (P.y - r.y) * 2.6);
      float l = length(dd) + .001;
      float z = (l - r.z * 17.) / 2.4;
      if (abs(z) > 3.) continue;
      // Fades in over its first tenth of a second, so a ring never flashes on.
      float w = exp(-z * z) * exp(-r.z * .75) * r.w * smoothstep(0., .1, r.z);
      ring += w;
      Q += dd / l * w * 1.6;
    }
  }
  vec4 s = texture2D(tex, Q / ART);
  // Never smear the subject into the background, or the background into it.
  if (subj(s, Q.y, St.x) != sw) s = here;

  float lv = level;
  float up = (.35 + lv * 1.5 + lift) * Lt.w;
  vec3 col = s.rgb * imp * (.8 + .4 * exp(-d / 60.) * (.7 + lv));
  float add = 0.;
  if (sw) {
    // Lit from the source's side, cooler away from it, with a rim where it meets the light.
    float l = smoothstep(90., 40., d);
    col *= vec3(.7 + .4 * l, .79 + .27 * l, .98 - .02 * l);
    if (texture2D(tex, (P + dir * 1.2) / ART).a < .5) add += (.14 + lv * .5) * Lt.w;
  } else if (Lt.z <= 0.) {
    add += exp(-d / 60.) * .22 * up;
  } else if (d > Lt.z - .7) {
    float a = atan(-toL.y, -toL.x) / 6.2832 + .5;
    float rays = pow(nz(vec2(a * 31., t * .25)), 3.) * .4 * lv;
    add += (exp(-(d - Lt.z) / 7.) * .34 + exp(-(d - Lt.z) / 32.) * .17) * up + rays * exp(-d / 40.) * Lt.w;
  } else {
    add += lv * .12;
  }
  if (wet && !sw && Wt.w > 0.) {
    // A path of light on the water under the source, glittering with the high band.
    float c = (P.x - Lt.x - sin(P.y * .8 + t) * 2.) / (5. + (P.y - Wt.x) * .3);
    float pa = exp(-c * c) * wA;
    float g = nz(vec2(P.x * .55 + sin(t * .7 + P.y) * 1.5, P.y * 2.4 - t * 1.7));
    float th = .8 - treb * .3;
    add += pa * (smoothstep(th, th + .03, g) * (.3 + treb * .9) + .12 * lv) * Lt.w;
  }
  float luma = dot(s.rgb, vec3(.3, .59, .11));
  if (P.y < St.y && luma < .24) {
    // Stars: one in about ten cells of the dark sky, each twinkling at its own phase.
    vec2 cell = floor(P / 3.2);
    float hc = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
    if (hc > .9) {
      vec2 at = (cell + .5 + (vec2(fract(hc * 37.1), fract(hc * 91.7)) - .5) * .6) * 3.2;
      float z = sm(.36, .05, length(P - at)) * (.45 + .55 * sin(t * 2. + hc * 97.)) * (.5 + treb * 1.4);
      col += vec3(.84, .9, 1.) * z;
    }
  } else if (Lt.z <= 0. && luma > .72) {
    // Glints on the brightest paint, with the high band.
    float g = nz(P * vec2(1.3, .9) + vec2(t * .6, -t * .4));
    col += smoothstep(.86, .9, g) * treb * .18 * Lt.w;
  }
  return col + add * Lc + ring * vec3(.31, .41, .5);
}

vec3 roll(vec3 x) {
  // Highlights roll off like film, so nothing clips flat.
  vec3 k = .784 + .216 * (1. - exp(-(x - .784) / .275));
  return mix(x, k, step(.784, x));
}

void main() {
  vec2 P = v * ART;
  vec3 col = shade(paint0, P, L[0], C[0], W[0], S[0]);
  if (fade > 0.) {
    vec3 next = shade(paint1, P, L[1], C[1], W[1], S[1]);
    float m = nz(P * 1.6) * .8 + nz(P * 6.) * .2;
    col = mix(col, next, smoothstep(m - .08, m + .08, fade * 1.2 - .1));
  }
  if (dim > 0.) {
    float out_ = pool.z < 0. ? 1. : clamp((length(P - pool.xy) - pool.z) / 7., 0., 1.);
    col *= 1. - .3 * dim * out_;
  }
  vec2 q = (v - view.xy) / view.zw - .5;
  col *= 1. - dot(q, q) * .9;
  gl_FragColor = vec4(roll(col), 1.);
}`;

type GL = WebGLRenderingContext;

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Light, water and subject for the shader, with generic defaults. */
function lookUniforms(look: Look | undefined) {
  const l = look?.light;
  const w = look?.water;
  return {
    L: [l?.at[0] ?? ART_W / 2, l?.at[1] ?? -24, l?.r ?? 0, l?.strength ?? 1],
    C: hexRgb(l?.color ?? "#ffedbe"),
    W: [w?.y ?? 1e4, w?.ripple?.[0] ?? 0, w?.ripple?.[1] ?? 0, w?.path ? 1 : 0],
    S: [look?.subject ? (look.subject.above ?? 1e4) : -1e4, look?.stars ?? -1e4],
  };
}

export class Painter {
  private gl: GL;
  private quad: WebGLBuffer;
  private relief: WebGLTexture;
  private noise: WebGLTexture;
  private smooth: WebGLProgram;
  private light: WebGLProgram;
  private raw: WebGLTexture[];
  private paint: WebGLTexture[];
  private fbo: WebGLFramebuffer[];
  private loc: Record<string, WebGLUniformLocation | null> = {};
  private looks = [lookUniforms(undefined), lookUniforms(undefined)];
  private size: [number, number] = [0, 0];
  private rgba: Uint8Array | null = null;

  /** A painter for `canvas`, or null where WebGL is missing or the shaders will not build. */
  static create(canvas: HTMLCanvasElement): Painter | null {
    try {
      const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, premultipliedAlpha: false, powerPreference: "default" });
      if (!gl || gl.isContextLost()) return null;
      return new Painter(gl);
    } catch {
      return null;
    }
  }

  private constructor(gl: GL) {
    this.gl = gl;
    this.quad = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const reliefProgram = this.program(RELIEF);
    this.smooth = this.program(SMOOTH);
    this.light = this.program(LIGHT);
    gl.useProgram(this.light);
    for (const name of ["paint0", "paint1", "relief", "noise", "t", "level", "bass", "treb", "lift", "fade", "dim", "pool", "view", "ripples", "L", "W", "C", "S"]) {
      this.loc[name] = gl.getUniformLocation(this.light, name);
    }

    // The relief map, drawn once.
    this.relief = this.texture(RELIEF_W, RELIEF_H, null, gl.LINEAR);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.relief, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("relief framebuffer");
    gl.viewport(0, 0, RELIEF_W, RELIEF_H);
    this.run(reliefProgram);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.deleteProgram(reliefProgram);

    // Smooth, repeating value noise for glints, rays and the dissolve.
    const data = new Uint8Array(NOISE * NOISE * 4);
    const g = 64; // lattice cells across
    const lattice = new Float32Array(g * g).map(() => Math.random());
    for (let y = 0; y < NOISE; y++) {
      for (let x = 0; x < NOISE; x++) {
        const fx = (x / NOISE) * g;
        const fy = (y / NOISE) * g;
        const ix = Math.floor(fx);
        const iy = Math.floor(fy);
        let u = fx - ix;
        let w = fy - iy;
        u = u * u * (3 - 2 * u);
        w = w * w * (3 - 2 * w);
        const at = (a: number, b: number) => lattice[((b + g) % g) * g + ((a + g) % g)];
        const val = at(ix, iy) * (1 - u) * (1 - w) + at(ix + 1, iy) * u * (1 - w) + at(ix, iy + 1) * (1 - u) * w + at(ix + 1, iy + 1) * u * w;
        data.fill(Math.round(val * 255), (y * NOISE + x) * 4, (y * NOISE + x) * 4 + 4);
      }
    }
    this.noise = this.texture(NOISE, NOISE, data, gl.LINEAR, gl.REPEAT);

    this.raw = [0, 1].map(() => this.texture(1, 1, null, gl.NEAREST));
    this.paint = [0, 1].map(() => this.texture(1, 1, null, gl.LINEAR));
    this.fbo = [0, 1].map(() => gl.createFramebuffer()!);
    if (gl.getError() !== gl.NO_ERROR) throw new Error("WebGL setup failed");
  }

  private program(frag: string) {
    const gl = this.gl;
    const p = gl.createProgram()!;
    for (const [type, src] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, frag],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, "a");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
    return p;
  }

  private texture(w: number, h: number, data: Uint8Array | null, filter: number, wrap: number = this.gl.CLAMP_TO_EDGE) {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return t;
  }

  private run(p: WebGLProgram) {
    const gl = this.gl;
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  get lost() {
    return this.gl.isContextLost();
  }

  /** Size the drawing buffer, in device pixels. */
  resize(w: number, h: number) {
    const c = this.gl.canvas as HTMLCanvasElement;
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    if (c.width !== w) c.width = w;
    if (c.height !== h) c.height = h;
  }

  /**
   * Put a freshly drawn painting into `slot` (0 shows, 1 dissolves in). `colors` is its
   * palette; `subject` marks which palette indices belong to its subject.
   */
  upload(slot: 0 | 1, r: PaintRaster, colors: Uint8Array, subject: Uint8Array, look: Look | undefined) {
    const gl = this.gl;
    const { w, h, buf, ids } = r;
    const n = w * h;
    if (!this.rgba || this.rgba.length !== n * 4) this.rgba = new Uint8Array(n * 4);
    const out = this.rgba;
    for (let i = 0, o = 0; i < n; i++, o += 4) {
      const c = buf[i];
      out[o] = colors[c * 3];
      out[o + 1] = colors[c * 3 + 1];
      out[o + 2] = colors[c * 3 + 2];
      // Alpha: which fill the pixel came from, with the top bit set on the subject.
      out[o + 3] = (ids[i] & 127) | subject[c];
    }
    if (this.size[0] !== w || this.size[1] !== h) {
      this.size = [w, h];
      for (const s of [0, 1]) {
        gl.bindTexture(gl.TEXTURE_2D, this.raw[s]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindTexture(gl.TEXTURE_2D, this.paint[s]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo[s]);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.paint[s], 0);
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, this.raw[slot]);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo[slot]);
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.smooth);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.raw[slot]);
    gl.uniform1i(gl.getUniformLocation(this.smooth, "src"), 0);
    gl.uniform2f(gl.getUniformLocation(this.smooth, "texel"), 1 / w, 1 / h);
    this.run(this.smooth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.looks[slot] = lookUniforms(look);
  }

  /** Slot 1 has finished dissolving in: it becomes slot 0. */
  swap() {
    [this.paint[0], this.paint[1]] = [this.paint[1], this.paint[0]];
    [this.raw[0], this.raw[1]] = [this.raw[1], this.raw[0]];
    [this.fbo[0], this.fbo[1]] = [this.fbo[1], this.fbo[0]];
    [this.looks[0], this.looks[1]] = [this.looks[1], this.looks[0]];
  }

  draw(f: Light) {
    const gl = this.gl;
    const c = gl.canvas as HTMLCanvasElement;
    const u = this.loc;
    gl.viewport(0, 0, c.width, c.height);
    gl.useProgram(this.light);
    const tex = [this.paint[0], this.paint[1], this.relief, this.noise];
    tex.forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
    });
    gl.uniform1i(u.paint0, 0);
    gl.uniform1i(u.paint1, 1);
    gl.uniform1i(u.relief, 2);
    gl.uniform1i(u.noise, 3);
    gl.uniform1f(u.t, f.t);
    gl.uniform1f(u.level, f.level);
    gl.uniform1f(u.bass, f.bass);
    gl.uniform1f(u.treb, f.treb);
    gl.uniform1f(u.lift, f.lift);
    gl.uniform1f(u.fade, f.fade);
    gl.uniform1f(u.dim, f.dim);
    gl.uniform4f(u.pool, ...(f.pool ?? ([0, 0, -1] as const)), 0);
    gl.uniform4f(u.view, ...f.view);
    const rip = new Float32Array(MAX_RIPPLES * 4);
    f.ripples.slice(-MAX_RIPPLES).forEach((r, i) => rip.set([r.x, r.y, r.age, r.v], i * 4));
    gl.uniform4fv(u.ripples, rip);
    const [a, b] = this.looks;
    gl.uniform4fv(u.L, [...a.L, ...b.L]);
    gl.uniform4fv(u.W, [...a.W, ...b.W]);
    gl.uniform3fv(u.C, [...a.C, ...b.C]);
    gl.uniform2fv(u.S, [...a.S, ...b.S]);
    this.run(this.light);
  }

  dispose() {
    const gl = this.gl;
    if (gl.isContextLost()) return;
    [...this.raw, ...this.paint, this.relief, this.noise].forEach((t) => gl.deleteTexture(t));
    this.fbo.forEach((f) => gl.deleteFramebuffer(f));
    gl.deleteProgram(this.smooth);
    gl.deleteProgram(this.light);
    gl.deleteBuffer(this.quad);
  }
}
