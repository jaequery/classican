// One original pixel painting per piece, each showing what the piece is about:
// the Greek dancers behind Satie's title, the moonlit park of Verlaine's poem,
// Bach's two-keyboard harpsichord, the columns of Knossos, Chopin's piano at night,
// Casals' cello, a sleeping child, the circle of keys, a desert sunrise, a Viennese
// salon, stained glass, Lake Lucerne by moonlight, a swan, a gondola, a Warsaw desk.
// Then thirty more, from Dvořák's prairie moon and Smetana's river to the Mountain
// King's hall, the Great Gate of Kiev, Saint-Saëns' graveyard dance, Handel's forge,
// Vivaldi's spring, the Magic Flute's temples and Carmen's bullring.
// And thirty more again, from the cannon of the 1812 Overture and Fingal's Cave to
// Verdi's anvils, the bumblebee, Liszt's csárdás, William Tell's apple and Šárka's ambush.
// Each one is composed from code in a loose Cubist manner, drawn at 160×100
// and scaled up by the page.

import { clipConvex, clipHalf, ellipse, place, rect, Raster, seeded, type Pt } from "./raster";

export const ART_W = 160;
export const ART_H = 100;

export type Frame = {
  /** Scene time in seconds; it runs slower while the music is paused. */
  t: number;
  /** Reduced motion: hold everything still. */
  still: boolean;
};

/** A circle in art pixels, [x, y, radius]: where a fact's light falls. */
export type Spot = [number, number, number];

export type PaintingId =
  | "gymnopedie"
  | "clair-de-lune"
  | "goldberg"
  | "gnossienne"
  | "nocturne"
  | "cello-prelude"
  | "traumerei"
  | "well-tempered"
  | "morning-mood"
  | "mozart-salon"
  | "air"
  | "moonlight"
  | "swan"
  | "gondola"
  | "warsaw"
  | "new-world"
  | "moldau"
  | "moldau-hunt"
  | "moldau-wedding"
  | "moldau-nymphs"
  | "moldau-rapids"
  | "moldau-vysehrad"
  | "mountain-king"
  | "anitra"
  | "vienna-woods"
  | "tchaikovsky-concerto"
  | "rachmaninoff-adagio"
  | "great-gate"
  | "steppes"
  | "danse-macabre"
  | "jesu-joy"
  | "badinerie"
  | "blacksmith"
  | "mandolin"
  | "spring"
  | "albinoni"
  | "nachtmusik"
  | "magic-flute"
  | "pathetique"
  | "fifth"
  | "pastoral"
  | "waltz"
  | "ballade"
  | "wedding-march"
  | "italian"
  | "schubert-sonata"
  | "intermezzo"
  | "foreign-lands"
  | "roman-carnival"
  | "carmen"
  | "grieg-concerto"
  | "overture-1812"
  | "romeo-juliet"
  | "blue-danube"
  | "hebrides"
  | "orpheus"
  | "anvil-chorus"
  | "libiamo"
  | "bridal-chorus"
  | "bumblebee"
  | "surprise"
  | "figaro"
  | "valse-brillante"
  | "ocean-etude"
  | "winter"
  | "hungarian-dance"
  | "academic-festival"
  | "italian-concerto"
  | "partita-preludio"
  | "schumann-concerto"
  | "rondo-capriccioso"
  | "freischutz"
  | "asturias"
  | "carnival-overture"
  | "egmont"
  | "bald-mountain"
  | "william-tell"
  | "hungarian-rhapsody"
  | "te-deum"
  | "sarka"
  | "fur-elise"
  | "toccata"
  | "pachelbel-canon"
  | "hallelujah"
  | "water-music"
  | "ode-to-joy"
  | "sugar-plum"
  | "swan-lake"
  | "slavonic-dance"
  | "nimrod"
  | "scheherazade"
  | "ave-maria"
  | "hungarian-dance-5"
  | "lullaby"
  | "pavane"
  | "jupiter"
  | "fantaisie-impromptu"
  | "raindrop"
  | "liebestraum"
  | "moscow-bells"
  | "arabesque"
  | "concertino"
  | "thais"
  | "telemann-garden"
  | "alhambra";

/**
 * How the painted renderer lights a picture and makes it follow the music. Every field is
 * optional: a painting without a `look` gets a soft light from above that swells with the
 * music, and nothing in it moves but the brushwork.
 */
export type Look = {
  light?: {
    /** Where the light comes from, in art pixels; it may sit off the canvas. */
    at: Pt;
    /** Radius of the source's own disc (a moon, a lamp), if it is in the picture. Its halo and rays start at the edge. */
    r?: number;
    /** Light colour, "#rrggbb"; warm white by default. */
    color?: string;
    /** 0–1.5: how strongly the light falls on the picture. 1 by default. */
    strength?: number;
  };
  /** Water below a horizon: the low band moves it, onsets ripple it, and a path of light crosses it under the source. */
  water?: {
    /** The horizon, in art pixels from the top. */
    y: number;
    /** Where onset ripples spread from. Without one, onsets only lift the light. */
    ripple?: Pt;
    /** A glittering path under the light, caught by the high band. */
    path?: boolean;
  };
  /** The thing the picture is about: it stays still on the water and catches a rim of light on the side facing the source. */
  subject?: {
    /** Palette indices that belong to the subject. */
    colors: number[];
    /** Only above this line (art pixels), e.g. so a reflection drawn in the same colours stays water. */
    above?: number;
  };
  /** Stars twinkle with the high band in the dark parts of the picture above this line (art pixels). */
  stars?: number;
  /** Why the picture has no `light` of its own, when it has none: it keeps the soft light from above. */
  none?: string;
};

export type Painting = {
  id: PaintingId;
  /** Read out as the background's accessible name. */
  alt: string;
  colors: string[];
  /** Things in the picture a fact can point at, by name. */
  motifs: Record<string, Spot>;
  render: (r: Raster, f: Frame) => void;
  /** Light, water and subject for the painted renderer. */
  look?: Look;
};

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

function palette<K extends string>(named: Record<K, string>) {
  const keys = Object.keys(named) as K[];
  const c = {} as Record<K, number>;
  keys.forEach((k, i) => (c[k] = i));
  return { colors: keys.map((k) => named[k]), c };
}

function hash(x: number, y: number) {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** Nudge a vertex slowly around its rest position. Shared vertices move together. */
function drift(p: Pt, f: Frame, amp = 0.9): Pt {
  if (f.still) return p;
  const kx = Math.round(p[0] * 4);
  const ky = Math.round(p[1] * 4);
  const a = hash(kx, ky) * 6.283;
  const b = hash(ky, kx) * 6.283;
  return [p[0] + Math.sin(f.t * 0.31 + a) * amp, p[1] + Math.cos(f.t * 0.23 + b) * amp];
}

function wave(f: Frame, speed: number, phase = 0) {
  return f.still ? 0 : Math.sin(f.t * speed + phase);
}

type Plane = { pts: Pt[]; a: number; b: number; level: number; phase: number };

/** Split a box (the whole canvas by default) into angular planes by repeated straight cuts. */
function fracture(seed: number, pairs: [number, number][], depth: number, box = [-8, -8, ART_W + 8, ART_H + 8]): Plane[] {
  const rnd = seeded(seed);
  const planes: Plane[] = [];
  const split = (poly: Pt[], d: number) => {
    if (d === 0 || poly.length < 3) {
      const [a, b] = pairs[Math.floor(rnd() * pairs.length)];
      planes.push({ pts: poly, a, b, level: [0, 3, 6, 8][Math.floor(rnd() * 4)], phase: rnd() * 6.283 });
      return;
    }
    let cx = 0;
    let cy = 0;
    for (const p of poly) {
      cx += p[0];
      cy += p[1];
    }
    const o: Pt = [cx / poly.length + (rnd() - 0.5) * 16, cy / poly.length + (rnd() - 0.5) * 12];
    // Favour steep diagonals: Cubist planes rarely lie flat.
    const ang = (rnd() < 0.5 ? 0.35 : 1.2) + rnd() * 1.1 + (rnd() < 0.5 ? Math.PI / 2 : 0);
    const n: Pt = [Math.cos(ang), Math.sin(ang)];
    split(clipHalf(poly, o, n), d - 1);
    split(clipHalf(poly, o, [-n[0], -n[1]]), d - 1);
  };
  split(rect(box[0], box[1], box[2] - box[0], box[3] - box[1]), depth);
  return shareCorners(planes);
}

/**
 * Where a plane's corner lies partway along a neighbour's edge, add that corner to the
 * neighbour too. `drift` moves each corner on its own, so without this the corner moves
 * and the straight edge beside it does not, opening a thin crack between the two planes
 * that the pixel painting hid and the painted renderer shows.
 */
function shareCorners(planes: Plane[]): Plane[] {
  const corners = planes.flatMap((p) => p.pts);
  return planes.map((plane) => {
    const pts: Pt[] = [];
    plane.pts.forEach((a, i) => {
      const b = plane.pts[(i + 1) % plane.pts.length];
      pts.push(a);
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len2 = dx * dx + dy * dy;
      if (len2 < 1e-9) return;
      const along: [number, Pt][] = [];
      for (const v of corners) {
        const t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / len2;
        if (t <= 1e-6 || t >= 1 - 1e-6) continue;
        const off = Math.abs((v[0] - a[0]) * dy - (v[1] - a[1]) * dx) / Math.sqrt(len2);
        if (off < 1e-4 && !along.some(([s]) => Math.abs(s - t) < 1e-6)) along.push([t, v]);
      }
      along.sort((p, q) => p[0] - q[0]);
      for (const [, v] of along) pts.push(v);
    });
    return { ...plane, pts };
  });
}

function paintPlanes(r: Raster, planes: Plane[], f: Frame, line?: number) {
  for (const p of planes) {
    const pts = p.pts.map((q) => drift(q, f));
    // Light moves across the canvas: the dither in each plane thickens and thins.
    const level = Math.max(0, Math.min(10, p.level + Math.round(wave(f, 0.09, p.phase) * 2)));
    r.fill(pts, p.a, p.b, level);
    if (line !== undefined) r.stroke(pts, line);
  }
}

/** Clip a convex polygon to an axis-aligned box. */
function clipBox(poly: Pt[], x0: number, y0: number, x1: number, y1: number) {
  poly = clipHalf(poly, [x0, 0], [1, 0]);
  poly = clipHalf(poly, [x1, 0], [-1, 0]);
  poly = clipHalf(poly, [0, y0], [0, 1]);
  return clipHalf(poly, [0, y1], [0, -1]);
}

/** A two-pixel-wide line. */
function thick(r: Raster, x0: number, y0: number, x1: number, y1: number, c: number) {
  r.line(x0, y0, x1, y1, c);
  r.line(x0 + 1, y0, x1 + 1, y1, c);
}

// ---------------------------------------------------------------------------
// 1. Gymnopédie No. 1: black-figure dancers round a vase frieze, Satie beside it
// ---------------------------------------------------------------------------

const gym = palette({
  d0: "#1a120e",
  d1: "#33211a",
  terra: "#c66a3b",
  terraL: "#dc8a56",
  ochre: "#a4532c",
  blk: "#17110e",
  cream: "#e8d4ad",
  skin: "#d6ae88",
  shade: "#97684a",
});
const gymBack = fracture(11, [[gym.c.d0, gym.c.d1], [gym.c.d1, gym.c.d0], [gym.c.d1, gym.c.ochre]], 4);
const gymBand = fracture(7, [[gym.c.terra, gym.c.terraL], [gym.c.terraL, gym.c.terra], [gym.c.terra, gym.c.ochre]], 4, [0, 30, 117, 72]);
const gymSide = fracture(23, [[gym.c.d0, gym.c.d1], [gym.c.d1, gym.c.d0]], 3, [118, -8, 168, 108]);

function dancer(r: Raster, f: Frame, x: number, y: number, phase: number) {
  const { c } = gym;
  const sw = wave(f, 0.5, phase) * 1.5;
  r.fill(ellipse(x, y + 4, 3, 3.3, 0, Math.PI * 2, 14), c.blk);
  r.fill([[x + 2, y + 3], [x + 5, y + 5], [x + 2, y + 6]], c.blk);
  r.dot(x + 1, y + 3, c.cream);
  r.fill([[x - 3, y + 8], [x + 3, y + 8], [x + 2, y + 17], [x - 2, y + 17]], c.blk);
  r.fill([[x - 2, y + 15], [x + 3, y + 15], [x + 7, y + 23], [x - 5, y + 23]], c.blk);
  thick(r, x + 1, y + 9, x + 8, y + 3 + sw, c.blk);
  thick(r, x - 2, y + 9, x - 8, y + 13 - sw, c.blk);
  thick(r, x - 2, y + 22, x - 6 - sw, y + 32, c.blk);
  thick(r, x + 1, y + 22, x + 6 + sw, y + 32, c.blk);
}

function renderGymnopedie(r: Raster, f: Frame) {
  const { c } = gym;
  paintPlanes(r, gymBack, f);
  paintPlanes(r, gymBand, f);

  // Greek-key border above, a dotted rule below.
  r.fill(rect(0, 17, 118, 11), c.cream);
  for (let x = 1; x < 116; x += 10) {
    r.stroke([[x, 26], [x, 19], [x + 7, 19], [x + 7, 24], [x + 3, 24], [x + 3, 22]], c.blk, false);
  }
  r.fill(rect(0, 28, 118, 2), c.blk);
  r.fill(rect(0, 72, 118, 3), c.blk);
  for (let x = 2; x < 116; x += 5) r.dot(x, 76, c.cream);

  // The dancers process slowly round the vase.
  const shift = f.still ? 0 : (f.t * 0.6) % 36;
  for (let i = -1; i < 4; i++) {
    const x = 8 + i * 36 + shift;
    if (x > -8 && x < 112) dancer(r, f, x, 36, i * 1.7);
  }

  // Side panel: Satie in his bowler hat and pince-nez.
  paintPlanes(r, gymSide, f);
  r.fill(rect(117, 0, 1, ART_H), c.blk);
  r.fill([[124, 82], [128, 64], [152, 64], [158, 82]], c.blk);
  r.fill([[136, 64], [144, 64], [140, 72]], c.cream);
  r.fill(ellipse(140, 53, 9, 11, 0, Math.PI * 2, 22), c.skin);
  r.fill(ellipse(140, 53, 9, 11, -Math.PI / 2, Math.PI / 2, 11), c.shade, c.skin, 4);
  r.fill([[133, 59], [147, 59], [143, 67], [137, 67]], c.blk);
  r.fill(ellipse(140, 43, 8, 7, Math.PI, Math.PI * 2, 12), c.blk);
  r.fill(rect(129, 42, 22, 2), c.blk);
  r.stroke(ellipse(136, 51, 2, 2, 0, Math.PI * 2, 8), c.blk);
  r.stroke(ellipse(144, 51, 2, 2, 0, Math.PI * 2, 8), c.blk);
  r.dot(140, 51, c.blk);
}

// ---------------------------------------------------------------------------
// 2. Clair de lune: a moonlit park, a fountain and masked figures (Verlaine's poem)
// ---------------------------------------------------------------------------

const lune = palette({
  n0: "#0c1430",
  n1: "#19244f",
  n2: "#2b3c72",
  moon: "#efe6b8",
  moonShade: "#c4bb8a",
  tree: "#10221b",
  tree2: "#1d3829",
  stone: "#8f95aa",
  stoneDark: "#545b78",
  water: "#a3c6e2",
  mask: "#f4f1ea",
  robe: "#7a3352",
  robe2: "#3d6283",
  skin: "#d6c4ae",
  ink: "#0a0d18",
});
const luneSky = fracture(31, [[lune.c.n0, lune.c.n1], [lune.c.n1, lune.c.n2], [lune.c.n1, lune.c.n0]], 4);
const moonbeam = {
  [lune.c.n0]: lune.c.n1,
  [lune.c.n1]: lune.c.n2,
  [lune.c.tree]: lune.c.tree2,
  [lune.c.tree2]: lune.c.stoneDark,
};

function masker(r: Raster, x: number, robe: number, alt: number, dir: 1 | -1) {
  const { c } = lune;
  r.fill([[x - 2, 51], [x + 2, 51], [x + 7, 78], [x - 7, 78]], robe, alt, 8);
  r.fill(ellipse(x, 47, 3, 3.5, 0, Math.PI * 2, 12), c.skin);
  r.fill([[x - 3, 43], [x + 3, 43], [x + dir, 35]], c.mask);
  r.fill(rect(x - 3, 46, 7, 2), c.mask);
  r.dot(x - 1, 46, c.ink);
  r.dot(x + 2, 46, c.ink);
  r.line(x + dir * 2, 54, x + dir * 8, 60, robe);
}

function renderClairDeLune(r: Raster, f: Frame) {
  const { c } = lune;
  paintPlanes(r, luneSky, f);
  r.tint([[116, 30], [132, 30], [112, 100], [30, 100]], moonbeam, 4);

  // Lawn and trees.
  r.fill(
    ([[0, 68], [60, 64], [160, 70], [160, 100], [0, 100]] as Pt[]).map((p) => drift(p, f, 0.5)),
    c.tree2,
    c.tree,
    6,
  );
  r.fill([[0, 8], [22, 30], [15, 40], [28, 64], [0, 70]], c.tree, c.tree2, 3);
  r.fill([[6, 30], [32, 68], [0, 68]], c.tree2, c.tree, 6);
  r.fill([[160, 28], [141, 44], [150, 52], [136, 70], [160, 72]], c.tree, c.tree2, 3);

  r.fill(ellipse(124, 21, 10, 10, 0, Math.PI * 2, 26), c.moon);
  r.fill(ellipse(124, 21, 10, 10, -Math.PI / 2, Math.PI / 2, 13), c.moonShade, c.moon, 5);

  // The fountain, its jets arcing over and falling.
  r.fill([[54, 71], [80, 71], [76, 77], [58, 77]], c.stone, c.stoneDark, 6);
  r.fill(rect(55, 70, 24, 1), c.water);
  r.fill([[64, 54], [68, 54], [69, 71], [63, 71]], c.stone);
  r.fill([[56, 50], [76, 50], [72, 54], [60, 54]], c.stone, c.stoneDark, 3);
  r.line(66, 40, 66, 50, c.water);
  for (let k = 0; k < 6; k++) {
    const p = f.still ? k / 6 : (f.t * 0.45 + k / 6) % 1;
    const y = 41 - 4 * p + 13 * p * p;
    r.dot(66 - p * 10, y, c.water);
    r.dot(66 + p * 10, y, c.water);
  }

  masker(r, 43, c.robe, c.robe2, 1);
  masker(r, 90, c.robe2, c.robe, -1);
}

// ---------------------------------------------------------------------------
// 3. Goldberg Variations: a two-keyboard harpsichord by candlelight
// ---------------------------------------------------------------------------

const gold = palette({
  k0: "#0d0907",
  k1: "#1e150f",
  k2: "#33241a",
  glow: "#5a3a22",
  wood: "#7a4a24",
  woodLight: "#a8703a",
  lid: "#55311a",
  ivory: "#ece2c6",
  ebony: "#140f0d",
  flame: "#ffd56a",
  flameOuter: "#ef8a2c",
  wax: "#e6d9bb",
  brass: "#c49a45",
});
const goldBack = fracture(41, [[gold.c.k0, gold.c.k1], [gold.c.k1, gold.c.k2], [gold.c.k1, gold.c.k0]], 4);
const candlelight = {
  [gold.c.k0]: gold.c.k1,
  [gold.c.k1]: gold.c.k2,
  [gold.c.k2]: gold.c.glow,
  [gold.c.lid]: gold.c.wood,
  [gold.c.wood]: gold.c.woodLight,
};

/** One keyboard: ivory naturals with the black keys grouped in twos and threes. */
function manual(r: Raster, x: number, y: number, w: number) {
  const { c } = gold;
  r.fill(rect(x, y, w, 3), c.ivory);
  for (let i = 0; i < w; i += 2) if ([1, 1, 0, 1, 1, 1, 0][(i >> 1) % 7]) r.dot(x + i + 1, y, c.ebony);
  r.fill(rect(x, y + 3, w, 1), c.ebony);
}

function renderGoldberg(r: Raster, f: Frame) {
  const { c } = gold;
  paintPlanes(r, goldBack, f);
  const flicker = wave(f, 2.3) * 0.6 + wave(f, 3.7, 1) * 0.4;

  // Case and raised lid.
  r.fill(
    ([[18, 44], [96, 40], [130, 30], [134, 34], [104, 50], [18, 50]] as Pt[]).map((p) => drift(p, f, 0.4)),
    c.lid,
    c.wood,
    4,
  );
  r.fill([[22, 44], [96, 40], [124, 8]], c.woodLight, c.wood, 6);
  r.stroke([[22, 44], [96, 40], [124, 8]], c.lid);
  r.fill(rect(18, 50, 86, 13), c.wood, c.lid, 3);
  manual(r, 26, 52, 70);
  manual(r, 24, 57, 74);
  r.fill(rect(18, 63, 86, 2), c.lid);
  for (const x of [24, 60, 98]) r.line(x, 65, x - 2, 84, c.lid);
  r.line(126, 34, 128, 70, c.lid);

  // The candle on its stand, and its light.
  r.fill(rect(134, 60, 14, 2), c.brass);
  r.line(141, 62, 141, 84, c.brass);
  r.fill(rect(139, 46, 5, 14), c.wax);
  r.tint(ellipse(141, 42, 34 + flicker, 30 + flicker, 0, Math.PI * 2, 10), candlelight, 3);
  r.tint(ellipse(141, 42, 18, 16, 0, Math.PI * 2, 9), candlelight, 6);
  r.fill([[141 + flicker * 0.6, 35], [143, 42], [141, 45], [139, 42]], c.flameOuter);
  r.fill([[141 + flicker * 0.4, 38], [142, 42], [141, 44], [140, 42]], c.flame);
}

// ---------------------------------------------------------------------------
// 4. Gnossienne No. 1: the red columns of Knossos and a stave with no bar lines
// ---------------------------------------------------------------------------

const gno = palette({
  wall: "#c79a54",
  wallDark: "#a5793b",
  stone: "#7d6a50",
  cream: "#efe2c4",
  red: "#b9322a",
  redDark: "#84211b",
  ink: "#161110",
  sky: "#3c5b75",
  skyLight: "#5f8098",
});
const gnoBack = fracture(
  53,
  [
    [gno.c.wall, gno.c.wallDark],
    [gno.c.wallDark, gno.c.stone],
    [gno.c.wall, gno.c.cream],
    [gno.c.sky, gno.c.skyLight],
  ],
  4,
);
const NOTE_PITCH = [3, 1, 2, 4, 2, 0, 3, 5, 1, 2, 4, 3];

/** A Minoan column: wider at the top than the bottom, under a black cushion capital. */
function column(r: Raster, x: number) {
  const { c } = gno;
  r.fill([[x - 6, 26], [x + 6, 26], [x + 3, 80], [x - 3, 80]], c.red);
  r.fill([[x, 26], [x + 6, 26], [x + 3, 80], [x, 80]], c.redDark, c.red, 6);
  r.fill(ellipse(x, 23, 8, 4, 0, Math.PI * 2, 16), c.ink);
  r.fill(rect(x - 8, 16, 17, 4), c.ink);
  r.fill(rect(x - 5, 80, 11, 3), c.stone);
}

function renderGnossienne(r: Raster, f: Frame) {
  const { c } = gno;
  paintPlanes(r, gnoBack, f, c.wallDark);
  r.fill(rect(0, 8, 98, 8), c.red);
  r.fill(rect(0, 10, 98, 3), c.ink, c.cream, 4);
  for (const x of [20, 48, 76]) column(r, x);
  r.fill(rect(0, 83, 98, 3), c.stone);

  // A scrap of score: five lines, a clef, notes drifting by with no bar lines.
  const sheet = ([[102, 40], [156, 37], [156, 63], [102, 66]] as Pt[]).map((p) => drift(p, f, 0.5));
  r.fill(sheet, c.cream);
  r.stroke(sheet, c.stone);
  for (let i = 0; i < 5; i++) r.line(105, 44 + i * 3, 153, 44 + i * 3, c.ink);
  r.line(107, 41, 107, 58, c.ink);
  r.line(108, 40, 109, 57, c.ink);
  const offset = f.still ? 0 : (f.t * 0.5) % 42;
  for (let n = 0; n < NOTE_PITCH.length; n++) {
    const x = Math.round(112 + ((n * 7 + 42 - offset) % 42));
    const y = 55 - NOTE_PITCH[n] * 1.5;
    r.fill(rect(x, Math.round(y), 2, 2), c.ink);
    r.line(x + 2, y, x + 2, y - 5, c.ink);
  }
}

// ---------------------------------------------------------------------------
// 5. Nocturne Op. 9 No. 2: a piano by a tall window, the moon over Paris rooftops
// ---------------------------------------------------------------------------

const noct = palette({
  d0: "#0b0a12",
  d1: "#17142a",
  d2: "#251f40",
  pane: "#24396b",
  paneLight: "#3a5590",
  moon: "#f2e9c4",
  roof: "#3c4660",
  roofDark: "#1e2338",
  piano: "#07060b",
  pianoLight: "#3a3556",
  ivory: "#e8e0cc",
  frame: "#3a3350",
  lamp: "#e9b25a",
});
const noctBack = fracture(61, [[noct.c.d0, noct.c.d1], [noct.c.d1, noct.c.d2], [noct.c.d1, noct.c.d0]], 4);
const noctSky = fracture(67, [[noct.c.pane, noct.c.paneLight], [noct.c.paneLight, noct.c.pane]], 3, [98, 6, 138, 78]);
const moonlit = { [noct.c.d0]: noct.c.d1, [noct.c.d1]: noct.c.d2, [noct.c.d2]: noct.c.frame };
const roofs: Pt[][] = [
  [[98, 60], [104, 52], [116, 52], [120, 58], [120, 80], [98, 80]],
  [[118, 64], [124, 57], [134, 57], [139, 64], [139, 80], [118, 80]],
];
const lamps: Pt[] = [[104, 64], [112, 70], [126, 68], [132, 72]];

function renderNocturne(r: Raster, f: Frame) {
  const { c } = noct;
  paintPlanes(r, noctBack, f);
  r.tint([[98, 78], [138, 78], [120, 100], [50, 100]], moonlit, 5);

  // The window: night sky, moon, rooftops with lit windows coming and going.
  r.fill(rect(95, 3, 46, 78), c.frame);
  paintPlanes(r, noctSky, f);
  r.fill(ellipse(127, 17, 5, 5, 0, Math.PI * 2, 14), c.moon);
  for (const p of roofs) r.fill(clipBox(p, 98, 6, 138, 78), c.roof, c.roofDark, 6);
  r.fill(rect(108, 47, 3, 6), c.roofDark);
  r.fill(rect(128, 52, 3, 6), c.roofDark);
  lamps.forEach(([x, y], i) => {
    if (f.still || wave(f, 0.07, i * 2) > -0.6) r.fill(rect(x, y, 2, 2), c.lamp);
  });
  r.fill(rect(117, 6, 2, 72), c.frame);
  r.fill(rect(98, 40, 40, 2), c.frame);

  // The grand piano, lid raised.
  r.fill(([[16, 50], [78, 50], [30, 26]] as Pt[]).map((p) => drift(p, f, 0.4)), c.pianoLight, c.piano, 8);
  r.line(30, 26, 78, 50, c.frame);
  r.fill([[10, 50], [72, 50], [86, 56], [86, 66], [10, 66]], c.piano, c.pianoLight, 2);
  r.line(10, 50, 72, 50, c.frame);
  r.fill(rect(6, 53, 10, 2), c.ivory);
  for (const x of [14, 50, 80]) r.fill(rect(x, 66, 2, 18), c.piano);
  r.line(44, 66, 44, 78, c.piano);
  r.fill(rect(40, 78, 9, 1), c.pianoLight);
}

// ---------------------------------------------------------------------------
// 6. Cello Suite No. 1 Prelude: a cello and bow, and the old score Casals found
// ---------------------------------------------------------------------------

const cel = palette({
  b0: "#140d09",
  b1: "#2a1a10",
  b2: "#3d2614",
  amber: "#b8732f",
  amberL: "#d99a4e",
  dark: "#5a3216",
  ebony: "#120c08",
  string: "#e8d9a8",
  paper: "#d8c7a0",
  paperS: "#a8946c",
  ink: "#1a120c",
});
const celBack = fracture(71, [[cel.c.b0, cel.c.b1], [cel.c.b1, cel.c.b2], [cel.c.b1, cel.c.b0]], 4);
const lamplight = { [cel.c.b0]: cel.c.b1, [cel.c.b1]: cel.c.b2, [cel.c.b2]: cel.c.dark };

function renderCello(r: Raster, f: Frame) {
  const { c } = cel;
  paintPlanes(r, celBack, f);
  r.tint(ellipse(100, 56, 44, 40, 0, Math.PI * 2, 24), lamplight, 6);

  // The score, an old printed copy, lying at a slant.
  const sheet: Pt[] = [[12, 30], [52, 24], [58, 72], [18, 78]];
  r.fill(sheet.map((p) => drift(p, f, 0.4)), c.paper, c.paperS, 3);
  for (const top of [33, 47, 61]) {
    for (let k = 0; k < 5; k++) r.line(17, top + k * 2, 52, top - 5 + k * 2, c.paperS);
    for (let x = 20; x < 50; x += 5) r.dot(x, top + 4 - (x - 17) / 7 - (((x * 7) % 5) - 2), c.ink);
  }

  // The cello: a lower and an upper bout, split into a lit plane and a shadowed one.
  r.fill(rect(98, 4, 4, 34), c.ebony);
  r.fill(ellipse(100, 5, 3, 3, 0, Math.PI * 2, 10), c.dark);
  r.fill(ellipse(100, 70, 18, 17, 0, Math.PI * 2, 26), c.amber, c.amberL, 4);
  r.fill(ellipse(100, 44, 14, 12, 0, Math.PI * 2, 22), c.amber, c.amberL, 4);
  r.fill(rect(90, 50, 20, 10), c.amber, c.amberL, 4);
  r.fill(ellipse(100, 70, 18, 17, -Math.PI / 2, Math.PI / 2, 13), c.dark, c.amber, 5);
  r.fill(ellipse(100, 44, 14, 12, -Math.PI / 2, Math.PI / 2, 11), c.dark, c.amber, 5);
  r.fill(rect(100, 50, 10, 10), c.dark, c.amber, 5);
  r.fill([[97, 38], [103, 38], [104, 64], [96, 64]], c.ebony);
  r.stroke([[91, 62], [92, 66], [91, 72]], c.ebony, false);
  r.stroke([[109, 62], [108, 66], [109, 72]], c.ebony, false);
  r.fill([[95, 76], [105, 76], [103, 84], [97, 84]], c.ebony);
  r.line(94, 66, 106, 66, c.paper);
  for (let k = 0; k < 4; k++) r.line(98.5 + k, 8, 98 + k * 1.3, 78, c.string);
  r.line(100, 87, 100, 97, c.ebony);

  // The bow draws slowly back and forth across the strings.
  const b = wave(f, 0.35) * 12;
  thick(r, 68 + b, 63, 138 + b, 56, c.ebony);
  r.line(70 + b, 61, 136 + b, 54, c.string);
}

// ---------------------------------------------------------------------------
// 7. Träumerei: a child asleep, a rocking horse, stars at the nursery window
// ---------------------------------------------------------------------------

const tra = palette({
  n0: "#0d1020",
  n1: "#1a1f3a",
  n2: "#2a2f52",
  sky: "#16264a",
  skyL: "#24396b",
  star: "#f3e7b0",
  quilt: "#7a3d5a",
  quiltL: "#a35a76",
  pillow: "#e6dcc8",
  skin: "#d9b998",
  hair: "#3b2618",
  wood: "#6b4426",
  woodL: "#8f5f34",
  mane: "#e8d8b8",
});
const traBack = fracture(73, [[tra.c.n0, tra.c.n1], [tra.c.n1, tra.c.n2], [tra.c.n1, tra.c.n0]], 4);
const traSky = fracture(79, [[tra.c.sky, tra.c.skyL], [tra.c.skyL, tra.c.sky]], 3, [100, 10, 144, 52]);
const traStars: Pt[] = [[106, 18], [114, 30], [122, 15], [138, 24], [110, 44], [134, 42], [127, 34]];
const horse: Pt[][] = [
  [[-12, -10], [8, -10], [10, -4], [-10, -4]],
  [[6, -12], [10, -22], [16, -20], [14, -16], [10, -9]],
];

function renderTraumerei(r: Raster, f: Frame) {
  const { c } = tra;
  paintPlanes(r, traBack, f);

  // The window: a crescent moon and stars that come and go.
  r.fill(rect(97, 7, 50, 48), c.wood);
  paintPlanes(r, traSky, f);
  r.fill(ellipse(131, 17, 6, 6, 0, Math.PI * 2, 16), c.star);
  r.fill(ellipse(134, 15, 5, 5, 0, Math.PI * 2, 16), c.sky, c.skyL, 6);
  traStars.forEach(([x, y], i) => {
    if (f.still || wave(f, 0.6, i * 1.9) > -0.3) r.dot(x, y, c.star);
    if (!f.still && wave(f, 0.6, i * 1.9) > 0.8) {
      r.dot(x - 1, y, c.star);
      r.dot(x + 1, y, c.star);
    }
  });
  r.fill(rect(121, 10, 2, 42), c.wood);
  r.fill(rect(100, 30, 44, 2), c.wood);

  // The bed: the child asleep under a patched quilt, breathing slowly.
  const breath = wave(f, 0.4) * 0.8;
  r.fill(rect(8, 46, 6, 40), c.wood, c.woodL, 4);
  r.fill(ellipse(26, 62, 10, 5, 0, Math.PI * 2, 16), c.pillow);
  r.fill(ellipse(27, 57, 5, 5, 0, Math.PI * 2, 14), c.skin);
  r.fill(ellipse(27, 56, 6, 5, Math.PI, Math.PI * 2, 10), c.hair);
  r.line(28, 58, 30, 58, c.hair);
  r.fill([[18, 63 - breath], [50, 58 - breath], [82, 62], [86, 80], [16, 82]], c.quilt, c.quiltL, 6);
  r.line(40, 60 - breath, 46, 81, c.quiltL);
  r.line(62, 60, 64, 81, c.quiltL);
  r.fill(rect(8, 80, 82, 4), c.wood, c.woodL, 4);
  r.fill(rect(84, 66, 6, 20), c.wood, c.woodL, 4);
  for (const x of [10, 84]) r.fill(rect(x, 84, 4, 10), c.wood);

  // The rocking horse rocks gently on its runners.
  const tilt = wave(f, 0.5) * 0.12;
  const at = (pts: Pt[]) => place(pts, 128, 82, tilt);
  for (const p of horse) r.fill(at(p), c.woodL, c.wood, 4);
  r.fill(at([[11, -21], [6, -12], [4, -13], [8, -22]]), c.mane);
  r.stroke(at([[-8, -4], [-10, 6]]), c.wood, false);
  r.stroke(at([[6, -4], [8, 6]]), c.wood, false);
  r.stroke(at(ellipse(-1, -14, 22, 20, Math.PI * 0.32, Math.PI * 0.68, 8)), c.woodL, false);
  r.dot(at([[13, -19]])[0][0], at([[13, -19]])[0][1], c.hair);
}

// ---------------------------------------------------------------------------
// 8. Prelude in C, Well-Tempered Clavier: a broken-chord wave over a keyboard,
//    and the circle of all twenty-four keys
// ---------------------------------------------------------------------------

const wtc = palette({
  k0: "#0f1418",
  k1: "#1c2630",
  k2: "#2a3846",
  wood: "#7a5230",
  woodL: "#9a6a3e",
  ivory: "#ece6d6",
  ebony: "#121212",
  gold: "#e0b252",
  goldD: "#8a6a2c",
  blue: "#6a9cc8",
  blueD: "#3a5a7a",
});
const wtcBack = fracture(83, [[wtc.c.k0, wtc.c.k1], [wtc.c.k1, wtc.c.k2], [wtc.c.k1, wtc.c.k0]], 4);
// The prelude's figure: each bar's chord climbs, then its top three notes repeat.
const FIGURE = [0, 2, 4, 6, 8, 4, 6, 8];

function renderWellTempered(r: Raster, f: Frame) {
  const { c } = wtc;
  paintPlanes(r, wtcBack, f);

  // The circle of keys: twelve major keys outside, twelve minor within, turning slowly.
  const turn = f.still ? 0 : f.t * 0.02;
  r.stroke(ellipse(126, 38, 22, 22, 0, Math.PI * 2, 36), c.goldD);
  r.stroke(ellipse(126, 38, 15, 15, 0, Math.PI * 2, 30), c.blueD);
  for (let i = 0; i < 12; i++) {
    const a = turn + (i / 12) * Math.PI * 2 - Math.PI / 2;
    r.fill(ellipse(126 + Math.cos(a) * 22, 38 + Math.sin(a) * 22, 2, 2, 0, Math.PI * 2, 8), c.gold);
    r.fill(ellipse(126 + Math.cos(a) * 15, 38 + Math.sin(a) * 15, 1.5, 1.5, 0, Math.PI * 2, 8), c.blue);
  }
  r.line(126, 38, 126 + Math.cos(turn - Math.PI / 2) * 19, 38 + Math.sin(turn - Math.PI / 2) * 19, c.ivory);

  // Two bars of the figure, one note lit at a time.
  const lit = f.still ? -1 : Math.floor(f.t * 2.5) % 16;
  for (let i = 0; i < 16; i++) {
    const x = 12 + i * 5.6;
    const y = 52 - FIGURE[i % 8] * 3 - (i >= 8 ? 3 : 0);
    if (i > 0) {
      const px = 12 + (i - 1) * 5.6;
      const py = 52 - FIGURE[(i - 1) % 8] * 3 - (i - 1 >= 8 ? 3 : 0);
      r.line(px, py, x, y, c.k2);
    }
    r.fill(ellipse(x, y, 2, 1.6, 0, Math.PI * 2, 8), i === lit ? c.gold : c.ivory);
  }

  // The keyboard.
  r.fill(rect(6, 64, 96, 18), c.wood, c.woodL, 4);
  r.fill(rect(9, 67, 90, 11), c.ivory);
  for (let x = 9; x <= 99; x += 4) r.line(x, 67, x, 77, c.k2);
  for (let k = 0; k < 22; k++) {
    if ([2, 6].includes(k % 7)) continue;
    r.fill(rect(11.5 + k * 4, 67, 2, 6), c.ebony);
  }
  if (lit >= 0) r.fill(rect(9 + (FIGURE[lit % 8] + (lit >= 8 ? 1 : 0)) * 4 + 16, 74, 4, 4), c.gold);
  for (const x of [10, 96]) r.fill(rect(x, 82, 3, 14), c.wood);
}

// ---------------------------------------------------------------------------
// 9. Morning Mood: sunrise over the desert (where Ibsen sets it), a flute
// ---------------------------------------------------------------------------

const mor = palette({
  s0: "#3a2a4a",
  s1: "#7a4a5c",
  s2: "#d9825a",
  s3: "#f2b66a",
  sun: "#ffe3a0",
  dune: "#c98a4a",
  duneL: "#e0a964",
  duneD: "#8a5530",
  palm: "#2a2220",
  palmL: "#4a3a2a",
  flute: "#d8d0c0",
  key: "#7a7060",
});
const morSky = [mor.c.s0, mor.c.s1, mor.c.s2, mor.c.s3];
const morPlanes = fracture(89, [[mor.c.dune, mor.c.duneL], [mor.c.duneL, mor.c.dune], [mor.c.dune, mor.c.duneD]], 3, [0, 62, 160, 108]);

function renderMorning(r: Raster, f: Frame) {
  const { c } = mor;
  // The sky warms in bands from violet to gold, each dithered into the next.
  for (let i = 0; i < 4; i++) r.fill(rect(0, i * 16, ART_W, 17), morSky[i], morSky[Math.min(3, i + 1)], 5);

  // The sun rising, slowly, over the dunes, its light thrown in long planes.
  const rise = f.still ? 0 : wave(f, 0.03) * 3;
  r.fill([[100, 58 + rise], [40, 0], [70, 0]], c.s3, c.sun, 4);
  r.fill([[100, 58 + rise], [130, 0], [160, 0], [160, 12]], c.s3, c.sun, 3);
  r.fill(ellipse(100, 58 + rise, 14, 14, 0, Math.PI * 2, 28), c.sun);

  paintPlanes(r, morPlanes, f);
  r.fill(([[0, 70], [40, 60], [80, 66], [120, 60], [160, 66], [160, 76], [0, 80]] as Pt[]).map((p) => drift(p, f, 0.6)), c.duneD, c.dune, 6);
  r.fill(([[0, 86], [60, 76], [110, 84], [160, 78], [160, 100], [0, 100]] as Pt[]).map((p) => drift(p, f, 0.6)), c.duneL, c.dune, 4);

  // A palm, its fronds stirring.
  r.fill([[20, 76], [24, 76], [28, 34], [25, 34]], c.palm, c.palmL, 3);
  const s = wave(f, 0.4) * 2;
  for (const [dx, dy] of [[-18, 4], [-14, -6], [16, -6], [20, 5], [2, -12]] as Pt[]) {
    r.fill([[26, 33], [26 + dx * 0.5, 30 + dy * 0.5 - 2], [26 + dx + s, 34 + dy]], c.palm);
  }

  // The flute, which opens the piece, laid across the foreground.
  r.fill([[96, 92], [152, 82], [153, 85], [97, 95]], c.flute);
  for (let k = 0; k < 6; k++) r.dot(112 + k * 6, 89 - k * 1.1, c.key);
  r.fill(rect(98, 92, 4, 2), c.key);
}

// ---------------------------------------------------------------------------
// 10. Sonata K. 545: a Viennese salon, a fortepiano by candlelight, Mozart's silhouette
// ---------------------------------------------------------------------------

const moz = palette({
  w0: "#1e1a24",
  w1: "#2e2838",
  panel: "#4e5a7a",
  panelL: "#6c79a0",
  gilt: "#d1a94e",
  giltD: "#8c6a2a",
  cream: "#f0e6d0",
  wood: "#6b3f22",
  woodL: "#8f5a32",
  black: "#121014",
  flame: "#ffd56a",
  sheet: "#e8dcc0",
});
const mozBack = fracture(97, [[moz.c.w0, moz.c.w1], [moz.c.w1, moz.c.panel], [moz.c.w1, moz.c.w0]], 4);
const mozPanels = fracture(101, [[moz.c.panel, moz.c.panelL], [moz.c.panelL, moz.c.panel]], 3, [104, 10, 144, 58]);

function renderMozart(r: Raster, f: Frame) {
  const { c } = moz;
  paintPlanes(r, mozBack, f);

  // A gilt oval on the wall with Mozart in profile: wig, ribbon and queue.
  r.fill(ellipse(124, 34, 17, 22, 0, Math.PI * 2, 30), c.gilt, c.giltD, 4);
  r.fill(ellipse(124, 34, 14, 19, 0, Math.PI * 2, 30), c.cream);
  paintPlanes(r, mozPanels.map((p) => ({ ...p, pts: clipConvex(p.pts, ellipse(124, 34, 14, 19, 0, Math.PI * 2, 20)) })), f);
  r.fill(ellipse(124, 31, 6, 7, 0, Math.PI * 2, 16), c.black);
  r.fill([[128, 25], [130, 30], [133, 34], [130, 35], [131, 38], [127, 41], [124, 37]], c.black);
  r.fill(ellipse(119, 33, 2.5, 2, 0, Math.PI * 2, 8), c.black);
  r.fill(ellipse(119, 37, 2.5, 2, 0, Math.PI * 2, 8), c.black);
  r.fill([[119, 36], [121, 36], [116, 47], [114, 46]], c.black);
  r.fill([[116, 38], [120, 40], [116, 42]], c.cream);
  r.fill([[119, 41], [129, 40], [136, 53], [112, 53]], c.black);
  r.fill([[127, 41], [131, 41], [130, 46]], c.cream);

  // The fortepiano on slender legs, the sonata open on its desk.
  r.fill([[8, 58], [92, 58], [96, 62], [96, 72], [8, 72]], c.wood, c.woodL, 4);
  r.fill(rect(12, 62, 54, 5), c.cream);
  for (let x = 12; x < 66; x += 3) r.line(x, 62, x, 66, c.wood);
  for (const x of [12, 52, 90]) r.fill([[x, 72], [x + 3, 72], [x + 2, 92], [x + 1, 92]], c.wood);
  r.fill([[30, 44], [52, 44], [54, 58], [28, 58]], c.sheet);
  for (let k = 0; k < 4; k++) r.line(31, 47 + k * 3, 51, 47 + k * 3, c.giltD);

  // A two-branch candelabrum, its flames flickering.
  r.fill(rect(78, 46, 2, 12), c.gilt);
  r.line(72, 46, 86, 46, c.gilt);
  for (const x of [72, 86]) {
    r.fill(rect(x - 1, 40, 2, 6), c.cream);
    const h = f.still ? 0 : wave(f, 3.1, x) * 0.8;
    r.fill([[x - 1.5, 40], [x + 1.5, 40], [x + h, 35 - Math.abs(h)]], c.flame);
  }
}

// ---------------------------------------------------------------------------
// 11. Air on the G String: a violin in a church's stained-glass light
// ---------------------------------------------------------------------------

const air = palette({
  c0: "#120f14",
  c1: "#221c26",
  c2: "#33293a",
  stone: "#8a8070",
  blue: "#3a5a8a",
  blueL: "#6a8cbc",
  red: "#a8423a",
  gold: "#d8b04a",
  violin: "#a4501f",
  violinL: "#cf7a3a",
  violinD: "#5a2a10",
  ivory: "#ece0c0",
  black: "#0c0a0a",
});
const airBack = fracture(103, [[air.c.c0, air.c.c1], [air.c.c1, air.c.c2], [air.c.c1, air.c.c0]], 4);
const arch: Pt[] = [[18, 40], [22, 22], [30, 12], [40, 7], [50, 12], [58, 22], [62, 40], [62, 92], [18, 92]];
const glass = fracture(107, [[air.c.blue, air.c.blueL], [air.c.red, air.c.blue], [air.c.gold, air.c.red], [air.c.blueL, air.c.blue]], 5, [18, 7, 62, 92]).map(
  (p) => ({ ...p, pts: clipConvex(p.pts, arch) }),
);
const shaft = { [air.c.c0]: air.c.c1, [air.c.c1]: air.c.c2, [air.c.c2]: air.c.blue };
const violinBody: Pt[][] = [
  ellipse(0, 10, 11, 9, 0, Math.PI * 2, 22),
  ellipse(0, -8, 9, 8, 0, Math.PI * 2, 20),
  rect(-7, -2, 14, 6),
];

function renderAir(r: Raster, f: Frame) {
  const { c } = air;
  paintPlanes(r, airBack, f);
  r.tint([[40, 60], [62, 40], [150, 96], [100, 100]], shaft, 4);

  // The window: leaded glass in a pointed arch, its lights shifting.
  r.fill(arch, c.stone);
  paintPlanes(r, glass, f, c.black);
  r.stroke(arch, c.stone);
  r.fill(rect(39, 10, 2, 82), c.stone);
  r.fill(rect(18, 50, 44, 2), c.stone);

  // The violin, tilted as if resting on a shoulder; its lowest string, G, glows.
  const at = (pts: Pt[]) => place(pts, 116, 52, -0.55);
  for (const p of violinBody) r.fill(at(p), c.violin, c.violinL, 5);
  r.fill(at(ellipse(0, 10, 11, 9, -Math.PI / 2, Math.PI / 2, 11)), c.violinD, c.violin, 5);
  r.fill(at([[-1.5, -12], [1.5, -12], [1.5, -34], [-1.5, -34]]), c.black);
  r.fill(at(ellipse(0, -37, 2.5, 3, 0, Math.PI * 2, 10)), c.violinD);
  r.fill(at([[-2, 2], [2, 2], [3, 20], [-3, 20]]), c.black);
  r.stroke(at([[-5, 0], [-6, 4], [-5, 8]]), c.black, false);
  r.stroke(at([[5, 0], [6, 4], [5, 8]]), c.black, false);
  const glow = f.still || wave(f, 0.8) > -0.4 ? c.gold : c.ivory;
  ([[-1.5, glow], [-0.5, c.ivory], [0.5, c.ivory], [1.5, c.ivory]] as [number, number][]).forEach(([x, col]) => {
    const [[x0, y0], [x1, y1]] = at([[x, -34], [x * 1.4, 20]]);
    r.line(x0, y0, x1, y1, col);
  });
}

// ---------------------------------------------------------------------------
// 12. Moonlight Sonata: moonlight on Lake Lucerne, which gave the sonata its name
// ---------------------------------------------------------------------------

const mln = palette({
  m0: "#070b16",
  m1: "#10182c",
  m2: "#1c2844",
  moon: "#f2ecd0",
  moonS: "#c8c2a4",
  water: "#14223c",
  waterL: "#2a4068",
  mount: "#0e1424",
  mountL: "#222c46",
  snow: "#8a96b8",
  path: "#d8dcec",
  boat: "#05070c",
});
const mlnSky = fracture(109, [[mln.c.m0, mln.c.m1], [mln.c.m1, mln.c.m2], [mln.c.m1, mln.c.m0]], 4, [-8, -8, 168, 64]);
const mlnLake = fracture(113, [[mln.c.water, mln.c.waterL], [mln.c.waterL, mln.c.water], [mln.c.water, mln.c.m1]], 3, [-8, 62, 168, 108]);

function renderMoonlight(r: Raster, f: Frame) {
  const { c } = mln;
  paintPlanes(r, mlnSky, f);
  r.fill(ellipse(118, 22, 9, 9, 0, Math.PI * 2, 24), c.moon);
  r.fill(ellipse(118, 22, 9, 9, -Math.PI / 2, Math.PI / 2, 12), c.moonS, c.moon, 5);

  // The mountains round the lake, snow catching the light.
  r.fill([[-4, 64], [20, 36], [36, 48], [58, 28], [84, 52], [104, 40], [130, 54], [164, 38], [164, 64]], c.mount, c.mountL, 4);
  r.fill([[52, 34], [58, 28], [64, 34], [60, 33]], c.snow);
  r.fill([[16, 40], [20, 36], [25, 41]], c.snow);
  r.fill([[158, 41], [164, 38], [164, 44]], c.snow);

  paintPlanes(r, mlnLake, f);

  // The moon's path on the water: broken dashes that shimmer.
  for (let k = 0; k < 12; k++) {
    const y = 66 + k * 3;
    const w = 3 + k * 0.9;
    const s = f.still ? 0 : wave(f, 0.7, k * 1.3) * 2;
    r.fill(rect(118 - w / 2 + s, y, w, 1), c.path);
  }

  // A small boat drifting slowly.
  const x = 50 + wave(f, 0.04) * 6;
  r.fill([[x - 8, 72], [x + 8, 72], [x + 5, 75], [x - 5, 75]], c.boat);
  r.line(x, 72, x - 1, 63, c.boat);
  r.line(x - 1, 74, x - 10, 78, c.boat);
}

// ---------------------------------------------------------------------------
// 13. The Swan: a swan gliding at dusk among the reeds
// ---------------------------------------------------------------------------

const swn = palette({
  p0: "#1a1830",
  p1: "#2c2848",
  p2: "#4a3a5e",
  water: "#1e3a46",
  waterL: "#2e5a66",
  swan: "#f2efe6",
  swanS: "#b8b8b4",
  beak: "#e07a2a",
  black: "#0a0c0c",
  reed: "#1e3222",
  reedL: "#3a5a34",
});
const swnSky = fracture(127, [[swn.c.p0, swn.c.p1], [swn.c.p1, swn.c.p2], [swn.c.p1, swn.c.p0]], 4, [-8, -8, 168, 58]);
const swnLake = fracture(131, [[swn.c.water, swn.c.waterL], [swn.c.waterL, swn.c.water]], 4, [-8, 56, 168, 108]);
const reflect = { [swn.c.water]: swn.c.swanS, [swn.c.waterL]: swn.c.swan };

function renderSwan(r: Raster, f: Frame) {
  const { c } = swn;
  paintPlanes(r, swnSky, f);
  paintPlanes(r, swnLake, f);

  // The swan glides slowly across and back; the water ripples behind it.
  const x = 74 + wave(f, 0.035) * 10;
  const y = 64 + wave(f, 0.5) * 0.6;
  r.tint(ellipse(x, y + 10, 18, 5, 0, Math.PI * 2, 18), reflect, 3);
  for (let k = 1; k <= 3; k++) r.stroke(ellipse(x + 6, y + 6, 16 + k * 6, 2 + k, Math.PI * 0.1, Math.PI * 0.9, 12), c.waterL, false);
  r.fill([[x - 16, y], [x - 6, y - 8], [x + 10, y - 6], [x + 14, y + 4], [x - 12, y + 4]], c.swan, c.swanS, 4);
  r.fill([[x - 16, y], [x - 4, y - 12], [x + 2, y - 7]], c.swan);
  r.fill([[x + 8, y - 4], [x + 11, y - 4], [x + 9, y - 18], [x + 6, y - 18]], c.swan);
  r.fill([[x + 6, y - 18], [x + 9, y - 22], [x + 4, y - 26], [x + 1, y - 24], [x + 4, y - 20]], c.swan);
  r.fill(ellipse(x + 1, y - 25, 3, 2.5, 0, Math.PI * 2, 10), c.swan);
  r.fill([[x - 1, y - 26], [x - 6, y - 23], [x - 1, y - 24]], c.beak);
  r.dot(x + 1, y - 26, c.black);

  // Reeds at both edges, swaying.
  const s = wave(f, 0.3) * 1.5;
  for (const [bx, h] of [[6, 40], [11, 32], [16, 44], [140, 38], [146, 46], [152, 34], [157, 42]] as Pt[]) {
    r.fill([[bx, 88], [bx + 2, 88], [bx + 1 + s, 88 - h]], c.reed, c.reedL, 5);
  }
}

// ---------------------------------------------------------------------------
// 14. Venetian Gondola Song: a gondola on a canal at dusk, between palazzi
// ---------------------------------------------------------------------------

const gon = palette({
  v0: "#1a1426",
  v1: "#2e2240",
  v2: "#4a3456",
  wall: "#b0704a",
  wallL: "#d08e5e",
  wallD: "#7a4a32",
  win: "#241a24",
  canal: "#1e3a4a",
  canalL: "#2e5a6a",
  black: "#0a0a0e",
  gold: "#d8b04a",
  cream: "#eee0c0",
  stripe: "#9a2e2e",
});
const gonSky = fracture(137, [[gon.c.v0, gon.c.v1], [gon.c.v1, gon.c.v2], [gon.c.v1, gon.c.v0]], 3, [-8, -8, 168, 70]);
const gonLeft = fracture(139, [[gon.c.wall, gon.c.wallL], [gon.c.wallL, gon.c.wall], [gon.c.wall, gon.c.wallD]], 3, [-8, 4, 46, 72]);
const gonRight = fracture(149, [[gon.c.wall, gon.c.wallD], [gon.c.wallL, gon.c.wall], [gon.c.wallD, gon.c.wall]], 3, [118, 12, 168, 72]);
const gonCanal = fracture(151, [[gon.c.canal, gon.c.canalL], [gon.c.canalL, gon.c.canal]], 3, [-8, 70, 168, 108]);

function archWindow(r: Raster, x: number, y: number, col: number) {
  r.fill([...ellipse(x + 3, y + 3, 3, 3, Math.PI, Math.PI * 2, 8), [x + 6, y + 12], [x, y + 12]], col);
}

function renderGondola(r: Raster, f: Frame) {
  const { c } = gon;
  paintPlanes(r, gonSky, f);
  paintPlanes(r, gonLeft, f);
  paintPlanes(r, gonRight, f);
  for (const y of [14, 36, 56]) for (const x of [4, 16, 28]) archWindow(r, x, y, c.win);
  for (const y of [22, 44]) for (const x of [124, 136, 148]) archWindow(r, x, y, c.win);
  r.fill(rect(-1, 68, 47, 3), c.cream);
  r.fill(rect(118, 68, 43, 3), c.cream);
  paintPlanes(r, gonCanal, f);

  // The gondola rocks and glides; the gondolier leans on his oar.
  const x = 80 + wave(f, 0.03) * 4;
  const bob = wave(f, 0.55) * 0.8;
  const row = wave(f, 0.55);
  r.fill([[x - 34, 74 + bob], [x - 26, 80 + bob], [x + 22, 80 + bob], [x + 34, 70 + bob], [x + 30, 73 + bob], [x - 30, 73 + bob]], c.black);
  r.fill([[x + 30, 70 + bob], [x + 35, 62 + bob], [x + 36, 71 + bob]], c.black);
  for (let k = 0; k < 3; k++) r.line(x + 31, 64 + k * 2 + bob, x + 34, 64 + k * 2 + bob, c.gold);
  r.fill([[x - 4, 70 + bob], [x + 8, 70 + bob], [x + 8, 73 + bob], [x - 4, 73 + bob]], c.stripe);
  // The gondolier: striped shirt, boater, oar.
  const gx = x - 22;
  r.fill(rect(gx - 2, 46 + bob, 5, 12), c.cream);
  for (let k = 0; k < 3; k++) r.line(gx - 2, 48 + k * 3 + bob, gx + 2, 48 + k * 3 + bob, c.stripe);
  r.fill(rect(gx - 2, 58 + bob, 5, 15), c.black);
  r.fill(ellipse(gx, 43 + bob, 2.5, 2.5, 0, Math.PI * 2, 10), c.wallL);
  r.fill(rect(gx - 4, 40 + bob, 9, 1), c.gold);
  r.fill(rect(gx - 2, 38 + bob, 5, 2), c.gold);
  thick(r, gx + 2, 50 + bob, gx + 16 + row * 4, 86, c.wallD);
}

// ---------------------------------------------------------------------------
// 15. Nocturne in E minor: a young composer's desk in Warsaw, by candle, in winter
// ---------------------------------------------------------------------------

const war = palette({
  d0: "#0e0c10",
  d1: "#1c1820",
  d2: "#2a2430",
  glow: "#4a3424",
  desk: "#4a2e1c",
  deskL: "#6a4428",
  paper: "#e6dac0",
  paperS: "#b8a888",
  ink: "#141012",
  flame: "#ffd06a",
  wax: "#e8dcc0",
  pane: "#1e2a44",
  paneL: "#2e3c5c",
  snow: "#dce4ee",
  quill: "#f0ece0",
});
const warBack = fracture(157, [[war.c.d0, war.c.d1], [war.c.d1, war.c.d2], [war.c.d1, war.c.d0]], 4);
const warPane = fracture(163, [[war.c.pane, war.c.paneL], [war.c.paneL, war.c.pane]], 3, [110, 8, 148, 52]);
const candle = { [war.c.d0]: war.c.d1, [war.c.d1]: war.c.d2, [war.c.d2]: war.c.glow, [war.c.desk]: war.c.deskL };

function renderWarsaw(r: Raster, f: Frame) {
  const { c } = war;
  paintPlanes(r, warBack, f);

  // The window: snow falling over the city.
  r.fill(rect(107, 5, 44, 50), c.desk);
  paintPlanes(r, warPane, f);
  for (let k = 0; k < 14; k++) {
    const sx = 112 + ((k * 23) % 34);
    const sy = f.still ? 10 + ((k * 13) % 40) : 8 + ((f.t * (2 + (k % 3)) + k * 9) % 44);
    r.dot(sx + wave(f, 0.5, k) * 1.5, sy, c.snow);
  }
  r.fill(rect(110, 46, 38, 6), c.snow, c.paneL, 6);
  r.fill(rect(128, 8, 2, 44), c.desk);
  r.fill(rect(110, 28, 38, 2), c.desk);

  // The desk.
  r.fill([[0, 70], [160, 64], [160, 100], [0, 100]], c.desk, c.deskL, 3);

  // The candle; its light swells and shrinks with the flame.
  const h = f.still ? 0 : wave(f, 2.7) * 0.9;
  const glowR = 30 + (f.still ? 0 : wave(f, 1.3) * 3);
  r.tint(ellipse(100, 56, glowR, glowR * 0.8, 0, Math.PI * 2, 24), candle, 6);
  r.fill(rect(97, 52, 6, 16), c.wax);
  r.fill(rect(93, 67, 14, 3), c.deskL);
  r.fill([[98, 52], [102, 52], [100 + h, 44 - Math.abs(h)]], c.flame);

  // The manuscript: staves, notes, and a quill in its inkwell.
  r.fill([[24, 66], [80, 62], [84, 84], [26, 88]], c.paper, c.paperS, 2);
  for (const top of [68, 77]) {
    for (let k = 0; k < 5; k++) r.line(28, top + k * 1.5, 80, top - 3.5 + k * 1.5, c.paperS);
    for (let x = 32; x < 78; x += 6) r.dot(x, top + 3 - (x - 28) / 15 - ((x * 3) % 4), c.ink);
  }
  r.fill(ellipse(70, 92, 5, 3, 0, Math.PI * 2, 12), c.ink);
  r.fill([[69, 90], [71, 90], [86, 60], [84, 60]], c.quill);
  r.fill([[84, 60], [92, 54], [88, 64]], c.quill);
}

// ---------------------------------------------------------------------------
// 16. New World Symphony, Largo: a steamship nearing the New World at dusk,
//     the moon rising, and the cor anglais that sings the famous tune
// ---------------------------------------------------------------------------

const nwA = palette({
  s0: "#1c1a36",
  s1: "#3a2c52",
  s2: "#7a4a5e",
  glow: "#d98a5a",
  moon: "#f0e6c2",
  sea: "#16283e",
  seaL: "#2a4462",
  city: "#0e1222",
  lamp: "#f0c46a",
  hull: "#0a0c14",
  smoke: "#5a5468",
  wood: "#5a3018",
  woodL: "#8a5028",
  key: "#d8c8a0",
});
const nwSkyA = fracture(201, [[nwA.c.s0, nwA.c.s1], [nwA.c.s1, nwA.c.s2], [nwA.c.s2, nwA.c.glow]], 4, [-8, -8, 168, 60]);
const nwSeaA = fracture(203, [[nwA.c.sea, nwA.c.seaL], [nwA.c.seaL, nwA.c.sea]], 3, [-8, 58, 168, 108]);
const nwTowersA: [number, number][] = [[96, 8], [101, 13], [106, 6], [110, 10], [115, 15], [120, 7], [126, 11], [131, 5], [137, 9]];

function renderNewWorldA(r: Raster, f: Frame) {
  const { c } = nwA;
  paintPlanes(r, nwSkyA, f);
  r.fill(rect(0, 50, ART_W, 9), c.s2, c.glow, 6);
  r.fill(ellipse(38, 20, 7, 7, 0, Math.PI * 2, 20), c.moon);
  r.fill(ellipse(38, 20, 7, 7, -Math.PI / 2, Math.PI / 2, 10), c.glow, c.moon, 3);

  // The far shore: a low city on the horizon, windows lighting one by one.
  nwTowersA.forEach(([dx, h], i) => {
    r.fill(rect(dx, 58 - h, 5, h + 1), c.city);
    if (f.still || wave(f, 0.08, i * 1.7) > -0.4) r.dot(dx + 2, 58 - h + 2, c.lamp);
  });
  paintPlanes(r, nwSeaA, f);
  for (let k = 0; k < 8; k++) r.fill(rect(36 - k * 0.6 + wave(f, 0.6, k) * 1.5, 61 + k * 4, 4 + k, 1), c.moon);

  // The steamship, rolling gently, smoke trailing behind.
  const bob = wave(f, 0.4) * 0.8;
  r.fill([[60, 66 + bob], [96, 66 + bob], [92, 72 + bob], [64, 72 + bob]], c.hull);
  r.fill(rect(68, 61 + bob, 20, 5), c.hull);
  r.fill(rect(76, 52 + bob, 4, 9), c.hull);
  for (let k = 0; k < 4; k++) r.dot(70 + k * 5, 63 + bob, c.lamp);
  for (let k = 0; k < 5; k++) {
    const p = f.still ? k / 5 : (f.t * 0.05 + k / 5) % 1;
    r.fill(ellipse(76 - p * 26, 49 - p * 8, 2 + p * 3, 1.5 + p * 2, 0, Math.PI * 2, 10), c.smoke);
  }

  // The cor anglais, laid diagonally across the foreground.
  thick(r, 104, 96, 150, 66, c.wood);
  r.fill(ellipse(104, 96, 4, 3, 0, Math.PI * 2, 12), c.woodL);
  r.line(150, 66, 156, 60, c.key);
  for (let k = 0; k < 5; k++) r.dot(114 + k * 7, 89 - k * 4.6, c.key);
}

// ---------------------------------------------------------------------------
// 17. Vltava: the river winding from two springs past hills and a castle rock
// ---------------------------------------------------------------------------

const vltA = palette({
  sky: "#9ab8c8",
  skyL: "#c4d6d8",
  hill: "#3e6a3a",
  hillL: "#5e8a48",
  hillD: "#24442a",
  field: "#a8a050",
  river: "#2e6a9a",
  riverL: "#6aa2c8",
  foam: "#e8f0f0",
  rock: "#6a5a4a",
  rockD: "#3a3028",
  wall: "#d8c8a8",
  roof: "#8a3a2a",
});
const vltSkyA = fracture(211, [[vltA.c.sky, vltA.c.skyL], [vltA.c.skyL, vltA.c.sky]], 3, [-8, -8, 168, 40]);
const vltLandA = fracture(213, [[vltA.c.hill, vltA.c.hillL], [vltA.c.hillL, vltA.c.field], [vltA.c.hillD, vltA.c.hill]], 4, [-8, 30, 168, 108]);
// The river's course: two springs meet, then it widens as it flows down toward us.
const vltCourseA: [number, number, number][] = [
  [52, 36, 1], [46, 42, 1.5], [54, 48, 2], [70, 54, 3], [82, 60, 4], [74, 68, 6], [58, 76, 8], [64, 86, 11], [86, 98, 15], [96, 106, 17],
];

function renderMoldauA(r: Raster, f: Frame) {
  const { c } = vltA;
  paintPlanes(r, vltSkyA, f);
  r.fill([[-4, 40], [20, 26], [40, 34], [62, 22], [90, 34], [120, 24], [164, 36], [164, 44], [-4, 44]], c.hillD, c.hill, 4);
  paintPlanes(r, vltLandA, f);

  // The two springs, high in the hills.
  r.line(36, 30, 52, 36, c.riverL);
  r.line(64, 28, 52, 36, c.riverL);
  r.dot(36, 30, c.foam);
  r.dot(64, 28, c.foam);
  // The river, drawn as a chain of widening bends; light moves down it.
  for (let i = 0; i + 1 < vltCourseA.length; i++) {
    const [x0, y0, w0] = vltCourseA[i];
    const [x1, y1, w1] = vltCourseA[i + 1];
    r.fill([[x0 - w0, y0], [x0 + w0, y0], [x1 + w1, y1], [x1 - w1, y1]], c.river, c.riverL, 4);
  }
  for (let k = 0; k < 7; k++) {
    const p = f.still ? k / 7 : (f.t * 0.04 + k / 7) % 1;
    const i = Math.min(vltCourseA.length - 2, Math.floor(p * (vltCourseA.length - 1)));
    const u = p * (vltCourseA.length - 1) - i;
    const [x0, y0, w0] = vltCourseA[i];
    const [x1, y1] = vltCourseA[i + 1];
    r.fill(rect(x0 + (x1 - x0) * u - w0 * 0.4, y0 + (y1 - y0) * u, Math.max(1, w0 * 0.8), 1), c.foam);
  }

  // The castle on its rock above the river.
  r.fill([[110, 70], [118, 46], [140, 42], [152, 60], [150, 74]], c.rock, c.rockD, 5);
  r.fill(rect(120, 32, 22, 12), c.wall);
  r.fill(rect(124, 22, 6, 10), c.wall);
  r.fill([[123, 22], [131, 22], [127, 15]], c.roof);
  r.fill([[119, 32], [143, 32], [139, 27], [123, 27]], c.roof);
  for (const x of [123, 129, 135]) r.fill(rect(x, 36, 2, 3), c.rockD);
}

// The Moldau's story scenes, which the painting turns to as the river reaches them.

// Forest hunt: hunting horns ring through a pine wood on the riverbank; a stag leaps away.
const vltHunt = palette({
  sky: "#2a3a30",
  skyL: "#3e5240",
  pine: "#16261c",
  pineL: "#24402a",
  floor: "#3a3420",
  floorL: "#54482a",
  river: "#3a6070",
  riverL: "#6a98a6",
  coat: "#7a2a1a",
  horse: "#3a2418",
  brass: "#e0b03a",
  stag: "#8a5a32",
  pale: "#e6dcc0",
});
const vltHuntBack = fracture(311, [[vltHunt.c.sky, vltHunt.c.skyL], [vltHunt.c.skyL, vltHunt.c.sky]], 3, [-8, -8, 168, 60]);
const vltHuntFloor = fracture(313, [[vltHunt.c.floor, vltHunt.c.floorL], [vltHunt.c.floorL, vltHunt.c.floor]], 3, [-8, 64, 168, 108]);

function pine(r: Raster, x: number, base: number, h: number, a: number, b: number) {
  r.fill(rect(x - 1, base - h * 0.3, 2, h * 0.3), a);
  for (let k = 0; k < 4; k++) {
    const y = base - h * 0.25 - k * h * 0.2;
    const w = h * 0.24 * (1 - k * 0.2);
    r.fill([[x - w, y], [x + w, y], [x, y - h * 0.32]], a, b, 3);
  }
}

function renderMoldauHunt(r: Raster, f: Frame) {
  const { c } = vltHunt;
  paintPlanes(r, vltHuntBack, f);
  for (let i = 0; i < 9; i++) pine(r, 4 + i * 19, 66, 44 + (i % 3) * 10, c.pine, c.pineL);
  paintPlanes(r, vltHuntFloor, f);
  // The river slips past behind the trees.
  r.fill([[-4, 62], [164, 58], [164, 66], [-4, 70]], c.river, c.riverL, 5);
  for (let k = 0; k < 5; k++) {
    const x = f.still ? k * 34 : (f.t * 6 + k * 34) % 172 - 6;
    r.fill(rect(x, 63 - x * 0.025, 5, 1), c.riverL);
  }
  // The hunter on horseback, horn raised.
  const bob = wave(f, 1.6) * 0.8;
  r.fill(ellipse(54, 80 + bob, 13, 6, 0, Math.PI * 2, 18), c.horse);
  r.fill([[64, 76 + bob], [72, 66 + bob], [76, 68 + bob], [70, 80 + bob]], c.horse);
  for (const [x, d] of [[44, 1], [48, -1], [60, 1], [64, -1]] as const) thick(r, x, 84 + bob, x + d * 2, 94, c.horse);
  r.fill(rect(50, 64 + bob, 7, 12), c.coat);
  r.fill(ellipse(53.5, 61 + bob, 3, 3, 0, Math.PI * 2, 12), c.pale);
  r.fill([[56, 60 + bob], [64, 56 + bob], [66, 60 + bob], [58, 63 + bob]], c.brass);
  r.fill(ellipse(66, 58 + bob, 2.5, 3, 0, Math.PI * 2, 10), c.brass);
  // The stag bounds away across the clearing.
  const leap = f.still ? 0 : Math.abs(Math.sin(f.t * 1.4)) * 4;
  const sx = 122;
  const sy = 78 - leap;
  r.fill(ellipse(sx, sy, 10, 4.5, -0.15, Math.PI * 2, 16), c.stag);
  r.fill([[sx + 7, sy - 2], [sx + 12, sy - 10], [sx + 15, sy - 9], [sx + 11, sy]], c.stag);
  r.line(sx + 12, sy - 10, sx + 10, sy - 17, c.pale);
  r.line(sx + 11, sy - 14, sx + 7, sy - 16, c.pale);
  r.line(sx + 14, sy - 10, sx + 17, sy - 17, c.pale);
  r.line(sx + 15, sy - 14, sx + 19, sy - 15, c.pale);
  thick(r, sx - 7, sy + 2, sx - 14, sy + 10, c.stag);
  thick(r, sx + 6, sy + 2, sx + 13, sy + 9, c.stag);
}

// Peasant wedding: couples dance a polka on the green by the river, a fiddler on a barrel.
const vltWed = palette({
  sky: "#e8b870",
  skyL: "#f2d496",
  grass: "#5a7a34",
  grassL: "#7a9a44",
  river: "#4a7a8a",
  riverL: "#8ab6c0",
  wall: "#e8dcc0",
  roof: "#8a3a2a",
  wood: "#5a3a22",
  red: "#c0302a",
  blue: "#2a4a8a",
  white: "#f6f0e2",
  skin: "#e0b08a",
  ink: "#2a1a12",
  flag: "#e0b03a",
});
const vltWedSky = fracture(321, [[vltWed.c.sky, vltWed.c.skyL], [vltWed.c.skyL, vltWed.c.sky]], 3, [-8, -8, 168, 50]);
const vltWedGreen = fracture(323, [[vltWed.c.grass, vltWed.c.grassL], [vltWed.c.grassL, vltWed.c.grass]], 3, [-8, 56, 168, 108]);

function polka(r: Raster, f: Frame, x: number, y: number, phase: number, skirt: number) {
  const { c } = vltWed;
  const spin = f.still ? 0 : Math.sin(f.t * 3.2 + phase);
  const hop = f.still ? 0 : Math.abs(Math.sin(f.t * 3.2 + phase)) * 1.5;
  y -= hop;
  // Her: a full skirt that swings as they turn.
  r.fill([[x - 3, y], [x, y], [x + 1 + spin * 2, y + 12], [x - 8 + spin * 2, y + 12]], skirt, c.white, 2);
  r.fill(rect(x - 3, y - 7, 4, 7), c.white);
  r.fill(ellipse(x - 1, y - 9, 2.2, 2.4, 0, Math.PI * 2, 10), c.skin);
  // Him: dark breeches and a waistcoat.
  r.fill(rect(x + 2, y - 7, 4, 8), c.blue);
  r.fill(ellipse(x + 4, y - 9.5, 2.2, 2.4, 0, Math.PI * 2, 10), c.skin);
  thick(r, x + 2, y + 1, x + 1 - spin, y + 12 + hop, c.ink);
  thick(r, x + 5, y + 1, x + 6 + spin, y + 12 + hop, c.ink);
  r.line(x, y - 5, x + 3, y - 5, c.skin);
}

function renderMoldauWedding(r: Raster, f: Frame) {
  const { c } = vltWed;
  paintPlanes(r, vltWedSky, f);
  r.fill([[-4, 50], [164, 46], [164, 58], [-4, 60]], c.river, c.riverL, 4);
  paintPlanes(r, vltWedGreen, f);
  // A whitewashed cottage with a red roof.
  r.fill(rect(112, 34, 34, 22), c.wall);
  r.fill([[108, 35], [150, 35], [129, 18]], c.roof);
  r.fill(rect(126, 44, 6, 12), c.wood);
  r.fill(rect(116, 40, 5, 5), c.blue);
  r.fill(rect(137, 40, 5, 5), c.blue);
  // Garland strung across the green.
  const sag = (i: number): Pt => [8 + i * 8, 30 + Math.sin((i / 12) * Math.PI) * 8];
  for (let i = 0; i < 12; i++) r.line(...sag(i), ...sag(i + 1), c.wood);
  for (let i = 0; i <= 12; i++) {
    const [x, y] = sag(i);
    r.fill([[x - 2, y], [x + 2, y], [x, y + 3]], i % 2 ? c.red : c.flag);
  }
  // The fiddler on his barrel.
  const bow = wave(f, 6) * 2;
  r.fill(ellipse(22, 82, 6, 8, 0, Math.PI * 2, 14), c.wood);
  r.fill(rect(19, 62, 6, 12), c.red);
  r.fill(ellipse(22, 59, 2.5, 2.7, 0, Math.PI * 2, 10), c.skin);
  r.fill(ellipse(28, 64, 3, 2, -0.5, Math.PI * 2, 10), c.wood);
  r.line(26 + bow, 60, 34 + bow, 68, c.ink);
  // Three couples whirling in a polka.
  polka(r, f, 50, 70, 0, c.red);
  polka(r, f, 74, 76, 1.6, c.blue);
  polka(r, f, 98, 70, 3.1, c.red);
}

// Moonlight, the nymphs' round dance: water nymphs glide in a ring on the silvered river,
// castle ruins on the rocks above.
const vltNym = palette({
  n0: "#0c1424",
  n1: "#16223a",
  n2: "#24345a",
  moon: "#f2ecd0",
  halo: "#8a96b8",
  water: "#1e3050",
  silver: "#b8c6dc",
  rock: "#141a28",
  rockL: "#26304a",
  nymph: "#e8eef6",
  veil: "#9ab0d6",
});
const vltNymSky = fracture(331, [[vltNym.c.n0, vltNym.c.n1], [vltNym.c.n1, vltNym.c.n2], [vltNym.c.n1, vltNym.c.n0]], 4, [-8, -8, 168, 64]);

function renderMoldauNymphs(r: Raster, f: Frame) {
  const { c } = vltNym;
  paintPlanes(r, vltNymSky, f);
  r.tint(ellipse(118, 20, 18, 18, 0, Math.PI * 2, 20), { [c.n0]: c.n1, [c.n1]: c.n2, [c.n2]: c.halo }, 6);
  r.fill(ellipse(118, 20, 8, 8, 0, Math.PI * 2, 20), c.moon);
  // Ruined castle walls on the dark rocks.
  r.fill([[-4, 58], [6, 34], [28, 30], [40, 50], [44, 62], [-4, 64]], c.rock, c.rockL, 3);
  r.fill(rect(10, 22, 7, 12), c.rockL);
  r.fill(rect(22, 26, 5, 6), c.rockL);
  for (const x of [10, 13, 16]) r.fill(rect(x, 20, 1, 2), c.rockL);
  r.fill([[150, 60], [156, 40], [164, 38], [164, 62]], c.rock, c.rockL, 3);
  // The river under the moon, a path of silver light.
  r.fill(rect(-4, 60, 168, 44), c.water);
  for (let y = 62; y < 100; y += 3) {
    const w = 4 + (y - 60) * 0.5;
    const sh = f.still ? 0 : Math.sin(f.t * 1.3 + y) * 3;
    r.fill(rect(118 - w / 2 + sh, y, w, 1), c.silver);
  }
  // Seven nymphs dancing in a slow ring on the water.
  const turn = f.still ? 0 : f.t * 0.35;
  for (let k = 0; k < 7; k++) {
    const a = turn + (k / 7) * Math.PI * 2;
    const x = 70 + Math.cos(a) * 30;
    const y = 76 + Math.sin(a) * 9;
    const s = 0.8 + (Math.sin(a) + 1) * 0.15;
    r.fill([[x - 4 * s, y + 6 * s], [x + 4 * s, y + 6 * s], [x + 1.5 * s, y - 4 * s], [x - 1.5 * s, y - 4 * s]], c.nymph, c.veil, 5);
    r.fill(ellipse(x, y - 6 * s, 1.8 * s, 2 * s, 0, Math.PI * 2, 10), c.nymph);
    r.line(x - 1, y - 3 * s, x - 6 * s, y - 8 * s, c.veil);
    r.line(x + 1, y - 3 * s, x + 6 * s, y - 8 * s, c.veil);
  }
}

// St John's Rapids: the river crashes white between rocks in a narrow gorge.
const vltRap = palette({
  sky: "#5a6670",
  skyL: "#7a8690",
  cliff: "#2a2a2a",
  cliffL: "#4a4642",
  water: "#2a4a5a",
  waterL: "#4a7a8a",
  foam: "#e8f0f2",
  spray: "#b0c4cc",
  rock: "#1a1816",
});
const vltRapSky = fracture(341, [[vltRap.c.sky, vltRap.c.skyL], [vltRap.c.skyL, vltRap.c.sky]], 3, [-8, -8, 168, 40]);
const vltRapLeft = fracture(343, [[vltRap.c.cliff, vltRap.c.cliffL], [vltRap.c.cliffL, vltRap.c.cliff]], 3, [-8, -8, 56, 108]);
const vltRapRight = fracture(345, [[vltRap.c.cliff, vltRap.c.cliffL], [vltRap.c.cliffL, vltRap.c.cliff]], 3, [104, -8, 168, 108]);
const vltRapRocks: [number, number, number][] = [[62, 62, 6], [92, 70, 7], [74, 84, 8], [104, 88, 6], [52, 92, 7]];

function renderMoldauRapids(r: Raster, f: Frame) {
  const { c } = vltRap;
  paintPlanes(r, vltRapSky, f);
  r.fill([[40, 20], [120, 20], [168, 108], [-8, 108]], c.water, c.waterL, 5);
  // Streaks of white water racing down toward us.
  for (let k = 0; k < 26; k++) {
    const lane = (k * 37) % 23;
    const p = f.still ? (k * 0.37) % 1 : (f.t * 0.5 + k * 0.37) % 1;
    const y = 22 + p * 84;
    const half = 40 + (y - 20) * 0.5;
    const x = 80 - half + (lane / 22) * half * 2;
    r.fill(rect(x, y, 2 + p * 6, 1 + p), k % 3 ? c.foam : c.spray);
  }
  // Rocks the river breaks over, each with a collar of foam.
  for (const [x, y, s] of vltRapRocks) {
    const sp = wave(f, 4, x) * 1.2;
    r.fill(ellipse(x, y - 2, s + 3 + sp, s * 0.7 + 2, Math.PI, Math.PI * 2, 14), c.foam, c.spray, 6);
    r.fill(ellipse(x, y, s, s * 0.6, 0, Math.PI * 2, 14), c.rock);
  }
  paintPlanes(r, vltRapLeft.map((p) => ({ ...p, pts: clipConvex(p.pts, [[-8, -8], [44, -8], [36, 30], [20, 108], [-8, 108]]) })), f);
  paintPlanes(r, vltRapRight.map((p) => ({ ...p, pts: clipConvex(p.pts, [[116, -8], [168, -8], [168, 108], [140, 108], [124, 30]]) })), f);
}

// The broad river and Vyšehrad: the Vltava flows wide and majestic past the old royal
// castle on its high rock, toward the spires of Prague.
const vltVys = palette({
  sky: "#e8a868",
  skyL: "#f4cc8a",
  skyH: "#c8784a",
  river: "#4a6a8a",
  riverL: "#9ab8d0",
  gold: "#f2d07a",
  rock: "#5a4434",
  rockL: "#7a5a40",
  wall: "#d8c09a",
  roof: "#3a5a4a",
  city: "#7a5a5a",
  cityD: "#5a4048",
  bank: "#3a4a2a",
});
const vltVysSky = fracture(351, [[vltVys.c.sky, vltVys.c.skyL], [vltVys.c.skyH, vltVys.c.sky], [vltVys.c.skyL, vltVys.c.sky]], 4, [-8, -8, 168, 56]);

function renderMoldauVysehrad(r: Raster, f: Frame) {
  const { c } = vltVys;
  paintPlanes(r, vltVysSky, f);
  r.fill(ellipse(40, 46, 9, 9, Math.PI, Math.PI * 2, 16), c.gold);
  // Prague's spires in the haze downstream.
  for (const [x, h] of [[18, 10], [26, 16], [34, 8], [46, 14], [58, 9], [66, 12]] as const) {
    r.fill(rect(x - 2, 54 - h, 4, h), c.city, c.cityD, 4);
    r.fill([[x - 2, 54 - h], [x + 2, 54 - h], [x, 48 - h]], c.cityD);
  }
  // The river, wide and calm, light gliding across it.
  r.fill([[-4, 54], [164, 52], [164, 104], [-4, 104]], c.river, c.riverL, 3);
  for (let k = 0; k < 10; k++) {
    const y = 58 + k * 4.4;
    const x = f.still ? (k * 47) % 160 : (f.t * (2 + k * 0.4) + k * 47) % 180 - 10;
    r.fill(rect(x, y, 6 + k, 1), k < 4 ? c.gold : c.riverL);
  }
  r.fill([[-4, 96], [60, 90], [80, 104], [-4, 104]], c.bank);
  // Vyšehrad on its rock: walls, towers, the church's twin spires.
  r.fill([[88, 104], [94, 60], [108, 40], [164, 34], [164, 104]], c.rock, c.rockL, 5);
  r.fill(rect(104, 28, 60, 14), c.wall);
  for (let x = 104; x < 164; x += 5) r.fill(rect(x, 26, 3, 2), c.wall);
  r.fill(rect(124, 6, 5, 22), c.wall);
  r.fill(rect(136, 6, 5, 22), c.wall);
  r.fill([[123, 6], [130, 6], [126.5, -4]], c.roof);
  r.fill([[135, 6], [142, 6], [138.5, -4]], c.roof);
  r.fill([[122, 20], [143, 20], [139, 14], [126, 14]], c.roof);
}

// ---------------------------------------------------------------------------
// 18. In the Hall of the Mountain King: the troll king on his throne in a
//     torchlit cave, trolls creeping in from the shadows
// ---------------------------------------------------------------------------

const mkA = palette({
  k0: "#0e0c0a",
  k1: "#201a14",
  k2: "#3a2c1e",
  glow: "#6a4422",
  stone: "#5a5248",
  troll: "#4a5a34",
  trollL: "#6a7a44",
  eye: "#f2e06a",
  gold: "#e0b03a",
  goldD: "#8a6420",
  flame: "#ffcf5a",
  flameO: "#e0682a",
  robe: "#6a2424",
});
const mkBackA = fracture(221, [[mkA.c.k0, mkA.c.k1], [mkA.c.k1, mkA.c.k2], [mkA.c.k1, mkA.c.k0]], 4);
const mkTorchlightA = { [mkA.c.k0]: mkA.c.k1, [mkA.c.k1]: mkA.c.k2, [mkA.c.k2]: mkA.c.glow };

function trollA(r: Raster, x: number, y: number, s: number, hop: number) {
  const { c } = mkA;
  y -= hop;
  r.fill(ellipse(x, y, 5 * s, 6 * s, 0, Math.PI * 2, 14), c.troll, c.trollL, 4);
  r.fill(ellipse(x, y - 7 * s, 3.5 * s, 3 * s, 0, Math.PI * 2, 12), c.troll);
  r.fill([[x + 2 * s, y - 7 * s], [x + 6 * s, y - 6 * s], [x + 2 * s, y - 5 * s]], c.trollL);
  r.fill([[x - 3 * s, y - 9 * s], [x - 5 * s, y - 13 * s], [x - 1 * s, y - 10 * s]], c.troll);
  r.dot(x + 1 * s, y - 8 * s, c.eye);
  thick(r, x - 3 * s, y + 5 * s, x - 4 * s, y + 10 * s + hop, c.troll);
  thick(r, x + 2 * s, y + 5 * s, x + 3 * s, y + 10 * s + hop, c.troll);
}

function renderMountainKingA(r: Raster, f: Frame) {
  const { c } = mkA;
  paintPlanes(r, mkBackA, f);
  // The cave mouth's ragged edges.
  r.fill([[-4, -4], [40, -4], [26, 10], [12, 30], [6, 60], [-4, 70]], c.stone, c.k2, 6);
  r.fill([[164, -4], [118, -4], [134, 12], [150, 34], [164, 50]], c.stone, c.k2, 6);
  r.fill([[-4, 84], [164, 80], [164, 104], [-4, 104]], c.k2, c.stone, 3);

  // Torches flicker and throw their light about.
  const fl = wave(f, 2.9) * 0.7;
  for (const x of [30, 132]) {
    r.tint(ellipse(x, 40, 28 + fl * 2, 24 + fl * 2, 0, Math.PI * 2, 16), mkTorchlightA, 5);
    r.fill(rect(x - 1, 40, 2, 12), c.k2);
    r.fill([[x - 2.5, 40], [x + 2.5, 40], [x + fl, 32]], c.flameO);
    r.fill([[x - 1.2, 40], [x + 1.2, 40], [x + fl * 0.6, 35]], c.flame);
  }

  // The Mountain King on his throne, crown and sceptre.
  r.fill(rect(64, 30, 32, 52), c.stone, c.k2, 4);
  r.fill([[64, 30], [80, 18], [96, 30]], c.stone);
  r.fill([[70, 50], [90, 50], [94, 82], [66, 82]], c.robe);
  r.fill(ellipse(80, 44, 9, 9, 0, Math.PI * 2, 18), c.troll, c.trollL, 4);
  r.fill([[83, 44], [91, 47], [83, 49]], c.trollL);
  r.fill([[72, 49], [80, 62], [88, 49]], c.trollL, c.troll, 6);
  r.dot(77, 42, c.eye);
  r.dot(84, 42, c.eye);
  r.fill([[72, 36], [72, 30], [75, 33], [78, 28], [80, 33], [83, 28], [85, 33], [88, 30], [88, 36]], c.gold, c.goldD, 3);
  r.line(96, 34, 98, 70, c.goldD);
  r.fill(ellipse(96, 33, 2, 2, 0, Math.PI * 2, 8), c.gold);

  // Trolls creep closer and hop, faster and faster as the music builds.
  const hop = (p: number) => (f.still ? 0 : Math.max(0, wave(f, 1.6, p)) * 2.5);
  trollA(r, 22, 76, 1, hop(0));
  trollA(r, 42, 80, 1.2, hop(1.2));
  trollA(r, 118, 80, 1.2, hop(2.4));
  trollA(r, 140, 76, 1, hop(3.6));
}

// ---------------------------------------------------------------------------
// 19. Anitra's Dance: a chieftain's daughter dancing in a desert tent by
//     lamplight, Peer's purse of gold on the cushions
// ---------------------------------------------------------------------------

const aniA = palette({
  t0: "#2a1420",
  t1: "#4a1e2a",
  t2: "#7a2e30",
  stripe: "#c88a3a",
  sand: "#d8a868",
  night: "#14183a",
  star: "#f2e6b0",
  veil: "#e8c0c8",
  veilD: "#b0607a",
  skin: "#b8784a",
  hair: "#1a0e0a",
  gold: "#f0c24a",
  goldD: "#9a6a1e",
  rug: "#6a2a5a",
});
const aniBackA = fracture(231, [[aniA.c.t0, aniA.c.t1], [aniA.c.t1, aniA.c.t2], [aniA.c.t2, aniA.c.t1]], 4);
const aniLampA = { [aniA.c.t0]: aniA.c.t1, [aniA.c.t1]: aniA.c.t2, [aniA.c.t2]: aniA.c.stripe, [aniA.c.rug]: aniA.c.veilD };

function renderAnitraA(r: Raster, f: Frame) {
  const { c } = aniA;
  paintPlanes(r, aniBackA, f);
  // The tent's opening: night sky and the desert beyond.
  r.fill([[112, 84], [124, 18], [136, 84]], c.night);
  r.fill([[114, 84], [124, 64], [134, 84]], c.sand);
  for (const [x, y] of [[124, 30], [121, 44], [127, 52]] as Pt[]) r.dot(x, y, c.star);
  // Tent stripes sloping to the pole.
  for (const x of [0, 30, 60, 150]) r.line(x, 100, 80, -4, c.stripe);

  // The hanging lamp swings a little, its light swelling.
  const sw = wave(f, 0.7) * 2;
  r.line(48, 0, 48 + sw, 14, c.goldD);
  r.tint(ellipse(48 + sw, 22, 30, 26, 0, Math.PI * 2, 18), aniLampA, 5);
  r.fill([[44 + sw, 14], [52 + sw, 14], [50 + sw, 22], [46 + sw, 22]], c.gold, c.goldD, 4);
  r.dot(48 + sw, 23, c.star);

  // The rug and cushions; Peer's purse spilling coins.
  r.fill([[0, 86], [160, 82], [160, 100], [0, 100]], c.rug, c.t1, 4);
  r.fill(ellipse(26, 84, 14, 5, 0, Math.PI * 2, 16), c.stripe, c.t2, 6);
  r.fill(ellipse(24, 78, 5, 4, 0, Math.PI * 2, 12), c.goldD);
  for (const [x, y] of [[30, 81], [33, 83], [36, 80], [18, 82]] as Pt[]) r.fill(rect(x, y, 2, 1), c.gold);

  // Anitra turns and sways: veil swirling, arms raised.
  const sway = wave(f, 1.1) * 3;
  const x = 82 + sway * 0.5;
  r.fill([[x - 3, 54], [x + 3, 54], [x + 12 + sway, 84], [x - 12 + sway, 84]], c.veil, c.veilD, 5);
  r.fill(rect(x - 3, 42, 6, 12), c.skin);
  r.fill(rect(x - 3, 47, 6, 3), c.veilD);
  r.fill(ellipse(x, 37, 3.5, 4, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(x, 35, 4, 3, Math.PI, Math.PI * 2, 10), c.hair);
  r.line(x + 3, 35, x + 6, 44, c.hair);
  thick(r, x - 3, 44, x - 10 - sway, 32, c.skin);
  thick(r, x + 2, 44, x + 9 - sway, 30, c.skin);
  r.stroke([[x - 10 - sway, 32], [x - 2, 22 + sway], [x + 9 - sway, 30]], c.veil, false);
  r.dot(x - 10 - sway, 34, c.gold);
  r.dot(x + 10 - sway, 32, c.gold);
}

// ---------------------------------------------------------------------------
// 20. Tales from the Vienna Woods: a zither on a garden table at the edge of
//     the woods, a bird singing in the branches
// ---------------------------------------------------------------------------

const vwA = palette({
  g0: "#1e3420",
  g1: "#2e4a2a",
  g2: "#4a6a36",
  leaf: "#7a9a48",
  sun: "#e8d890",
  sky: "#a8c4b0",
  trunk: "#3a2a1c",
  table: "#8a5a32",
  tableL: "#b07a44",
  zither: "#c08a4a",
  zitherD: "#6a4022",
  string: "#ece4c8",
  bird: "#5a4a3a",
  breast: "#d0703a",
  wine: "#c8c070",
  gold: "#e0c060",
});
const vwBackA = fracture(241, [[vwA.c.g0, vwA.c.g1], [vwA.c.g1, vwA.c.g2], [vwA.c.g2, vwA.c.leaf], [vwA.c.g1, vwA.c.sky]], 4);
const vwSunA = { [vwA.c.g0]: vwA.c.g1, [vwA.c.g1]: vwA.c.g2, [vwA.c.g2]: vwA.c.leaf, [vwA.c.leaf]: vwA.c.sun };

function renderViennaWoodsA(r: Raster, f: Frame) {
  const { c } = vwA;
  paintPlanes(r, vwBackA, f);
  r.tint([[60, -4], [100, -4], [130, 100], [40, 100]], vwSunA, 3);

  // Trunks of the beech wood.
  for (const [x, w] of [[14, 6], [44, 4], [118, 5], [146, 7]] as Pt[]) r.fill([[x, -4], [x + w, -4], [x + w + 1, 70], [x - 1, 70]], c.trunk, c.g0, 4);

  // A bird on a branch, its head bobbing as it sings (the flute's birdsong).
  r.line(124, 36, 92, 30, c.trunk);
  r.line(124, 37, 92, 31, c.trunk);
  const bob = f.still ? 0 : Math.max(0, wave(f, 2.2)) * 1.2;
  r.fill(ellipse(104, 25, 6, 4, 0, Math.PI * 2, 14), c.bird);
  r.fill(ellipse(102, 27, 3.5, 2.5, 0, Math.PI * 2, 10), c.breast);
  r.fill(ellipse(98, 21 - bob, 3, 3, 0, Math.PI * 2, 10), c.bird);
  r.dot(97, 20 - bob, c.sun);
  r.fill([[95, 21 - bob], [91, 20 - bob], [95, 22 - bob]], c.sun);
  r.fill([[109, 23], [116, 20], [114, 26]], c.bird);
  r.line(103, 29, 103, 31, c.trunk);
  if (!f.still && wave(f, 2.2) > 0.3) for (const [dx, dy] of [[-8, -5], [-11, -1], [-10, -9]] as Pt[]) r.dot(92 + dx, 21 + dy, c.sun);

  // The garden table, a glass of wine, and the zither lying ready.
  r.fill([[20, 70], [140, 66], [148, 76], [12, 80]], c.table, c.tableL, 4);
  for (const x of [20, 136]) r.fill(rect(x, 78, 4, 22), c.table);
  r.fill([[34, 71], [100, 67], [110, 79], [30, 85]], c.zither, c.zitherD, 3);
  r.stroke([[34, 71], [100, 67], [110, 79], [30, 85]], c.zitherD);
  r.fill(ellipse(72, 76, 5, 3, 0, Math.PI * 2, 12), c.zitherD);
  for (let k = 0; k < 9; k++) r.dot(37 + k * 0.4, 72 + k * 1.4, c.gold);
  // The strings tremble while it plays.
  for (let k = 0; k < 5; k++) {
    const v = f.still ? 0 : wave(f, 7, k) * 0.4;
    r.line(38, 73 + k * 2.4 + v, 102, 69 + k * 2.2 - v, c.string);
  }
  r.fill(rect(118, 58, 5, 9), c.wine, c.sun, 4);
  r.line(120, 67, 120, 70, c.string);
}

// ---------------------------------------------------------------------------
// 21. Piano Concerto No. 1: a concert grand on a gaslit stage, the horns'
//     bells raised behind it and great chords breaking over the keyboard
// ---------------------------------------------------------------------------

const tcA = palette({
  h0: "#1a0c10",
  h1: "#341420",
  h2: "#5a1e2a",
  curtain: "#8a1e26",
  curtainL: "#b2343a",
  gilt: "#d8a840",
  giltD: "#7a5a20",
  piano: "#08070a",
  pianoL: "#34303e",
  ivory: "#ece4cc",
  brass: "#e0b84a",
  brassD: "#9a7428",
  spark: "#fff0b0",
});
const tcBackA = fracture(251, [[tcA.c.h0, tcA.c.h1], [tcA.c.h1, tcA.c.h2], [tcA.c.h1, tcA.c.h0]], 4);
const tcStageA = { [tcA.c.h0]: tcA.c.h1, [tcA.c.h1]: tcA.c.h2, [tcA.c.h2]: tcA.c.curtain };

/** A french horn seen side-on: coiled tubing and a flared bell. */
function hornA(r: Raster, x: number, y: number) {
  const { c } = tcA;
  r.stroke(ellipse(x, y, 6, 6, 0, Math.PI * 2, 16), c.brass);
  r.stroke(ellipse(x, y, 4, 4, 0, Math.PI * 2, 12), c.brassD);
  r.fill([[x + 4, y - 2], [x + 12, y - 7], [x + 12, y + 3]], c.brass, c.brassD, 4);
}

function renderTchaikovskyA(r: Raster, f: Frame) {
  const { c } = tcA;
  paintPlanes(r, tcBackA, f);
  // Proscenium curtains, swagged with gilt tassels.
  r.fill([[-4, -4], [26, -4], [18, 40], [8, 92], [-4, 92]], c.curtain, c.curtainL, 4);
  r.fill([[164, -4], [134, -4], [142, 40], [152, 92], [164, 92]], c.curtain, c.curtainL, 4);
  r.fill(rect(-4, -4, 168, 8), c.curtainL, c.gilt, 3);
  r.dot(18, 40, c.gilt);
  r.dot(142, 40, c.gilt);
  r.tint(ellipse(80, 60, 52, 36, 0, Math.PI * 2, 22), tcStageA, 6);
  r.fill(rect(-4, 84, 168, 20), c.h2, c.giltD, 3);

  // Four horns at the back of the stage: they open the concerto.
  for (let k = 0; k < 4; k++) hornA(r, 34 + k * 14, 28 + (k % 2) * 3);

  // The concert grand, lid raised.
  r.fill(([[42, 58], [118, 58], [62, 26]] as Pt[]).map((p) => drift(p, f, 0.4)), c.pianoL, c.piano, 8);
  r.line(62, 26, 118, 58, c.pianoL);
  r.fill([[36, 58], [116, 58], [128, 64], [128, 74], [36, 74]], c.piano, c.pianoL, 2);
  r.fill(rect(30, 61, 14, 3), c.ivory);
  for (let x = 31; x < 44; x += 2) r.dot(x, 61, c.piano);
  for (const x of [40, 84, 122]) r.fill(rect(x, 74, 2, 12), c.piano);

  // The great opening chords: bursts of light rising from the keyboard in time.
  for (let k = 0; k < 4; k++) {
    const p = f.still ? 0.5 : (f.t * 0.25 + k / 4) % 1;
    const y = 58 - p * 34;
    const w = 3 + p * 10;
    if (p > 0.05) for (let i = 0; i < 3; i++) r.fill(rect(30 + i * 5 - w / 4, y - i * 2, 2, 2), p < 0.7 ? c.spark : c.gilt);
  }
}

// ---------------------------------------------------------------------------
// 22. Piano Concerto No. 2, Adagio: a piano by an open window at dawn, birches
//     and a still lake outside, a flute and clarinet resting on the lid
// ---------------------------------------------------------------------------

const rcA = palette({
  w0: "#2a2a3a",
  w1: "#3e3c52",
  w2: "#5a5470",
  sky: "#e8c8b0",
  skyL: "#f4e2c8",
  sun: "#fff2d0",
  lake: "#9ab0c4",
  lakeL: "#c8d4dc",
  far: "#6a7a8a",
  birch: "#f0ece4",
  bark: "#2a2622",
  leaf: "#b0b860",
  piano: "#14121a",
  pianoL: "#4a4658",
  silver: "#c8c8d0",
  reed: "#1e1a18",
});
const rcBackA = fracture(261, [[rcA.c.w0, rcA.c.w1], [rcA.c.w1, rcA.c.w2], [rcA.c.w1, rcA.c.w0]], 4);
const rcDawnA = fracture(263, [[rcA.c.sky, rcA.c.skyL], [rcA.c.skyL, rcA.c.sky]], 3, [86, 8, 146, 50]);
const rcLightA = { [rcA.c.w0]: rcA.c.w1, [rcA.c.w1]: rcA.c.w2, [rcA.c.w2]: rcA.c.far };

function renderRachmaninoffA(r: Raster, f: Frame) {
  const { c } = rcA;
  paintPlanes(r, rcBackA, f);
  r.tint([[86, 70], [146, 70], [120, 100], [30, 100]], rcLightA, 4);

  // The window: dawn over a lake, birches at the shore.
  r.fill(rect(82, 4, 68, 68), c.w2);
  paintPlanes(r, rcDawnA, f);
  const rise = f.still ? 0 : wave(f, 0.03) * 1.5;
  r.fill(ellipse(124, 48 + rise, 7, 7, Math.PI, Math.PI * 2, 16), c.sun);
  r.fill([[86, 50], [100, 44], [116, 48], [132, 42], [146, 47], [146, 52], [86, 52]], c.far);
  r.fill(rect(86, 52, 60, 16), c.lake, c.lakeL, 3);
  for (let k = 0; k < 4; k++) r.fill(rect(118 + wave(f, 0.5, k) * 2 - k, 54 + k * 3, 12 - k * 2, 1), c.sun);
  for (const [x, h] of [[92, 34], [98, 28], [138, 30]] as Pt[]) {
    r.fill(rect(x, 52 - h, 2, h), c.birch);
    for (let y = 54 - h; y < 52; y += 5) r.dot(x + ((y >> 2) & 1), y, c.bark);
    const s = wave(f, 0.4, x) * 1.2;
    r.fill(ellipse(x + 1 + s, 52 - h, 5, 4, 0, Math.PI * 2, 12), c.leaf, c.far, 4);
  }
  r.fill(rect(115, 8, 2, 60), c.w2);
  r.fill(rect(86, 36, 60, 2), c.w2);
  // The curtain stirs in the morning air.
  const blow = wave(f, 0.3) * 2;
  r.fill([[80, 2], [88, 2], [86 + blow, 40], [90 + blow, 74], [78, 74]], c.lakeL, c.w2, 6);

  // The piano, lid closed, the flute and clarinet laid across it.
  r.fill([[6, 62], [84, 60], [92, 66], [92, 76], [6, 78]], c.piano, c.pianoL, 2);
  r.fill(rect(6, 64, 14, 3), c.birch);
  for (let x = 7; x < 20; x += 2) r.dot(x, 64, c.piano);
  r.fill([[28, 58], [70, 55], [70, 56], [28, 59]], c.silver);
  for (let k = 0; k < 5; k++) r.dot(40 + k * 5, 57 - k * 0.3, c.pianoL);
  r.fill([[34, 61], [72, 58], [72, 60], [34, 63]], c.reed);
  r.fill([[72, 57], [76, 56], [76, 62], [72, 61]], c.reed);
  for (let k = 0; k < 4; k++) r.dot(44 + k * 6, 61 - k * 0.5, c.silver);
  for (const x of [12, 80]) r.fill(rect(x, 78, 3, 20), c.piano);
}

// ---------------------------------------------------------------------------
// 23. The Great Gate of Kiev: Hartmann's design, a great arched gate crowned
//     by a cupola shaped like a warrior's helmet, its bells ringing
// ---------------------------------------------------------------------------

const ggA = palette({
  s0: "#3a5a8a",
  s1: "#5a7aa8",
  s2: "#8aa4c8",
  cloud: "#e4e8ee",
  stone: "#e4d8c0",
  stoneD: "#b4a488",
  shade: "#7a6c58",
  brick: "#a84a32",
  gold: "#e8b840",
  goldD: "#9a7020",
  dome: "#3a6a4a",
  domeL: "#5a9a64",
  dark: "#1e1814",
  crowd: "#4a3a3a",
});
const ggSkyA = fracture(271, [[ggA.c.s0, ggA.c.s1], [ggA.c.s1, ggA.c.s2], [ggA.c.s2, ggA.c.cloud]], 4, [-8, -8, 168, 84]);

function bellA(r: Raster, x: number, y: number, a: number) {
  const { c } = ggA;
  r.fill(place([[-3, 0], [3, 0], [4, 5], [-4, 5]], x, y, a), c.gold, c.goldD, 4);
  const [[cx, cy]] = place([[0, 6]], x, y, a);
  r.dot(cx, cy, c.goldD);
}

function renderGreatGateA(r: Raster, f: Frame) {
  const { c } = ggA;
  paintPlanes(r, ggSkyA, f);

  // The bell tower beside the gate; its bells swing.
  r.fill(rect(118, 26, 22, 58), c.stone, c.stoneD, 4);
  r.fill([[116, 26], [142, 26], [129, 8]], c.brick);
  r.fill(rect(122, 34, 14, 14), c.dark);
  for (const [x, ph] of [[126, 0], [132, 1.3]] as Pt[]) bellA(r, x, 37, f.still ? 0 : wave(f, 1.4, ph) * 0.45);
  r.fill(rect(122, 56, 14, 3), c.brick);

  // The gate: a broad block of stone, a round arch, and the helmet-shaped cupola.
  r.fill(rect(28, 34, 76, 50), c.stone, c.stoneD, 3);
  r.fill(rect(28, 34, 76, 4), c.brick);
  r.fill(rect(28, 46, 76, 2), c.brick);
  r.fill([...ellipse(66, 62, 16, 16, Math.PI, Math.PI * 2, 16), [82, 84], [50, 84]], c.dark);
  r.fill([...ellipse(66, 62, 16, 16, Math.PI, Math.PI * 2, 16), [82, 84], [82, 62]], c.shade, c.dark, 8);
  for (const x of [36, 92]) r.fill(rect(x, 54, 5, 30), c.stoneD, c.shade, 4);
  // A drum and the helmet dome with its spike.
  r.fill(rect(52, 22, 28, 12), c.stone, c.stoneD, 5);
  for (let x = 55; x < 78; x += 6) r.fill(rect(x, 25, 2, 6), c.shade);
  r.fill([...ellipse(66, 22, 16, 14, Math.PI, Math.PI * 2, 18)], c.dome, c.domeL, 5);
  r.fill([[64, 9], [68, 9], [66, -2]], c.gold);
  r.fill(rect(50, 21, 32, 2), c.gold);

  // The crowd processing beneath the gate.
  r.fill(rect(-4, 84, 168, 20), c.stoneD, c.shade, 6);
  const step = f.still ? 0 : (f.t * 0.8) % 8;
  for (let x = -8; x < 168; x += 8) {
    const px = x + step;
    r.fill(rect(px, 82, 3, 7), c.crowd);
    r.dot(px + 1, 81, c.crowd);
  }
}

// ---------------------------------------------------------------------------
// 24. In the Steppes of Central Asia: a camel caravan crossing the endless
//     steppe under escort, horsemen riding alongside
// ---------------------------------------------------------------------------

const stpA = palette({
  sky: "#d8c49a",
  skyL: "#eadcb4",
  haze: "#b8a07a",
  sun: "#f6eccc",
  land: "#a8884e",
  landL: "#c4a466",
  landD: "#7a6034",
  camel: "#6a4a2a",
  camelL: "#8a6438",
  pack: "#8a2e2a",
  rider: "#2a2a34",
  white: "#e8e2d2",
  horse: "#3a2a20",
});
const stpSkyA = fracture(281, [[stpA.c.sky, stpA.c.skyL], [stpA.c.skyL, stpA.c.sky], [stpA.c.sky, stpA.c.haze]], 4, [-8, -8, 168, 56]);
const stpLandA = fracture(283, [[stpA.c.land, stpA.c.landL], [stpA.c.landL, stpA.c.land], [stpA.c.land, stpA.c.landD]], 4, [-8, 54, 168, 108]);

function camelA(r: Raster, x: number, y: number, step: number) {
  const { c } = stpA;
  r.fill([[x - 8, y], [x - 4, y - 7], [x - 1, y - 4], [x + 2, y - 8], [x + 6, y - 2], [x + 6, y + 2], [x - 8, y + 2]], c.camel, c.camelL, 4);
  r.fill([[x - 2, y - 7], [x + 2, y - 9], [x + 3, y - 5]], c.pack);
  thick(r, x + 5, y - 1, x + 9, y - 8, c.camel);
  r.fill([[x + 8, y - 10], [x + 13, y - 9], [x + 12, y - 7], [x + 9, y - 7]], c.camel);
  for (const [dx, ph] of [[-7, 0], [-4, 1], [3, 0], [5, 1]] as Pt[]) {
    const s = ph ? step : -step;
    r.line(x + dx, y + 2, x + dx + s, y + 9, c.camel);
  }
}

function riderA(r: Raster, x: number, y: number, step: number) {
  const { c } = stpA;
  r.fill([[x - 6, y], [x + 5, y], [x + 6, y + 4], [x - 6, y + 4]], c.horse);
  r.fill([[x + 4, y], [x + 8, y - 5], [x + 10, y - 4], [x + 7, y + 2]], c.horse);
  for (const [dx, s] of [[-5, step], [-3, -step], [3, step], [5, -step]] as Pt[]) r.line(x + dx, y + 4, x + dx + s, y + 9, c.horse);
  r.fill(rect(x - 2, y - 7, 4, 7), c.rider);
  r.fill(rect(x - 2, y - 10, 4, 3), c.white);
  r.line(x + 1, y - 9, x + 3, y - 17, c.rider);
}

function renderSteppesA(r: Raster, f: Frame) {
  const { c } = stpA;
  paintPlanes(r, stpSkyA, f);
  r.fill(ellipse(132, 26, 8, 8, 0, Math.PI * 2, 20), c.sun);
  paintPlanes(r, stpLandA, f);
  r.fill(rect(-4, 54, 168, 3), c.haze, c.landL, 6);

  // The caravan travels slowly across, from right to left, and away.
  const off = f.still ? 0 : (f.t * 1.2) % 200;
  const step = f.still ? 0 : wave(f, 2.4) * 1.5;
  for (let k = 0; k < 5; k++) {
    const x = ((150 - off + k * 22 + 400) % 200) - 20;
    camelA(r, x, 66 + k * 0.5, k % 2 ? step : -step);
  }
  // The escort rides alongside, in front.
  for (let k = 0; k < 2; k++) {
    const x = ((120 - off + k * 70 + 400) % 200) - 20;
    riderA(r, x, 80, k % 2 ? -step : step);
  }
}

// ---------------------------------------------------------------------------
// 25. Danse macabre: Death fiddling by a church clock at midnight while
//     skeletons dance among the graves
// ---------------------------------------------------------------------------

const dmA = palette({
  n0: "#0a0c16",
  n1: "#161a2c",
  n2: "#262c44",
  moon: "#e8e4cc",
  ground: "#1a2018",
  groundL: "#2a3424",
  stone: "#6a6a72",
  stoneD: "#3a3a44",
  bone: "#ece8dc",
  boneS: "#a8a49a",
  cloak: "#06060a",
  fiddle: "#8a3a1a",
  clock: "#d8c890",
  hand: "#1a1a22",
});
const dmSkyA = fracture(291, [[dmA.c.n0, dmA.c.n1], [dmA.c.n1, dmA.c.n2], [dmA.c.n1, dmA.c.n0]], 4, [-8, -8, 168, 74]);

function skeletonA(r: Raster, x: number, y: number, ph: number, f: Frame) {
  const { c } = dmA;
  const k = wave(f, 1.8, ph) * 3;
  const j = f.still ? 0 : Math.abs(wave(f, 1.8, ph)) * 2;
  y -= j;
  r.fill(ellipse(x, y, 2.5, 2.5, 0, Math.PI * 2, 10), c.bone);
  r.dot(x - 1, y, c.cloak);
  r.dot(x + 1, y, c.cloak);
  r.line(x, y + 3, x, y + 11, c.bone);
  for (let i = 0; i < 3; i++) r.line(x - 2, y + 5 + i * 2, x + 2, y + 5 + i * 2, c.boneS);
  r.line(x, y + 4, x - 5 - k, y + 1 - k, c.bone);
  r.line(x, y + 4, x + 5 - k, y + 1 + k, c.bone);
  r.line(x, y + 11, x - 3 + k, y + 18 + j, c.bone);
  r.line(x, y + 11, x + 3 + k, y + 18 + j, c.bone);
}

function renderDanseMacabreA(r: Raster, f: Frame) {
  const { c } = dmA;
  paintPlanes(r, dmSkyA, f);
  r.fill(ellipse(26, 18, 8, 8, 0, Math.PI * 2, 22), c.moon);
  r.fill(ellipse(29, 16, 7, 7, 0, Math.PI * 2, 18), c.n1, c.n2, 4);

  // The church tower and its clock at midnight.
  r.fill(rect(124, 4, 28, 72), c.stoneD, c.stone, 3);
  r.fill([[122, 4], [154, 4], [138, -8]], c.stoneD);
  r.fill(ellipse(138, 22, 9, 9, 0, Math.PI * 2, 20), c.clock);
  r.stroke(ellipse(138, 22, 9, 9, 0, Math.PI * 2, 20), c.hand);
  r.line(138, 22, 138, 15, c.hand);
  r.line(138, 22, 138, 16, c.hand);
  for (let i = 0; i < 12; i++) r.dot(138 + Math.cos((i / 12) * Math.PI * 2) * 7, 22 + Math.sin((i / 12) * Math.PI * 2) * 7, c.hand);
  r.fill([...ellipse(138, 50, 5, 5, Math.PI, Math.PI * 2, 8), [143, 62], [133, 62]], c.n0);

  // The graveyard.
  r.fill(([[-4, 72], [60, 68], [164, 74], [164, 104], [-4, 104]] as Pt[]).map((p) => drift(p, f, 0.5)), c.ground, c.groundL, 4);
  for (const [x, y, h] of [[10, 76, 10], [34, 80, 8], [108, 78, 9], [150, 84, 11]] as [number, number, number][]) {
    r.fill([...ellipse(x + 3, y, 3, 3, Math.PI, Math.PI * 2, 6), [x + 6, y + h], [x, y + h]], c.stone, c.stoneD, 5);
  }
  r.fill(rect(60, 70, 2, 12), c.stone);
  r.fill(rect(57, 73, 8, 2), c.stone);

  // Skeletons dance.
  skeletonA(r, 22, 64, 0, f);
  skeletonA(r, 46, 66, 1.4, f);
  skeletonA(r, 100, 66, 2.8, f);

  // Death, hooded, sawing at his fiddle.
  const bow = wave(f, 1.8) * 5;
  r.fill([[66, 40], [80, 40], [88, 84], [58, 84]], c.cloak);
  r.fill(ellipse(73, 36, 6, 7, 0, Math.PI * 2, 16), c.cloak);
  r.fill(ellipse(74, 37, 3, 3.5, 0, Math.PI * 2, 10), c.bone);
  r.dot(73, 36, c.cloak);
  r.dot(75, 36, c.cloak);
  r.fill(place([[-3, -4], [3, -4], [4, 4], [-4, 4]], 82, 46, 0.6), c.fiddle);
  r.line(80, 43, 74, 50, c.fiddle);
  r.line(70 + bow, 38, 94 + bow, 52, c.boneS);
  r.line(78, 46, 70 + bow * 0.6, 50, c.bone);
}

// ---------------------------------------------------------------------------
// 26. Jesu, Joy of Man's Desiring: a choir in a church gallery under organ pipes,
//     a ribbon of flowing triplets, and Bach's trumpet
// ---------------------------------------------------------------------------

const jjB = palette({
  c0: "#140f0c",
  c1: "#261b14",
  c2: "#3a2a1e",
  pipe: "#b7b2a4",
  pipeD: "#6e6a60",
  wood: "#6a4224",
  woodL: "#8c5c32",
  robe: "#2c3a5c",
  robeL: "#43567e",
  collar: "#ece4d0",
  skin: "#d8b896",
  note: "#f2e6c4",
  brass: "#d6a642",
  brassD: "#8e6a26",
});
const jjBack = fracture(301, [[jjB.c.c0, jjB.c.c1], [jjB.c.c1, jjB.c.c2], [jjB.c.c1, jjB.c.c0]], 4);
const jjPipes = [9, 6, 4, 3, 5, 8, 11, 13, 10, 7, 5, 4, 6, 9, 12, 14, 11, 8, 6, 5, 7, 10];

function renderJesuJoyB(r: Raster, f: Frame) {
  const { c } = jjB;
  paintPlanes(r, jjBack, f);

  // Organ pipes along the top, the longest in the middle of each tower.
  r.fill(rect(6, 34, 148, 4), c.wood, c.woodL, 4);
  jjPipes.forEach((h, i) => {
    const x = 8 + i * 6.6;
    const top = 6 + h;
    r.fill(rect(x, top, 4, 34 - top), c.pipe, c.pipeD, 5);
    r.fill(rect(x + 2, top, 2, 34 - top), c.pipeD, c.pipe, 3);
    r.fill([[x, 30], [x + 4, 30], [x + 2, 27]], c.c0);
  });

  // The ribbon of triplets, flowing left to right in groups of three.
  const run = f.still ? 0 : (f.t * 4) % 24;
  for (let g = -1; g < 7; g++) {
    const gx = 6 + g * 24 + run;
    const ys = [0, 1, 2].map((k) => 46 + Math.sin((gx + k * 7) * 0.06) * 5 - k * 1.5);
    [0, 1, 2].forEach((k) => {
      const x = gx + k * 7;
      r.fill(ellipse(x, ys[k], 2, 1.5, 0, Math.PI * 2, 8), c.note);
      r.line(x + 2, ys[k], x + 2, ys[k] - 6, c.note);
    });
    r.line(gx + 2, ys[0] - 6, gx + 16, ys[2] - 6, c.note);
  }

  // The choir in its gallery, singing; heads lift a little on each breath.
  for (let i = 0; i < 7; i++) {
    const x = 14 + i * 13;
    const lift = wave(f, 0.5, i * 0.9) * 0.6;
    r.fill([[x - 5, 70], [x - 4, 62], [x + 4, 62], [x + 5, 70]], i % 2 ? c.robe : c.robeL, c.robe, 4);
    r.fill([[x - 3, 62], [x + 3, 62], [x, 65]], c.collar);
    r.fill(ellipse(x, 58 + lift, 3, 3.4, 0, Math.PI * 2, 12), c.skin);
    r.dot(x, 60 + lift, c.c1);
  }
  r.fill(rect(4, 70, 98, 6), c.wood, c.woodL, 3);
  for (let x = 8; x < 100; x += 8) r.fill(rect(x, 76, 2, 14), c.wood);
  r.fill(rect(4, 88, 98, 3), c.wood, c.woodL, 3);

  // A natural trumpet resting on the rail, its bell catching the light.
  const shine = f.still ? 0 : Math.round(wave(f, 0.6) * 2);
  r.fill(rect(108, 82, 34, 2), c.brass);
  r.fill(rect(112, 88, 30, 2), c.brassD);
  r.stroke(ellipse(142, 86, 3, 3, -Math.PI / 2, Math.PI / 2, 8), c.brass, false);
  r.stroke(ellipse(112, 85, 2, 3, Math.PI / 2, Math.PI * 1.5, 6), c.brassD, false);
  r.fill([[142 + 0, 77], [154, 72], [154, 92], [142, 87]], c.brass, c.brassD, 4 + shine);
  r.fill(rect(104, 81, 4, 4), c.brassD);
}

// ---------------------------------------------------------------------------
// 27. Badinerie: a baroque flute, notes skipping off it, and a jester's mask
// ---------------------------------------------------------------------------

const badB = palette({
  s0: "#2e4a6a",
  s1: "#3e6088",
  s2: "#5a7ea4",
  gold: "#e2b850",
  goldD: "#a07c2c",
  box: "#d6b47c",
  boxD: "#a07c4c",
  ring: "#2a1c12",
  cream: "#f4ecd6",
  mask: "#c23a3a",
  maskD: "#7e2222",
  ink: "#141824",
});
const badBack = fracture(311, [[badB.c.s0, badB.c.s1], [badB.c.s1, badB.c.s2], [badB.c.s0, badB.c.s1]], 4);
const badHop = [0, 3, 1, 4, 2, 5, 3, 6, 4, 2, 5, 1];

function renderBadinerieB(r: Raster, f: Frame) {
  const { c } = badB;
  paintPlanes(r, badBack, f, c.s0);

  // A jester's half-mask, tilting playfully.
  const tip = wave(f, 0.7) * 0.15;
  const m = (pts: Pt[]) => place(pts, 30, 28, tip);
  r.fill(m([[-14, -6], [0, -9], [14, -6], [12, 4], [4, 8], [0, 4], [-4, 8], [-12, 4]]), c.mask, c.maskD, 4);
  r.fill(m(ellipse(-6, -1, 3, 2, 0, Math.PI * 2, 10)), c.ink);
  r.fill(m(ellipse(6, -1, 3, 2, 0, Math.PI * 2, 10)), c.ink);
  r.fill(m([[-14, -6], [-22, -16], [-10, -8]]), c.gold);
  r.fill(m([[14, -6], [22, -16], [10, -8]]), c.gold);
  r.dot(...(m([[-22, -16]])[0] as [number, number]), c.cream);
  r.dot(...(m([[22, -16]])[0] as [number, number]), c.cream);

  // The flute: boxwood in sections joined by dark rings, laid on a diagonal.
  const fl = (pts: Pt[]) => place(pts, 84, 62, -0.32);
  r.fill(fl(rect(-56, -3, 112, 6)), c.box, c.boxD, 4);
  r.fill(fl(rect(-56, 0, 112, 3)), c.boxD, c.box, 6);
  for (const x of [-56, -36, -6, 24, 52]) r.fill(fl(rect(x, -4, 4, 8)), c.ring);
  r.fill(fl(ellipse(-44, -1, 1.6, 1.2, 0, Math.PI * 2, 8)), c.ink);
  for (const x of [-16, -10, -4, 6, 12, 18]) r.fill(fl(ellipse(x, -1, 1.2, 1.2, 0, Math.PI * 2, 6)), c.ink);
  r.fill(fl(rect(34, -1, 3, 2)), c.gold);

  // The tune, skipping away from the flute's mouth fast and light.
  const run = f.still ? 0 : (f.t * 9) % 12;
  for (let i = 0; i < 12; i++) {
    const k = (i + run) % 12;
    const x = 64 + k * 7.5;
    const y = 36 - badHop[i] * 2.5 - k * 1.2;
    r.fill(ellipse(x, y, 1.8, 1.3, 0, Math.PI * 2, 8), c.cream);
    r.line(x + 2, y, x + 2, y - 5, c.cream);
    if (i % 2 === 0) r.line(x + 2, y - 5, x + 4, y - 3, c.cream);
  }
}

// ---------------------------------------------------------------------------
// 28. The Harmonious Blacksmith: a forge, a hammer on the anvil, rain at the door
// ---------------------------------------------------------------------------

const bsB = palette({
  f0: "#120c0a",
  f1: "#24160f",
  f2: "#3a2316",
  glow: "#6a3418",
  fire: "#e86a24",
  fireL: "#ffb44a",
  spark: "#fff0a0",
  iron: "#4a4c54",
  ironL: "#7a7e88",
  wood: "#5a3a22",
  rain: "#7aa0c4",
  night: "#1a2638",
  nightL: "#2a3a54",
});
const bsBack = fracture(321, [[bsB.c.f0, bsB.c.f1], [bsB.c.f1, bsB.c.f2], [bsB.c.f1, bsB.c.f0]], 4);
const bsDoor = fracture(327, [[bsB.c.night, bsB.c.nightL], [bsB.c.nightL, bsB.c.night]], 3, [8, 18, 40, 92]);
const forgeLight = { [bsB.c.f0]: bsB.c.f1, [bsB.c.f1]: bsB.c.f2, [bsB.c.f2]: bsB.c.glow, [bsB.c.iron]: bsB.c.ironL };

function renderBlacksmithB(r: Raster, f: Frame) {
  const { c } = bsB;
  paintPlanes(r, bsBack, f);

  // The open doorway, rain slanting past it.
  r.fill(rect(5, 15, 38, 80), c.wood);
  paintPlanes(r, bsDoor, f);
  for (let k = 0; k < 16; k++) {
    const x = 10 + ((k * 7) % 28);
    const y = f.still ? 20 + ((k * 11) % 66) : 18 + ((f.t * 40 + k * 17) % 72);
    r.line(x, y, x - 1, y + 3, c.rain);
  }

  // The hearth, its fire breathing.
  const glowR = 26 + (f.still ? 0 : wave(f, 1.1) * 2);
  r.tint(ellipse(136, 46, glowR, glowR * 0.9, 0, Math.PI * 2, 20), forgeLight, 6);
  r.fill([[116, 30], [156, 30], [152, 60], [120, 60]], c.iron, c.f1, 6);
  r.fill(ellipse(136, 52, 12, 6, Math.PI, Math.PI * 2, 12), c.fire);
  const lick = f.still ? 0 : wave(f, 2.6) * 2;
  r.fill([[128, 52], [133, 40 + lick], [137, 46], [141, 38 - lick], [145, 52]], c.fire, c.fireL, 6);
  r.fill(rect(130, 6, 12, 24), c.f2, c.iron, 3);

  // The anvil, and the hammer rising and falling on it.
  r.fill([[70, 66], [114, 66], [108, 72], [76, 72]], c.iron, c.ironL, 3);
  r.fill([[62, 64], [70, 64], [70, 68]], c.iron);
  r.fill([[80, 72], [104, 72], [100, 80], [84, 80]], c.iron);
  r.fill([[78, 80], [106, 80], [110, 90], [74, 90]], c.wood);
  r.fill(rect(84, 63, 18, 3), c.fire, c.fireL, 6);
  const beat = f.still ? 1 : (f.t * 0.9) % 1;
  const lift = beat < 0.2 ? beat / 0.2 : 1 - (beat - 0.2) / 0.8;
  const a = -0.2 - (1 - lift) * 0.9;
  const hd = place([[0, 0]], 120, 58, a)[0];
  const [hx, hy] = place([[-26, 0]], 120, 58, a)[0];
  thick(r, hd[0], hd[1], hx, hy, c.wood);
  r.fill(place(rect(-32, -3, 8, 6), 120, 58, a), c.ironL, c.iron, 4);
  if (beat < 0.12 && !f.still) {
    for (let k = 0; k < 7; k++) r.dot(92 + Math.cos(k) * (4 + k * 2), 60 - Math.abs(Math.sin(k * 1.7)) * (3 + k), c.spark);
  }
}

// ---------------------------------------------------------------------------
// 29. Mandolin Concerto: a bowl-backed mandolin before the Venice lagoon at sunset
// ---------------------------------------------------------------------------

const manB = palette({
  s0: "#4a2a48",
  s1: "#a04a4a",
  s2: "#e08a52",
  s3: "#f4c47a",
  sea: "#3a4a6a",
  seaL: "#5a6a8a",
  tower: "#2a1a24",
  towerL: "#4a2e3a",
  body: "#8a4a1e",
  bodyL: "#b46a2c",
  bodyD: "#552a10",
  top: "#e8cc94",
  ebony: "#1a100a",
  string: "#f2ecd8",
  pearl: "#e4e0d4",
});
const manSea = fracture(331, [[manB.c.sea, manB.c.seaL], [manB.c.seaL, manB.c.sea], [manB.c.sea, manB.c.s1]], 3, [-8, 60, 168, 108]);
const manSky = [manB.c.s0, manB.c.s1, manB.c.s2, manB.c.s3];

function renderMandolinB(r: Raster, f: Frame) {
  const { c } = manB;
  for (let i = 0; i < 4; i++) r.fill(rect(0, i * 15, ART_W, 16), manSky[i], manSky[Math.min(3, i + 1)], 5);
  r.fill(ellipse(70, 60, 9, 9, Math.PI, Math.PI * 2, 14), c.s3, c.pearl, 6);
  paintPlanes(r, manSea, f);
  for (let k = 0; k < 6; k++) {
    const s = wave(f, 0.6, k) * 2;
    r.fill(rect(62 - k + s, 64 + k * 4, 16 + k * 2, 1), c.s3);
  }

  // The campanile of San Marco and the low line of the city across the water.
  r.fill([[0, 58], [12, 54], [56, 56], [60, 60], [0, 60]], c.tower);
  r.fill(rect(20, 14, 10, 46), c.tower, c.towerL, 3);
  r.fill(rect(19, 12, 12, 4), c.towerL);
  r.fill(rect(22, 16, 6, 6), c.s1);
  r.fill([[19, 12], [31, 12], [25, 2]], c.tower);
  r.fill([[40, 56], [44, 48], [48, 56]], c.tower);

  // The mandolin, tilted, its bowl split into ribs of light and shadow.
  const at = (pts: Pt[]) => place(pts, 110, 62, 0.6);
  r.fill(at(ellipse(0, 10, 18, 22, 0, Math.PI * 2, 28)), c.body, c.bodyL, 4);
  r.fill(at(ellipse(0, 10, 18, 22, -Math.PI / 2, Math.PI / 2, 14)), c.bodyD, c.body, 6);
  r.fill(at(ellipse(0, 6, 13, 16, 0, Math.PI * 2, 24)), c.top);
  r.fill(at(ellipse(0, 0, 4, 4, 0, Math.PI * 2, 12)), c.ebony);
  r.stroke(at(ellipse(0, 0, 5, 5, 0, Math.PI * 2, 12)), c.pearl);
  r.fill(at([[-3, -14], [3, -14], [2, -46], [-2, -46]]), c.ebony);
  r.fill(at([[-4, -46], [4, -46], [3, -56], [-3, -56]]), c.bodyD);
  r.fill(at(rect(-5, 14, 10, 2)), c.ebony);
  const buzz = f.still ? 0 : wave(f, 9) * 0.5;
  for (let k = 0; k < 4; k++) {
    const x = -1.5 + k;
    const [[x0, y0], [x1, y1]] = at([[x, -46], [x + (k === 1 || k === 2 ? buzz : 0), 15]]);
    r.line(x0, y0, x1, y1, c.string);
  }
}

// ---------------------------------------------------------------------------
// 30. Spring: birds over a meadow, a stream, and a thunderstorm passing over
// ---------------------------------------------------------------------------

const spgB = palette({
  sky: "#7ab4dc",
  skyL: "#a4d0ec",
  cloud: "#3a4458",
  cloudL: "#5a6478",
  bolt: "#fff6b0",
  grass: "#4a8a3a",
  grassL: "#6aaa4a",
  grassD: "#2e5e28",
  water: "#4a8ac4",
  waterL: "#9ccaee",
  bird: "#1c1c24",
  bloom: "#f4e04a",
  bloomP: "#e47aa4",
});
const spgSky = fracture(341, [[spgB.c.sky, spgB.c.skyL], [spgB.c.skyL, spgB.c.sky]], 3, [-8, -8, 168, 64]);
const spgField = fracture(347, [[spgB.c.grass, spgB.c.grassL], [spgB.c.grassL, spgB.c.grass], [spgB.c.grass, spgB.c.grassD]], 4, [-8, 54, 168, 108]);
const spgBirds: Pt[] = [[30, 22], [46, 14], [58, 28], [40, 34], [70, 18]];
const spgFlowers: Pt[] = [[12, 70], [24, 88], [44, 74], [100, 92], [118, 72], [146, 86], [62, 96], [140, 66]];

function renderSpringB(r: Raster, f: Frame) {
  const { c } = spgB;
  paintPlanes(r, spgSky, f);

  // The storm on the right: dark planes and a bolt that flashes now and then.
  r.fill(([[100, 6], [130, 0], [164, 4], [164, 40], [136, 34], [112, 30], [96, 20]] as Pt[]).map((p) => drift(p, f, 0.8)), c.cloud, c.cloudL, 4);
  r.fill([[110, 22], [140, 12], [164, 20], [164, 30], [124, 30]], c.cloudL, c.cloud, 6);
  if (f.still || wave(f, 0.5) > 0.85) {
    r.stroke([[134, 32], [128, 42], [134, 44], [126, 58]], c.bolt, false);
    r.stroke([[135, 32], [129, 42], [135, 44], [127, 58]], c.bolt, false);
  }

  paintPlanes(r, spgField, f);

  // The stream, winding forward, its ripples catching the light.
  r.fill([[70, 56], [80, 56], [96, 72], [84, 84], [104, 100], [60, 100], [72, 84], [64, 70]], c.water, c.waterL, 3);
  for (let k = 0; k < 6; k++) {
    const p = f.still ? k / 6 : (f.t * 0.15 + k / 6) % 1;
    const y = 58 + p * 40;
    const x = 72 + Math.sin(y * 0.15) * 6 + p * 6;
    r.fill(rect(x, y, 3, 1), c.waterL);
  }

  for (const [x, y] of spgFlowers) {
    r.dot(x, y, c.bloom);
    r.dot(x + 1, y + 1, c.bloomP);
  }

  // The birds, wheeling and dipping.
  spgBirds.forEach(([x, y], i) => {
    const bx = x + wave(f, 0.3, i * 2) * 6;
    const by = y + wave(f, 0.5, i) * 3;
    const flap = wave(f, 3 + i * 0.4, i) > 0 ? -2 : 1;
    r.stroke([[bx - 4, by + flap], [bx, by + 1], [bx + 4, by + flap]], c.bird, false);
  });
}

// ---------------------------------------------------------------------------
// 31. Albinoni's Adagio: an oboe on a stack of paper, a Venetian window at dusk
// ---------------------------------------------------------------------------

const albB = palette({
  w0: "#1c1620",
  w1: "#2c2230",
  w2: "#3e3040",
  dusk: "#6a4a7a",
  duskL: "#c2788a",
  sea: "#344a6a",
  stone: "#a89880",
  table: "#4a2c1c",
  tableL: "#6a4428",
  paper: "#ece0c4",
  paperS: "#b8a888",
  oboe: "#2a1810",
  oboeL: "#9a6a42",
  silver: "#d4d8e0",
});
const albBack = fracture(351, [[albB.c.w0, albB.c.w1], [albB.c.w1, albB.c.w2], [albB.c.w1, albB.c.w0]], 4);
const albView = fracture(357, [[albB.c.dusk, albB.c.duskL], [albB.c.duskL, albB.c.dusk]], 3, [108, 8, 142, 48]);
const albArch: Pt[] = [...ellipse(125, 22, 17, 14, Math.PI, Math.PI * 2, 14), [142, 58], [108, 58]];
const albLight = { [albB.c.w0]: albB.c.w1, [albB.c.w1]: albB.c.w2, [albB.c.table]: albB.c.tableL };

function renderAlbinoniB(r: Raster, f: Frame) {
  const { c } = albB;
  paintPlanes(r, albBack, f);
  r.tint([[108, 58], [142, 58], [150, 100], [60, 100]], albLight, 5);

  // The arched window: a dusk sky over the lagoon.
  r.fill(ellipse(125, 22, 20, 17, Math.PI, Math.PI * 2, 14).concat([[145, 60], [105, 60]] as Pt[]), c.stone);
  paintPlanes(r, albView.map((p) => ({ ...p, pts: clipConvex(p.pts, albArch) })), f);
  r.fill(clipConvex(rect(108, 46, 34, 12), albArch), c.sea);
  for (let k = 0; k < 3; k++) r.fill(rect(116 + k * 4 + wave(f, 0.4, k), 49 + k * 3, 8, 1), c.duskL);
  r.fill(rect(124, 10, 2, 48), c.stone);

  // The table and a tall stack of paper, the score on top.
  r.fill([[0, 70], [160, 64], [160, 100], [0, 100]], c.table, c.tableL, 3);
  for (let k = 0; k < 6; k++) r.fill([[18, 84 - k * 2], [56, 82 - k * 2], [58, 84 - k * 2], [20, 86 - k * 2]], k % 2 ? c.paper : c.paperS);
  const sheet = ([[16, 64], [58, 62], [60, 72], [18, 74]] as Pt[]).map((p) => drift(p, f, 0.4));
  r.fill(sheet, c.paper);
  for (let k = 0; k < 4; k++) r.line(20, 66 + k * 2, 56, 64 + k * 2, c.paperS);

  // The oboe lies across the table, its keys glinting slowly.
  const at = (pts: Pt[]) => place(pts, 98, 80, -0.18);
  r.fill(at([[-34, -3], [30, -4], [30, 3], [-34, 2]]), c.oboe, c.oboeL, 4);
  r.line(...(at([[-34, -3]])[0] as [number, number]), ...(at([[30, -4]])[0] as [number, number]), c.oboeL);
  r.fill(at([[30, -3], [40, -6], [40, 6], [30, 3]]), c.oboe, c.oboeL, 5);
  r.fill(at(rect(-40, -1, 6, 2)), c.paperS);
  r.fill(at(rect(-4, -3, 3, 6)), c.silver);
  const glint = f.still ? -1 : Math.floor(f.t * 0.8) % 6;
  for (let k = 0; k < 6; k++) {
    const [[x, y]] = at([[-26 + k * 9, -1]]);
    r.dot(x, y, k === glint ? c.paper : c.silver);
  }
}

// ---------------------------------------------------------------------------
// 32. Eine kleine Nachtmusik: five players on a Viennese terrace at night,
//     a lantern, and a rocket climbing like the opening phrase
// ---------------------------------------------------------------------------

const nmB = palette({
  n0: "#0a0e22",
  n1: "#141c3a",
  n2: "#22305a",
  star: "#f4ecc0",
  rocket: "#ffd06a",
  rocketL: "#ff8a4a",
  hedge: "#0c1a14",
  hedgeL: "#1a3424",
  stone: "#8a8aa0",
  stoneD: "#4a4c64",
  sil: "#06070e",
  lamp: "#ffcc66",
  glow: "#3a3a50",
});
const nmSky = fracture(361, [[nmB.c.n0, nmB.c.n1], [nmB.c.n1, nmB.c.n2], [nmB.c.n1, nmB.c.n0]], 4, [-8, -8, 168, 70]);
const nmStars: Pt[] = [[12, 10], [46, 6], [70, 22], [96, 8], [150, 14], [84, 34], [20, 40], [140, 44]];
const nmLight = { [nmB.c.n0]: nmB.c.n1, [nmB.c.n1]: nmB.c.n2, [nmB.c.n2]: nmB.c.glow, [nmB.c.stoneD]: nmB.c.stone };

/** A seated string player in silhouette; `big` for the cello and bass. */
function playerB(r: Raster, f: Frame, x: number, big: number, phase: number) {
  const { c } = nmB;
  const bow = wave(f, 1.2, phase) * 3;
  r.fill(ellipse(x, 52 - big * 4, 3, 3.4, 0, Math.PI * 2, 12), c.sil);
  r.fill([[x - 5, 56 - big * 4], [x + 5, 56 - big * 4], [x + 6, 74], [x - 6, 74]], c.sil);
  r.fill(rect(x - 6, 74, 12, 2), c.sil);
  r.line(x - 4, 76, x - 5, 84, c.sil);
  r.line(x + 4, 76, x + 5, 84, c.sil);
  if (big) {
    r.fill(ellipse(x + 8, 70, 4 + big, 8 + big * 2, 0, Math.PI * 2, 14), c.sil);
    r.line(x + 8, 70, x + 8, 48 - big * 6, c.sil);
    r.line(x - 2 + bow, 66, x + 18 + bow, 72, c.stone);
  } else {
    r.fill(ellipse(x + 4, 55, 5, 2.5, -0.3, Math.PI * 2 - 0.3, 10), c.sil);
    r.line(x - 6 + bow, 50, x + 16 + bow, 60, c.stone);
  }
}

function renderNachtmusikB(r: Raster, f: Frame) {
  const { c } = nmB;
  paintPlanes(r, nmSky, f);
  nmStars.forEach(([x, y], i) => {
    if (f.still || wave(f, 0.7, i * 1.3) > -0.4) r.dot(x, y, c.star);
  });

  // The rocket climbs, trailing sparks, bursts, and begins again.
  const p = f.still ? 0.6 : (f.t * 0.12) % 1;
  const ry = 64 - p * 56;
  if (p < 0.8) {
    for (let k = 1; k < 8; k++) r.dot(128 + Math.sin(k) * 0.6, ry + k * 3, k < 3 ? c.rocket : c.rocketL);
    r.fill([[127, ry - 2], [130, ry - 2], [128.5, ry - 5]], c.rocket);
  } else {
    const s = (p - 0.8) * 60;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      r.dot(128 + Math.cos(a) * s, ry + Math.sin(a) * s, k % 2 ? c.rocket : c.star);
    }
  }

  // Hedges and the terrace.
  r.fill([[0, 60], [30, 54], [70, 58], [110, 54], [160, 60], [160, 80], [0, 80]], c.hedge, c.hedgeL, 3);
  r.fill(rect(0, 80, 160, 20), c.stoneD, c.stone, 4);
  r.line(0, 80, 160, 80, c.stone);

  // The lantern on its post lights the players.
  const sway = wave(f, 0.6) * 1;
  r.tint(ellipse(36, 60, 40, 30, 0, Math.PI * 2, 20), nmLight, 5);
  r.line(26, 30, 26, 88, c.sil);
  r.line(26, 30, 36, 30, c.sil);
  r.line(36, 30, 36 + sway, 34, c.sil);
  r.fill(rect(33 + sway, 34, 6, 8), c.lamp);
  r.fill([[32 + sway, 34], [40 + sway, 34], [36 + sway, 31]], c.sil);

  // Two violins, a viola, a cello and a double bass.
  playerB(r, f, 52, 0, 0);
  playerB(r, f, 70, 0, 0.4);
  playerB(r, f, 88, 0, 0.8);
  playerB(r, f, 106, 1, 1.2);
  playerB(r, f, 126, 2, 1.6);
}

// ---------------------------------------------------------------------------
// 33. The Magic Flute: a stage with three temples, the Queen of the Night's
//     crescent, and the golden flute
// ---------------------------------------------------------------------------

const mfB = palette({
  k0: "#0c0a1c",
  k1: "#1a1634",
  k2: "#2a2450",
  star: "#f4eec8",
  moon: "#e8e4f4",
  stone: "#c2b496",
  stoneD: "#8a7a5e",
  door: "#2a1e14",
  curtain: "#8a1c24",
  curtainL: "#b0303a",
  gilt: "#d8b04a",
  giltL: "#fae08a",
  boards: "#4a2e1a",
  boardsL: "#6a4428",
});
const mfSky = fracture(371, [[mfB.c.k0, mfB.c.k1], [mfB.c.k1, mfB.c.k2], [mfB.c.k1, mfB.c.k0]], 4, [16, -8, 144, 72]);
const mfStars: Pt[] = [[30, 10], [52, 18], [72, 6], [96, 14], [112, 26], [40, 30], [118, 8]];

/** A temple front: pediment, columns and a dark doorway. */
function templeB(r: Raster, x: number, w: number, top: number) {
  const { c } = mfB;
  r.fill([[x - 2, top + 6], [x + w / 2, top], [x + w + 2, top + 6]], c.stone, c.stoneD, 4);
  r.fill(rect(x, top + 6, w, 2), c.stoneD);
  for (let k = 0; k < 4; k++) r.fill(rect(x + 1 + k * ((w - 4) / 3), top + 8, 2, 66 - top - 8), c.stone, c.stoneD, 3);
  r.fill(rect(x + w / 2 - 3, top + 14, 6, 66 - top - 14), c.door);
  r.fill(rect(x - 2, 66, w + 4, 2), c.stoneD);
}

function renderMagicFluteB(r: Raster, f: Frame) {
  const { c } = mfB;
  paintPlanes(r, mfSky, f);
  mfStars.forEach(([x, y], i) => {
    if (f.still || wave(f, 0.8, i * 2.1) > -0.3) r.dot(x, y, c.star);
  });
  r.fill(ellipse(124, 18, 7, 7, 0, Math.PI * 2, 18), c.moon);
  r.fill(ellipse(127, 16, 6, 6, 0, Math.PI * 2, 18), c.k1, c.k2, 5);

  // Three temples: Reason, Wisdom (the tallest, in the middle) and Nature.
  templeB(r, 30, 22, 40);
  templeB(r, 66, 28, 30);
  templeB(r, 108, 22, 40);

  // The stage floor.
  r.fill([[16, 68], [144, 68], [160, 100], [0, 100]], c.boards, c.boardsL, 3);
  for (let x = 0; x <= 160; x += 16) r.line(80 + (x - 80) * 0.8, 68, x, 100, c.k0);

  // The magic flute floats over the stage, sparkling.
  const bob = wave(f, 0.6) * 1.5;
  r.fill([[58, 82 + bob], [102, 76 + bob], [103, 79 + bob], [59, 85 + bob]], c.gilt, c.giltL, 5);
  for (let k = 0; k < 5; k++) r.dot(70 + k * 6, 82 - k * 0.9 + bob, c.door);
  const tw = f.still ? 0 : Math.floor(f.t * 2) % 4;
  ([[56, 76], [106, 72], [80, 70], [92, 88]] as Pt[]).forEach(([x, y], i) => {
    if (i !== tw) {
      r.dot(x, y + bob, c.giltL);
      r.dot(x - 1, y + bob, c.gilt);
      r.dot(x + 1, y + bob, c.gilt);
    }
  });

  // The proscenium: red curtains drawn back and a gilt border.
  r.fill([[0, 0], [18, 0], [16, 30], [22, 100], [0, 100]], c.curtain, c.curtainL, 5);
  r.fill([[160, 0], [142, 0], [144, 30], [138, 100], [160, 100]], c.curtain, c.curtainL, 5);
  for (const x of [4, 9, 14]) r.line(x, 0, x + 2, 100, c.curtainL);
  for (const x of [146, 151, 156]) r.line(x, 0, x - 2, 100, c.curtainL);
  r.fill(rect(0, 0, 160, 4), c.gilt, c.giltL, 4);
}

// ---------------------------------------------------------------------------
// 34. Pathétique: the boy Moscheles copying the sonata in a library by lamplight
// ---------------------------------------------------------------------------

const patB = palette({
  l0: "#120e0c",
  l1: "#221a14",
  l2: "#34281e",
  glow: "#5a4228",
  shelf: "#4a2e1a",
  shelfL: "#6a4428",
  red: "#8a2a24",
  green: "#2e5a3a",
  blue: "#2c3e6a",
  ochre: "#b0843a",
  paper: "#ece0c4",
  paperS: "#b0a080",
  ink: "#141012",
  skin: "#dcb894",
  coat: "#3a4a6a",
  lamp: "#ffd27a",
});
const patBack = fracture(381, [[patB.c.l0, patB.c.l1], [patB.c.l1, patB.c.l2], [patB.c.l1, patB.c.l0]], 4);
const patLight = { [patB.c.l0]: patB.c.l1, [patB.c.l1]: patB.c.l2, [patB.c.l2]: patB.c.glow, [patB.c.shelf]: patB.c.shelfL };
const patSpines = [patB.c.red, patB.c.green, patB.c.blue, patB.c.ochre, patB.c.red, patB.c.blue, patB.c.green];

function renderPathetiqueB(r: Raster, f: Frame) {
  const { c } = patB;
  paintPlanes(r, patBack, f);

  // Bookshelves filling the right of the room.
  r.fill(rect(100, 0, 60, 74), c.shelf);
  for (let row = 0; row < 4; row++) {
    const y = 4 + row * 18;
    for (let x = 103, k = row * 3; x < 156; k++) {
      const w = 3 + ((k * 5) % 3);
      const h = 12 + ((k * 7) % 4);
      r.fill(rect(x, y + 15 - h, w, h), patSpines[k % patSpines.length]);
      r.dot(x + 1, y + 17 - h, c.paperS);
      x += w + 1;
    }
    r.fill(rect(100, y + 15, 60, 3), c.shelfL);
  }

  // The lamp and its pool of light.
  const flick = f.still ? 0 : wave(f, 2.2) * 2;
  r.tint(ellipse(66, 60, 44 + flick, 34 + flick, 0, Math.PI * 2, 24), patLight, 6);
  r.fill([[40, 46], [52, 46], [49, 54], [43, 54]], c.ochre);
  r.fill(rect(44, 54, 4, 10), c.ochre);
  r.fill(ellipse(46, 50, 3, 3, 0, Math.PI * 2, 10), c.lamp);

  // The desk.
  r.fill([[10, 64], [130, 64], [136, 72], [4, 72]], c.shelfL, c.shelf, 3);
  r.fill(rect(10, 72, 4, 24), c.shelf);
  r.fill(rect(124, 72, 4, 24), c.shelf);

  // The library's printed copy, propped up, and the boy's own page.
  r.fill([[56, 44], [78, 42], [80, 62], [58, 64]], c.paper, c.paperS, 2);
  for (let k = 0; k < 5; k++) r.line(59, 48 + k * 3, 77, 46 + k * 3, c.paperS);
  r.fill([[86, 64], [116, 64], [118, 70], [84, 70]], c.paper);
  const done = f.still ? 5 : Math.floor((f.t * 0.6) % 6);
  for (let k = 0; k < done; k++) r.dot(90 + k * 4, 66 + (k % 2), c.ink);

  // Moscheles, ten years old, bent over the page with his pen.
  const scr = wave(f, 3) * 0.6;
  r.fill([[94, 44], [106, 44], [110, 64], [90, 64]], c.coat);
  r.fill(ellipse(100, 39, 4, 4.5, 0, Math.PI * 2, 14), c.skin);
  r.fill(ellipse(100, 37, 5, 4, Math.PI, Math.PI * 2, 10), c.l2);
  r.line(94, 50, 96 + scr, 63, c.coat);
  r.line(96 + scr, 63, 99 + scr, 58, c.ink);
}

// ---------------------------------------------------------------------------
// 35. Symphony No. 5: a door, four blows of the opening rhythm, and a
//     yellowhammer on a bare branch
// ---------------------------------------------------------------------------

const fifB = palette({
  d0: "#100c10",
  d1: "#201820",
  d2: "#322634",
  storm: "#4a3a52",
  door: "#5a3418",
  doorL: "#7a4a24",
  iron: "#8a8a94",
  bar: "#e8dcc0",
  hit: "#ff6a3a",
  branch: "#2a1c14",
  yellow: "#f2cc2a",
  rust: "#a0602a",
  ink: "#0a0808",
});
const fifBack = fracture(391, [[fifB.c.d0, fifB.c.d1], [fifB.c.d1, fifB.c.d2], [fifB.c.d2, fifB.c.storm]], 4);
const FIF_BARS: [number, number][] = [[64, 6], [74, 6], [84, 6], [94, 22]];

function renderFifthB(r: Raster, f: Frame) {
  const { c } = fifB;
  paintPlanes(r, fifBack, f);

  // The heavy door, its knocker swinging on each blow.
  const step = f.still ? -1 : Math.floor(f.t * 2.4) % 6;
  r.fill(rect(10, 16, 42, 80), c.ink);
  r.fill(rect(13, 19, 36, 77), c.door, c.doorL, 3);
  for (const y of [30, 60, 86]) r.fill(rect(13, y, 36, 3), c.iron, c.ink, 6);
  r.fill(ellipse(40, 52, 4, 4, 0, Math.PI * 2, 12), c.iron);
  const swing = step >= 0 && step < 4 ? 2 : 0;
  r.stroke(ellipse(40, 58 - swing, 4, 5, 0, Math.PI, 10), c.iron, false);

  // Short, short, short, long: the bars light one by one.
  FIF_BARS.forEach(([x, w], i) => {
    r.fill(rect(x, 34, w, 10), i === step ? c.hit : c.bar);
    r.fill(rect(x, 44, w, 2), c.storm);
  });
  r.line(62, 50, 118, 50, c.storm);

  // A bare branch, and a yellowhammer singing on it.
  r.fill([[160, 68], [124, 72], [112, 70], [124, 69], [160, 64]], c.branch);
  r.line(130, 70, 122, 60, c.branch);
  r.line(144, 67, 150, 58, c.branch);
  const hop = wave(f, 0.9) > 0.7 ? -1 : 0;
  const bx = 138;
  const by = 62 + hop;
  r.fill(ellipse(bx, by, 6, 4, 0, Math.PI * 2, 14), c.yellow, c.rust, 4);
  r.fill(ellipse(bx - 5, by - 3, 3, 3, 0, Math.PI * 2, 10), c.yellow);
  r.fill([[bx + 5, by - 1], [bx + 12, by + 2], [bx + 5, by + 2]], c.rust);
  r.fill([[bx - 8, by - 3], [bx - 11, by - 2], [bx - 8, by - 1]], c.iron);
  r.dot(bx - 6, by - 4, c.ink);
  if (!f.still && wave(f, 0.9) > 0.7) {
    r.dot(bx - 14, by - 6, c.bar);
    r.dot(bx - 17, by - 8, c.bar);
  }
}

// ---------------------------------------------------------------------------
// 36. Pastoral Symphony: arriving in the countryside, a brook, a cottage, birds
// ---------------------------------------------------------------------------

const pasC = palette({
  s0: "#8fb6d6",
  s1: "#b6d2e6",
  cloud: "#eef2ea",
  hill: "#5f8a3c",
  hillL: "#82a94e",
  hillD: "#3e6430",
  field: "#c9b45a",
  brook: "#5a8fc0",
  brookL: "#a8cbe6",
  wall: "#e6dcc4",
  roof: "#9a4a2e",
  tree: "#2e4a26",
  trunk: "#4a3222",
  bird: "#2a2a2e",
});
const pasSkyC = fracture(401, [[pasC.c.s0, pasC.c.s1], [pasC.c.s1, pasC.c.s0], [pasC.c.s1, pasC.c.cloud]], 4, [-8, -8, 168, 52]);
const pasFieldsC = fracture(403, [[pasC.c.hill, pasC.c.hillL], [pasC.c.hillL, pasC.c.field], [pasC.c.hill, pasC.c.hillD]], 4, [-8, 50, 168, 108]);

function renderPastoralC(r: Raster, f: Frame) {
  const { c } = pasC;
  paintPlanes(r, pasSkyC, f);

  // Far hills, then the patchwork of fields.
  r.fill(([[-4, 52], [30, 36], [62, 46], [96, 32], [130, 44], [164, 36], [164, 56], [-4, 56]] as Pt[]).map((p) => drift(p, f, 0.5)), c.hillD, c.hill, 5);
  paintPlanes(r, pasFieldsC.map((p) => ({ ...p, pts: clipBox(p.pts, -8, 52, 168, 108) })), f);

  // The brook winds down from the hills; its glints move with the current.
  const brook: Pt[] = [[92, 52], [98, 52], [86, 66], [100, 80], [80, 100], [56, 100], [76, 80], [64, 66]];
  r.fill(brook, c.brook);
  for (let k = 0; k < 8; k++) {
    const p = f.still ? k / 8 : (f.t * 0.08 + k / 8) % 1;
    const y = 54 + p * 44;
    const x = y < 66 ? 95 - (y - 54) * 0.9 : y < 80 ? 84 + (y - 66) * 0.6 : 92 - (y - 80) * 1.0;
    r.fill(rect(x - 2, y, 3, 1), c.brookL);
  }

  // The cottage on the far bank, and a tree beside it.
  r.fill(rect(118, 50, 18, 12), c.wall);
  r.fill([[115, 51], [127, 41], [139, 51]], c.roof);
  r.fill(rect(124, 55, 4, 7), c.trunk);
  r.fill(rect(130, 53, 3, 3), c.brook);
  r.fill(rect(144, 46, 3, 16), c.trunk);
  const sway = wave(f, 0.35) * 1.2;
  r.fill(ellipse(145.5 + sway, 40, 10, 9, 0, Math.PI * 2, 18), c.tree, c.hillD, 4);
  r.fill(ellipse(26, 66, 4, 3, 0, Math.PI * 2, 10), c.tree);
  r.fill(ellipse(18, 70, 6, 4, 0, Math.PI * 2, 12), c.tree);

  // Birds wheeling over the hills: the cuckoo, quail and nightingale of the score.
  for (let i = 0; i < 4; i++) {
    const bx = 30 + i * 14 + wave(f, 0.12, i * 1.6) * 8;
    const by = 18 + (i % 2) * 7 + wave(f, 0.2, i * 2.3) * 2;
    const flap = !f.still && wave(f, 1.6, i) > 0 ? 1 : 0;
    r.line(bx - 3, by - flap, bx, by + 1, c.bird);
    r.line(bx, by + 1, bx + 3, by - flap, c.bird);
  }
}

// ---------------------------------------------------------------------------
// 37. Waltz in C-sharp minor: a couple turning under a chandelier
// ---------------------------------------------------------------------------

const walC = palette({
  b0: "#24121c",
  b1: "#3a1e2c",
  b2: "#55303e",
  gilt: "#d8b45a",
  giltD: "#8a6a2c",
  crystal: "#f2ead2",
  floor: "#6a4228",
  floorL: "#8e5c36",
  gown: "#d8c8e4",
  gownD: "#9a86b0",
  coat: "#121016",
  skin: "#e2c4a6",
  hair: "#2a1a12",
});
const walBackC = fracture(411, [[walC.c.b0, walC.c.b1], [walC.c.b1, walC.c.b2], [walC.c.b1, walC.c.b0]], 4, [-8, -8, 168, 72]);
const walFloorC = fracture(413, [[walC.c.floor, walC.c.floorL], [walC.c.floorL, walC.c.floor]], 3, [-8, 70, 168, 108]);
const walGlowC = { [walC.c.b0]: walC.c.b1, [walC.c.b1]: walC.c.b2, [walC.c.floor]: walC.c.floorL };

function renderWaltzC(r: Raster, f: Frame) {
  const { c } = walC;
  paintPlanes(r, walBackC, f);
  paintPlanes(r, walFloorC, f);
  r.tint([[64, 22], [96, 22], [130, 100], [30, 100]], walGlowC, 5);

  // Tall gilt panels along the wall.
  for (const x of [8, 136]) {
    r.stroke(rect(x, 14, 16, 50), c.giltD);
    r.stroke(rect(x + 3, 17, 10, 44), c.giltD);
  }

  // The chandelier, swaying a little, its candles glinting.
  const sw = wave(f, 0.3) * 1.5;
  r.line(80, 0, 80 + sw, 10, c.gilt);
  r.fill(ellipse(80 + sw, 16, 16, 4, 0, Math.PI * 2, 20), c.gilt, c.giltD, 4);
  r.fill([[70 + sw, 18], [90 + sw, 18], [80 + sw, 26]], c.giltD);
  for (let k = 0; k < 7; k++) {
    const x = 66 + k * 4.6 + sw;
    r.line(x, 12, x, 14, c.crystal);
    if (f.still || wave(f, 2.2, k * 1.3) > -0.5) r.dot(x, 11, c.crystal);
    r.dot(x, 19 + (k % 2), c.crystal);
  }

  // The couple turns: the gown swings out one way, then the other.
  const turn = wave(f, 0.6);
  const x = 80 + wave(f, 0.15) * 10;
  r.fill([[x - 3, 46], [x + 3, 46], [x + 14 + turn * 6, 82], [x - 14 + turn * 6, 82]], c.gown, c.gownD, 5);
  r.fill([[x + 2 + turn * 6, 78], [x + 14 + turn * 6, 82], [x - 14 + turn * 6, 82]], c.gownD);
  r.fill(rect(x - 2, 38, 5, 9), c.gown);
  r.fill(ellipse(x, 34, 2.5, 3, 0, Math.PI * 2, 10), c.skin);
  r.fill(ellipse(x, 32, 3, 2, Math.PI, Math.PI * 2, 8), c.hair);
  // Her partner, in a black tailcoat, half hidden behind her.
  const px = x + 6;
  r.fill([[px - 3, 34], [px + 4, 34], [px + 5, 60], [px + 8, 66], [px + 1, 62], [px - 1, 82], [px - 4, 82]], c.coat);
  r.fill(ellipse(px, 30, 2.5, 3, 0, Math.PI * 2, 10), c.skin);
  r.fill(ellipse(px, 28, 3, 2, Math.PI, Math.PI * 2, 8), c.hair);
  thick(r, px - 2, 38, x - 4, 40, c.coat);
  r.line(x + 2, 40, px - 2, 38, c.skin);
}

// ---------------------------------------------------------------------------
// 38. Ballade No. 1: a story told in a storm, a tower on a cliff over the sea
// ---------------------------------------------------------------------------

const balC = palette({
  n0: "#0c0e16",
  n1: "#181c2c",
  n2: "#262c44",
  bolt: "#f2f0dc",
  sea: "#1a2c3a",
  seaL: "#2e4a5a",
  foam: "#c8d4dc",
  rock: "#2a2626",
  rockL: "#4a4240",
  tower: "#5a5250",
  towerL: "#7a706a",
  lamp: "#f0b84a",
});
const balSkyC = fracture(421, [[balC.c.n0, balC.c.n1], [balC.c.n1, balC.c.n2], [balC.c.n1, balC.c.n0]], 5, [-8, -8, 168, 70]);
const balSeaC = fracture(423, [[balC.c.sea, balC.c.seaL], [balC.c.seaL, balC.c.sea]], 4, [-8, 66, 168, 108]);
const balFlashC = { [balC.c.n0]: balC.c.n2, [balC.c.n1]: balC.c.n2, [balC.c.n2]: balC.c.foam, [balC.c.sea]: balC.c.seaL };

function renderBalladeC(r: Raster, f: Frame) {
  const { c } = balC;
  paintPlanes(r, balSkyC, f);
  paintPlanes(r, balSeaC, f);

  // Now and then the lightning lights the sky; the bolt forks down to the sea.
  const strike = !f.still && wave(f, 0.21) > 0.93;
  if (strike) r.tint(rect(0, 0, ART_W, ART_H), balFlashC, 6);
  const bolt: Pt[] = [[34, 0], [30, 14], [38, 18], [28, 36], [36, 40], [26, 62]];
  r.stroke(bolt, strike || f.still || wave(f, 0.21) > 0.85 ? c.bolt : c.n2, false);

  // Waves roll in: crests rise and fall along the swell.
  for (let k = 0; k < 9; k++) {
    const x = 4 + k * 12;
    const y = 74 + (k % 3) * 7 + wave(f, 0.7, k * 1.1) * 1.5;
    r.fill([[x - 6, y + 2], [x, y - 2 - wave(f, 0.7, k) * 1.5], [x + 6, y + 2]], c.foam, c.seaL, 6);
  }

  // The cliff and its tower; a single window lit.
  r.fill([[100, 100], [108, 70], [118, 62], [138, 58], [164, 56], [164, 100]], c.rock, c.rockL, 3);
  r.fill([[108, 70], [118, 62], [124, 72], [112, 80]], c.rockL, c.rock, 5);
  r.fill([[128, 26], [146, 26], [148, 60], [126, 60]], c.tower, c.towerL, 4);
  r.fill([[137, 26], [146, 26], [148, 60], [137, 60]], c.rock, c.tower, 6);
  for (let x = 126; x < 148; x += 5) r.fill(rect(x, 21, 3, 5), c.tower);
  r.fill(rect(126, 24, 22, 2), c.tower);
  const lit = f.still || wave(f, 1.7) > -0.7;
  r.fill([...ellipse(133, 38, 2, 2, Math.PI, Math.PI * 2, 6), [135, 44], [131, 44]], lit ? c.lamp : c.n0);
  r.fill(rect(140, 48, 2, 4), c.n0);

  // Spray bursts where the sea meets the rock.
  const sp = wave(f, 0.5);
  if (f.still || sp > 0) {
    for (let k = 0; k < 6; k++) r.dot(104 + k * 2, 70 - sp * 4 - (k % 3) * 2, c.foam);
  }
}

// ---------------------------------------------------------------------------
// 39. Wedding March: the wedding in the moonlit wood of A Midsummer Night's Dream,
//     trumpets raised for the fanfare, fairies among the trees
// ---------------------------------------------------------------------------

const wedC = palette({
  w0: "#0e1a1a",
  w1: "#16282a",
  w2: "#22383a",
  tree: "#0a1412",
  leaf: "#2a4a36",
  leafL: "#46704a",
  moon: "#eef0d8",
  brass: "#e0b64a",
  brassD: "#9a7428",
  gown: "#f2eee4",
  gownS: "#bcb8b0",
  robe: "#6a2e4a",
  skin: "#dcc0a2",
  fairy: "#f6e8a0",
  bloom: "#e89ab0",
});
const wedBackC = fracture(431, [[wedC.c.w0, wedC.c.w1], [wedC.c.w1, wedC.c.w2], [wedC.c.w1, wedC.c.w0]], 4);
const wedFairiesC: Pt[] = [[22, 30], [40, 18], [58, 34], [104, 22], [122, 36], [140, 16], [30, 50], [132, 52]];

/** A herald's long trumpet, bell up, with its banner. */
function wedTrumpetC(r: Raster, x: number, y: number, dir: 1 | -1, lift: number) {
  const { c } = wedC;
  const bx = x + dir * 22;
  const by = y - 14 - lift;
  r.line(x, y, bx, by, c.brass);
  r.line(x, y + 1, bx, by + 1, c.brassD);
  r.fill([[bx, by - 3], [bx + dir * 4, by - 5], [bx + dir * 5, by + 3], [bx, by + 3]], c.brass);
  const mx = x + dir * 10;
  const my = y - 6 - lift / 2;
  r.fill([[mx, my], [mx + dir * 6, my - 3], [mx + dir * 6, my + 5], [mx, my + 7]], c.robe);
}

function renderWeddingC(r: Raster, f: Frame) {
  const { c } = wedC;
  paintPlanes(r, wedBackC, f);
  r.fill(ellipse(80, 14, 7, 7, 0, Math.PI * 2, 18), c.moon);

  // Two great trees lean in to make an arch, hung with blossom.
  r.fill([[0, 100], [6, 40], [26, 6], [50, 0], [18, 44], [16, 100]], c.tree);
  r.fill([[160, 100], [154, 40], [134, 6], [110, 0], [142, 44], [144, 100]], c.tree);
  r.fill(([[-4, 0], [70, -4], [56, 8], [30, 14], [10, 30]] as Pt[]).map((p) => drift(p, f, 0.6)), c.leaf, c.leafL, 4);
  r.fill(([[164, 0], [90, -4], [104, 8], [130, 14], [150, 30]] as Pt[]).map((p) => drift(p, f, 0.6)), c.leaf, c.leafL, 4);
  for (const [x, y] of [[20, 26], [34, 12], [52, 6], [108, 6], [126, 12], [140, 26], [12, 40], [148, 40]] as Pt[]) {
    r.fill(rect(x, y, 2, 2), c.bloom);
  }

  // The ground of the wood.
  r.fill(([[0, 84], [80, 80], [160, 84], [160, 100], [0, 100]] as Pt[]).map((p) => drift(p, f, 0.4)), c.leaf, c.w1, 6);

  // The bride and groom beneath the arch.
  r.fill([[72, 52], [78, 52], [86, 86], [64, 86]], c.gown, c.gownS, 4);
  r.fill(ellipse(75, 48, 3, 3.5, 0, Math.PI * 2, 12), c.skin);
  r.fill([[71, 46], [79, 46], [84, 70], [70, 60]], c.gownS, c.gown, 8);
  r.fill(ellipse(75, 45, 3.5, 1.5, 0, Math.PI * 2, 10), c.bloom);
  r.fill([[84, 50], [91, 50], [92, 86], [83, 86]], c.robe);
  r.fill(ellipse(87.5, 46, 3, 3.5, 0, Math.PI * 2, 12), c.skin);
  r.fill(rect(84, 41, 7, 2), c.brass);

  // Heralds' trumpets lift for the fanfare that opens the march.
  const lift = f.still ? 0 : Math.max(0, wave(f, 0.4)) * 3;
  wedTrumpetC(r, 46, 66, -1, lift);
  wedTrumpetC(r, 114, 66, 1, lift);

  // Fairies drift and blink among the branches.
  wedFairiesC.forEach(([x, y], i) => {
    const fx = x + wave(f, 0.3, i * 1.7) * 3;
    const fy = y + wave(f, 0.4, i * 2.9) * 2;
    if (f.still || wave(f, 0.9, i * 2.1) > -0.4) r.dot(fx, fy, c.fairy);
  });
}

// ---------------------------------------------------------------------------
// 40. Italian Symphony: the Bay of Naples in sunlight, Vesuvius, cypresses
// ---------------------------------------------------------------------------

const itaC = palette({
  s0: "#5aa0d8",
  s1: "#86bce4",
  sun: "#fff0b0",
  sea: "#1e6a9e",
  seaL: "#3a8cbe",
  glint: "#e8f4fa",
  volc: "#7a5a4a",
  volcD: "#4e3a32",
  smoke: "#d6d0c8",
  wall: "#e8c890",
  wallL: "#f2dcae",
  roof: "#c46a3a",
  cypress: "#1e3a22",
  green: "#5e8a3a",
});
const itaSkyC = fracture(441, [[itaC.c.s0, itaC.c.s1], [itaC.c.s1, itaC.c.s0], [itaC.c.s1, itaC.c.sun]], 4, [-8, -8, 168, 50]);
const itaSeaC = fracture(443, [[itaC.c.sea, itaC.c.seaL], [itaC.c.seaL, itaC.c.sea]], 3, [-8, 48, 168, 82]);
const itaTownC = fracture(447, [[itaC.c.wall, itaC.c.wallL], [itaC.c.wallL, itaC.c.wall], [itaC.c.wall, itaC.c.roof]], 3, [-8, 76, 110, 108]);

function renderItalianC(r: Raster, f: Frame) {
  const { c } = itaC;
  paintPlanes(r, itaSkyC, f);
  r.fill(ellipse(28, 16, 8, 8, 0, Math.PI * 2, 20), c.sun);

  // Vesuvius across the bay, a plume of smoke drifting off it.
  r.fill([[70, 50], [96, 22], [104, 22], [140, 50]], c.volc, c.volcD, 5);
  r.fill([[96, 22], [100, 24], [104, 22], [120, 50], [100, 50]], c.volcD, c.volc, 4);
  for (let k = 0; k < 6; k++) {
    const p = f.still ? k / 6 : (f.t * 0.05 + k / 6) % 1;
    r.fill(ellipse(100 + p * 30, 18 - p * 14, 3 + p * 5, 2 + p * 2, 0, Math.PI * 2, 12), c.smoke);
  }

  paintPlanes(r, itaSeaC, f);
  for (let k = 0; k < 10; k++) {
    const x = 20 + ((k * 37) % 130) + wave(f, 0.6, k) * 2;
    const y = 54 + ((k * 11) % 24);
    if (f.still || wave(f, 0.8, k * 1.9) > -0.2) r.fill(rect(x, y, 3, 1), c.glint);
  }

  // The town stepping down to the shore, a sail out on the water.
  paintPlanes(r, itaTownC, f);
  for (const [x, y] of [[8, 84], [22, 80], [40, 88], [58, 82], [76, 90], [92, 86]] as Pt[]) {
    r.fill(rect(x, y, 10, 8), c.wallL, c.wall, 3);
    r.fill([[x - 1, y], [x + 5, y - 4], [x + 11, y]], c.roof);
    r.fill(rect(x + 3, y + 3, 2, 3), c.volcD);
  }
  const sx = 60 + wave(f, 0.04) * 10;
  r.fill([[sx, 64], [sx + 6, 64], [sx + 4, 66], [sx + 1, 66]], c.volcD);
  r.fill([[sx + 3, 54], [sx + 3, 63], [sx + 8, 63]], c.glint);

  // Cypresses on the hillside, bending a little in the warm wind.
  r.fill([[110, 100], [118, 66], [164, 60], [164, 100]], c.green, c.cypress, 3);
  const b = wave(f, 0.4) * 1.2;
  for (const [x, h] of [[126, 34], [138, 44], [150, 38]] as Pt[]) {
    r.fill([[x - 4, 100 - h / 2], [x + b, 100 - h - 30], [x + 4, 100 - h / 2], [x, 96]], c.cypress);
  }
}

// ---------------------------------------------------------------------------
// 41. Schubert's Sonata in B-flat, Andante: a lone wanderer on an autumn road at dusk
// ---------------------------------------------------------------------------

const schC = palette({
  d0: "#2a2238",
  d1: "#4a3448",
  d2: "#7a4a4a",
  glow: "#d88a4a",
  ground: "#3a2a22",
  groundL: "#5a4030",
  road: "#8a7058",
  tree: "#1a1414",
  leaf: "#c4622e",
  leafL: "#e09a3e",
  coat: "#16141a",
  hat: "#0e0c10",
});
const schSkyC = fracture(451, [[schC.c.d0, schC.c.d1], [schC.c.d1, schC.c.d2], [schC.c.d2, schC.c.glow]], 4, [-8, -8, 168, 66]);
const schGroundC = fracture(453, [[schC.c.ground, schC.c.groundL], [schC.c.groundL, schC.c.ground]], 3, [-8, 62, 168, 108]);
const schLeavesC: Pt[] = [[30, 10], [48, 22], [16, 34], [62, 8], [40, 40], [74, 30], [24, 52], [56, 48]];

function renderSchubertC(r: Raster, f: Frame) {
  const { c } = schC;
  paintPlanes(r, schSkyC, f);
  // The low sun, almost down.
  r.fill(ellipse(118, 64, 12, 12, Math.PI, Math.PI * 2, 16), c.glow);
  paintPlanes(r, schGroundC, f);

  // The road narrowing towards the horizon.
  r.fill([[110, 64], [126, 64], [150, 100], [70, 100]], c.road, c.groundL, 5);

  // A bare tree on the left, its last leaves letting go one by one.
  r.fill([[22, 100], [30, 100], [28, 40], [25, 40]], c.tree);
  r.stroke([[27, 60], [12, 42], [6, 30]], c.tree, false);
  r.stroke([[27, 52], [44, 34], [56, 24]], c.tree, false);
  r.stroke([[27, 44], [34, 22], [32, 8]], c.tree, false);
  r.stroke([[44, 34], [58, 38]], c.tree, false);
  r.stroke([[12, 42], [4, 46]], c.tree, false);
  schLeavesC.forEach(([x, y], i) => {
    const p = f.still ? 0 : (f.t * 0.04 + i / schLeavesC.length) % 1;
    const lx = x + p * 30 + wave(f, 0.9, i) * 3;
    const ly = y + p * 60;
    r.fill(rect(lx, ly, 2, 1), i % 2 ? c.leaf : c.leafL);
  });
  for (let x = 4; x < 60; x += 5) r.fill(rect(x, 92 + (x % 3), 2, 1), x % 2 ? c.leaf : c.leafL);

  // The wanderer, coat and hat, walking slowly away along the road.
  const step = wave(f, 0.5);
  const wx = 114 - (f.still ? 0 : (f.t * 0.15) % 6);
  r.fill([[wx - 3, 74], [wx + 3, 74], [wx + 4, 88], [wx - 4, 88]], c.coat);
  r.fill(ellipse(wx, 71, 2, 2.5, 0, Math.PI * 2, 10), c.coat);
  r.fill(rect(wx - 3, 68, 7, 1), c.hat);
  r.fill(rect(wx - 2, 66, 5, 2), c.hat);
  r.line(wx - 2, 88, wx - 2 - step, 94, c.coat);
  r.line(wx + 2, 88, wx + 2 + step, 94, c.coat);
  r.line(wx + 4, 76, wx + 6, 94, c.tree);
}

// ---------------------------------------------------------------------------
// 42. Intermezzo Op. 118 No. 2: a summer evening at Bad Ischl, a letter to Clara
// ---------------------------------------------------------------------------

const intC = palette({
  s0: "#e0a882",
  s1: "#c88a86",
  s2: "#8a7092",
  mount: "#5a5a7e",
  mountL: "#7a7a9a",
  snow: "#ece6ee",
  pine: "#2e3e3a",
  meadow: "#6a8a4e",
  river: "#9ab8d0",
  table: "#5a3a26",
  tableL: "#7a5232",
  paper: "#f0e6d0",
  ink: "#2a2028",
  seal: "#a82a2a",
  rose: "#d86a7a",
});
const intSkyC = fracture(461, [[intC.c.s0, intC.c.s1], [intC.c.s1, intC.c.s2], [intC.c.s0, intC.c.s1]], 4, [-8, -8, 168, 48]);
const intMeadowC = fracture(463, [[intC.c.meadow, intC.c.pine], [intC.c.meadow, intC.c.mountL]], 3, [-8, 44, 168, 76]);

function renderIntermezzoC(r: Raster, f: Frame) {
  const { c } = intC;
  paintPlanes(r, intSkyC, f);

  // The Alps above the spa town, snow catching the evening light.
  r.fill([[-4, 50], [18, 22], [34, 34], [56, 12], [80, 36], [104, 18], [128, 38], [150, 20], [164, 30], [164, 50]], c.mount, c.mountL, 3);
  for (const [x, y] of [[56, 12], [104, 18], [150, 20], [18, 22]] as Pt[]) r.fill([[x - 5, y + 6], [x, y], [x + 5, y + 6], [x, y + 4]], c.snow);
  paintPlanes(r, intMeadowC, f);

  // The river winding through, a few pines along it.
  r.fill(([[60, 46], [70, 46], [96, 60], [130, 76], [104, 76], [78, 60]] as Pt[]).map((p) => drift(p, f, 0.4)), c.river);
  for (const x of [20, 30, 44, 140, 152]) r.fill([[x - 4, 64], [x, 48], [x + 4, 64]], c.pine);

  // The table in the foreground.
  r.fill([[0, 76], [160, 72], [160, 100], [0, 100]], c.table, c.tableL, 3);

  // A letter, sealed, and a rose laid across it.
  const lift = wave(f, 0.3) * 0.5;
  const letter: Pt[] = [[30, 80 + lift], [86, 76 + lift], [90, 96], [32, 99]];
  r.fill(letter, c.paper);
  r.stroke(letter, c.tableL);
  for (let k = 0; k < 4; k++) r.line(38, 84 + k * 3, 74, 81 + k * 3, c.ink);
  r.fill(ellipse(78, 90, 3, 3, 0, Math.PI * 2, 10), c.seal);
  r.line(96, 92, 124, 82, c.pine);
  r.fill(ellipse(126, 81, 4, 3.5, 0, Math.PI * 2, 12), c.rose, c.seal, 4);
  r.fill([[104, 88], [108, 84], [110, 90]], c.meadow);
}

// ---------------------------------------------------------------------------
// 43. Of Foreign Lands and Peoples: a child's globe and a picture book of far-off places
// ---------------------------------------------------------------------------

const forC = palette({
  w0: "#2a2a3e",
  w1: "#3a3a52",
  w2: "#4e4a66",
  ocean: "#3a7ab0",
  oceanL: "#5a9ac8",
  land: "#c8a85a",
  landG: "#6a9a4a",
  brass: "#c8a04a",
  wood: "#6a4428",
  page: "#efe4c8",
  pageS: "#c8b890",
  sand: "#e0b870",
  red: "#b04a3a",
  ink: "#2a2222",
  sail: "#f4eee0",
});
const forBackC = fracture(471, [[forC.c.w0, forC.c.w1], [forC.c.w1, forC.c.w2], [forC.c.w1, forC.c.w0]], 4);
const forGlobeC = fracture(473, [[forC.c.ocean, forC.c.oceanL], [forC.c.oceanL, forC.c.ocean]], 3, [96, 8, 150, 62]);

function renderForeignLandsC(r: Raster, f: Frame) {
  const { c } = forC;
  paintPlanes(r, forBackC, f);

  // The globe on its stand, turning slowly so the continents slide past.
  const disc = ellipse(123, 35, 22, 22, 0, Math.PI * 2, 32);
  paintPlanes(r, forGlobeC.map((p) => ({ ...p, pts: clipConvex(p.pts, disc) })), f);
  const spin = f.still ? 0 : (f.t * 2) % 88;
  for (const [lx, ly, w, h, col] of [[0, 22, 14, 10, c.land], [24, 28, 10, 18, c.landG], [46, 20, 18, 12, c.land], [64, 40, 12, 8, c.landG]] as [number, number, number, number, number][]) {
    for (const off of [0, 88]) {
      const x = 101 + ((lx + spin + off) % 88) - 22;
      const blob = clipConvex(ellipse(x + w / 2, ly + h / 2, w / 2, h / 2, 0, Math.PI * 2, 12), disc);
      if (blob.length > 2) r.fill(blob, col);
    }
  }
  r.stroke(ellipse(123, 35, 25, 25, Math.PI * 0.6, Math.PI * 1.9, 20), c.brass, false);
  r.fill(rect(121, 60, 4, 10), c.brass);
  r.fill(rect(112, 70, 22, 3), c.wood);

  // The open picture book: a desert with pyramids, and a ship under sail.
  r.fill([[8, 62], [52, 58], [52, 96], [10, 98]], c.page, c.pageS, 2);
  r.fill([[52, 58], [96, 62], [94, 98], [52, 96]], c.page, c.pageS, 2);
  r.line(52, 58, 52, 96, c.pageS);
  r.fill([[14, 84], [48, 82], [48, 92], [14, 94]], c.sand);
  r.fill([[18, 84], [26, 72], [34, 84]], c.sand, c.land, 6);
  r.fill([[30, 83], [38, 70], [46, 82]], c.sand, c.land, 6);
  r.fill(ellipse(42, 66, 3, 3, 0, Math.PI * 2, 10), c.red);
  r.fill([[56, 82], [92, 84], [92, 94], [56, 92]], c.oceanL, c.ocean, 4);
  const rock = wave(f, 0.6) * 0.8;
  r.fill([[64, 84 + rock], [84, 85 + rock], [80, 89 + rock], [67, 88 + rock]], c.wood);
  r.line(74, 84 + rock, 74, 66 + rock, c.ink);
  r.fill([[75, 67 + rock], [75, 82 + rock], [84, 82 + rock]], c.sail);
  r.fill([[73, 68 + rock], [73, 82 + rock], [65, 82 + rock]], c.sail);
  r.fill([[74, 66 + rock], [79, 67 + rock], [74, 69 + rock]], c.red);
}

// ---------------------------------------------------------------------------
// 44. Roman Carnival Overture: a carnival night in Rome, lanterns and saltarello dancers
// ---------------------------------------------------------------------------

const romC = palette({
  n0: "#140e22",
  n1: "#24183a",
  n2: "#3a2450",
  stone: "#8a6a50",
  stoneL: "#a8866a",
  stoneD: "#5a4232",
  lampR: "#e84a3a",
  lampY: "#f6c84a",
  lampG: "#5ac87a",
  cord: "#3a2a1a",
  skirt: "#c42a3a",
  skirtL: "#e8a84a",
  white: "#f0e8d8",
  skin: "#d8b08a",
  dark: "#100c14",
  spark: "#fff4c0",
});
const romSkyC = fracture(481, [[romC.c.n0, romC.c.n1], [romC.c.n1, romC.c.n2], [romC.c.n1, romC.c.n0]], 4, [-8, -8, 168, 60]);
const romWallC = fracture(483, [[romC.c.stone, romC.c.stoneL], [romC.c.stoneD, romC.c.stone]], 3, [-8, 30, 168, 72]);

function romDancerC(r: Raster, f: Frame, x: number, phase: number, skirt: number, alt: number) {
  const { c } = romC;
  const hop = Math.abs(wave(f, 2.2, phase)) * 3;
  const swing = wave(f, 1.1, phase) * 3;
  const y = 66 - hop;
  r.fill([[x - 2, y], [x + 2, y], [x + 8 + swing, y + 14], [x - 8 + swing, y + 14]], skirt, alt, 4);
  r.fill(rect(x - 2, y - 8, 5, 8), c.white);
  r.fill(ellipse(x, y - 11, 2.5, 3, 0, Math.PI * 2, 10), c.skin);
  r.fill(ellipse(x, y - 13, 3, 1.5, 0, Math.PI * 2, 8), c.dark);
  thick(r, x + 2, y - 7, x + 7, y - 13 - swing, c.skin);
  r.fill(ellipse(x + 8, y - 15 - swing, 3, 3, 0, Math.PI * 2, 10), c.lampY);
  r.line(x - 2, y - 7, x - 7, y - 4 + swing, c.skin);
  r.line(x - 1, y + 14, x - 2, y + 20 + hop, c.skin);
  r.line(x + 2, y + 14, x + 3, y + 20 + hop, c.skin);
}

function renderRomanC(r: Raster, f: Frame) {
  const { c } = romC;
  paintPlanes(r, romSkyC, f);

  // Fireworks bloom and fade over the rooftops.
  for (const [fx, fy, ph] of [[34, 14, 0], [124, 10, 2.4], [80, 6, 4.1]] as [number, number, number][]) {
    const b = wave(f, 0.5, ph);
    if (f.still || b > 0) {
      const rad = 3 + (f.still ? 4 : b * 6);
      for (let k = 0; k < 8; k++) r.dot(fx + Math.cos(k * 0.785) * rad, fy + Math.sin(k * 0.785) * rad, c.spark);
      r.dot(fx, fy, c.lampY);
    }
  }

  // Arcades of old Roman stone behind the square.
  paintPlanes(r, romWallC, f);
  for (let x = 6; x < 160; x += 22) {
    r.fill([...ellipse(x + 7, 44, 7, 7, Math.PI, Math.PI * 2, 10), [x + 14, 72], [x, 72]], c.n0);
  }
  r.fill(rect(-1, 28, 162, 3), c.stoneL);
  r.fill(([[0, 72], [160, 72], [160, 100], [0, 100]] as Pt[]), c.stoneD, c.stone, 4);

  // Strings of lanterns swing across the square.
  for (const [y0, sag, ph] of [[20, 10, 0], [34, 8, 1.4]] as [number, number, number][]) {
    let prev: Pt = [0, y0];
    for (let k = 1; k <= 16; k++) {
      const x = k * 10;
      const y = y0 + Math.sin((k / 16) * Math.PI) * (sag + wave(f, 0.5, ph) * 1.5);
      r.line(prev[0], prev[1], x, y, c.cord);
      if (k < 16) {
        const col = [c.lampR, c.lampY, c.lampG][k % 3];
        const on = f.still || wave(f, 1.3, k + ph) > -0.6;
        r.fill(ellipse(x, y + 3, 2, 2.5, 0, Math.PI * 2, 8), on ? col : c.n2);
      }
      prev = [x, y];
    }
  }

  // Saltarello: two dancers leaping, a tambourine raised.
  romDancerC(r, f, 62, 0, c.skirt, c.skirtL);
  romDancerC(r, f, 98, 1.6, c.skirtL, c.skirt);
}

// ---------------------------------------------------------------------------
// 45. Carmen, Prelude: the bullring in Seville, a toreador's cape, a red rose
// ---------------------------------------------------------------------------

const carC = palette({
  s0: "#f0c060",
  s1: "#f6dc8a",
  sun: "#fff4c8",
  wall: "#e8dcc0",
  wallS: "#c8b48a",
  ochre: "#c8803a",
  sand: "#e0b06a",
  sandL: "#ecc888",
  red: "#c41e2a",
  redD: "#7e1018",
  gold: "#e8c040",
  black: "#141010",
  skin: "#d8a880",
  crowd: "#8a5a3a",
  leaf: "#2e5a2a",
});
const carSkyC = fracture(491, [[carC.c.s0, carC.c.s1], [carC.c.s1, carC.c.sun], [carC.c.s1, carC.c.s0]], 3, [-8, -8, 168, 34]);
const carSandC = fracture(493, [[carC.c.sand, carC.c.sandL], [carC.c.sandL, carC.c.sand], [carC.c.sand, carC.c.ochre]], 4, [-8, 60, 168, 108]);

function renderCarmenC(r: Raster, f: Frame) {
  const { c } = carC;
  paintPlanes(r, carSkyC, f);

  // The curved stands of the bullring, arches above, the crowd stirring.
  r.fill([[-4, 34], [164, 34], [164, 62], [-4, 62]], c.wall, c.wallS, 3);
  for (let x = 2; x < 160; x += 12) r.fill([...ellipse(x + 4, 38, 4, 3, Math.PI, Math.PI * 2, 8), [x + 8, 46], [x, 46]], c.ochre);
  r.fill(rect(-1, 46, 162, 2), c.redD);
  for (let x = 1; x < 160; x += 3) {
    const bob = wave(f, 1.5, x * 0.7) > 0.6 ? 1 : 0;
    r.dot(x, 51 - bob, c.crowd);
    r.dot(x + 1, 54 - ((x * 3) % 2), c.crowd);
  }
  r.fill(rect(-1, 57, 162, 4), c.redD, c.red, 6);
  paintPlanes(r, carSandC, f);

  // The toreador, sweeping his cape.
  const sweep = wave(f, 0.45);
  const tx = 52;
  r.fill([[tx - 3, 64], [tx + 3, 64], [tx + 3, 78], [tx - 3, 78]], c.gold, c.black, 6);
  r.fill(rect(tx - 3, 78, 2, 12), c.black);
  r.fill(rect(tx + 1, 78, 2, 12), c.black);
  r.fill(ellipse(tx, 60, 2.5, 3, 0, Math.PI * 2, 10), c.skin);
  r.fill([[tx - 4, 57], [tx + 4, 57], [tx + 2, 55], [tx - 2, 55]], c.black);
  const cx = tx + 10 + sweep * 8;
  r.fill(([[tx + 3, 66], [cx + 10, 64 - sweep * 4], [cx + 14, 82], [cx - 2, 90], [tx + 4, 74]] as Pt[]).map((p) => drift(p, f, 0.5)), c.red, c.redD, 4);

  // A red rose lies in the sand: Carmen's flower.
  r.line(122, 92, 140, 84, c.leaf);
  r.fill([[128, 90], [132, 86], [134, 91]], c.leaf);
  r.fill(ellipse(118, 93, 5, 4, 0, Math.PI * 2, 14), c.red, c.redD, 5);
  r.stroke(ellipse(118, 93, 2.5, 2, 0.4, Math.PI * 1.7, 8), c.redD, false);

  // A fan, open, with the dust of the ring drifting past it.
  r.fill(ellipse(144, 72, 12, 10, Math.PI * 1.1, Math.PI * 1.9, 10).concat([[144, 72]]), c.black);
  for (let k = 0; k < 5; k++) {
    const a = Math.PI * 1.15 + k * 0.17;
    r.line(144, 72, 144 + Math.cos(a) * 11, 72 + Math.sin(a) * 9, c.gold);
  }
  for (let k = 0; k < 6; k++) {
    const p = f.still ? k / 6 : (f.t * 0.06 + k / 6) % 1;
    r.dot(70 + p * 80, 86 - k * 2 + wave(f, 0.8, k) * 2, c.sandL);
  }
}

// ---------------------------------------------------------------------------
// 46. Grieg, Piano Concerto: a grand piano on the shore of a Norwegian fjord,
//     with the timpani whose roll opens the concerto
// ---------------------------------------------------------------------------

const griegConcertoC = palette({
  s0: "#9fb8cf",
  s1: "#c9d8e4",
  cloud: "#eef2f4",
  mtn: "#3e5566",
  mtnL: "#5f7a8c",
  snow: "#f2f5f7",
  fjord: "#2e5470",
  fjordL: "#4f7d9a",
  rock: "#5a5048",
  rockL: "#7a6e62",
  grass: "#4e6e3a",
  piano: "#141416",
  pianoL: "#3a3a40",
  keys: "#f0ece0",
  drum: "#9a5e22",
  drumL: "#d79a4c",
  head: "#e8dcc0",
  cabin: "#9e2a2a",
});
const griegConcertoSkyC = fracture(500, [[griegConcertoC.c.s0, griegConcertoC.c.s1], [griegConcertoC.c.s1, griegConcertoC.c.cloud], [griegConcertoC.c.s1, griegConcertoC.c.s0]], 3, [-8, -8, 168, 46]);
const griegConcertoShoreC = fracture(503, [[griegConcertoC.c.rock, griegConcertoC.c.rockL], [griegConcertoC.c.rockL, griegConcertoC.c.grass], [griegConcertoC.c.rock, griegConcertoC.c.grass]], 4, [-8, 76, 168, 108]);

function renderGriegConcertoC(r: Raster, f: Frame) {
  const { c } = griegConcertoC;
  paintPlanes(r, griegConcertoSkyC, f);

  // Steep fjord walls on either side, snow on the peaks, a red cabin on the slope.
  r.fill([[-4, 76], [-4, 8], [18, 4], [40, 18], [62, 44], [70, 60], [74, 76]], c.mtn, c.mtnL, 5);
  r.fill([[10, 6], [18, 4], [28, 11], [20, 12], [14, 14]], c.snow);
  r.fill([[164, 76], [164, 10], [142, 6], [124, 20], [102, 46], [92, 62], [88, 76]], c.mtn, c.mtnL, 4);
  r.fill([[134, 12], [142, 6], [152, 10], [144, 14], [138, 16]], c.snow);
  r.fill(rect(130, 38, 8, 6), c.cabin);
  r.fill([[129, 38], [134, 34], [139, 38]], c.piano);
  r.dot(132, 41, c.drumL);

  // The fjord itself, light glinting as it ripples away to the horizon.
  r.fill([[70, 58], [92, 58], [104, 76], [58, 76]], c.fjord, c.fjordL, 4);
  for (let k = 0; k < 6; k++) {
    const y = 61 + k * 2.6;
    const x = 81 + wave(f, 0.5, k * 1.3) * (2 + k);
    r.fill(rect(x - 2 - k, y, 3 + k, 1), c.fjordL);
  }
  paintPlanes(r, griegConcertoShoreC, f);

  // The grand piano on the shore, lid raised.
  r.fill([[88, 70], [116, 50], [126, 70]], c.pianoL, c.piano, 6);
  r.line(106, 70, 113, 58, c.piano);
  r.fill(rect(84, 70, 42, 6), c.piano);
  r.fill(ellipse(126, 73, 4, 3, -Math.PI / 2, Math.PI / 2, 8), c.piano);
  r.fill(rect(78, 69, 7, 3), c.keys);
  for (let x = 79; x < 85; x += 2) r.dot(x, 69, c.piano);
  r.fill(rect(87, 76, 2, 11), c.piano);
  r.fill(rect(122, 76, 2, 11), c.piano);
  r.fill(rect(104, 76, 2, 8), c.pianoL);

  // The timpani, its mallets rolling on the drumhead.
  r.fill(ellipse(34, 78, 13, 12, 0, Math.PI, 14), c.drum, c.drumL, 5);
  r.fill(ellipse(34, 78, 13, 3, 0, Math.PI * 2, 18), c.head);
  r.line(24, 87, 21, 96, c.pianoL);
  r.line(44, 87, 47, 96, c.pianoL);
  const roll = Math.abs(wave(f, 6)) * 3;
  const roll2 = Math.abs(wave(f, 6, 1.6)) * 3;
  r.line(18, 64 - roll, 29, 76 - roll, c.piano);
  r.fill(ellipse(29, 76 - roll, 1.6, 1.4, 0, Math.PI * 2, 8), c.keys);
  r.line(50, 64 - roll2, 39, 76 - roll2, c.piano);
  r.fill(ellipse(39, 76 - roll2, 1.6, 1.4, 0, Math.PI * 2, 8), c.keys);
}

// ---------------------------------------------------------------------------
// 47. 1812 Overture: Moscow's golden-domed cathedral, a cannon firing,
//     a bell swinging in the tower and fireworks over the city
// ---------------------------------------------------------------------------

const overture1812C = palette({
  s0: "#1a1838",
  s1: "#33295a",
  s2: "#5a3a68",
  wall: "#ece6d8",
  wallS: "#b8ae9c",
  gold: "#e0b040",
  goldD: "#a87a20",
  roof: "#2a2430",
  ground: "#3a3028",
  groundL: "#5a4a3a",
  iron: "#1e1e22",
  ironL: "#4a4a52",
  wood: "#6a4424",
  smoke: "#a8a0a8",
  flash: "#ffd070",
  red: "#e04a3a",
  blue: "#7ab0f0",
});
const overture1812SkyC = fracture(510, [[overture1812C.c.s0, overture1812C.c.s1], [overture1812C.c.s1, overture1812C.c.s2], [overture1812C.c.s1, overture1812C.c.s0]], 4, [-8, -8, 168, 70]);
const overture1812GroundC = fracture(513, [[overture1812C.c.ground, overture1812C.c.groundL], [overture1812C.c.groundL, overture1812C.c.ground]], 3, [-8, 74, 168, 108]);

function overture1812Dome(r: Raster, x: number, y: number, w: number, h: number) {
  const { c } = overture1812C;
  r.fill(rect(x - w * 0.7, y, w * 1.4, h * 0.9), c.wall, c.wallS, 4);
  r.fill(ellipse(x, y, w, h, Math.PI, Math.PI * 2, 14), c.gold, c.goldD, 4);
  r.fill([[x - 1, y - h], [x + 1, y - h], [x, y - h - 4]], c.gold);
  r.line(x, y - h - 7, x, y - h - 2, c.gold);
  r.line(x - 2, y - h - 5, x + 2, y - h - 5, c.gold);
}

function renderOverture1812C(r: Raster, f: Frame) {
  const { c } = overture1812C;
  paintPlanes(r, overture1812SkyC, f);

  // Fireworks bursting and fading over the city.
  for (let k = 0; k < 3; k++) {
    const p = f.still ? 0.5 : (f.t * 0.12 + k / 3) % 1;
    const [bx, by] = [[30, 16], [74, 10], [148, 18]][k];
    const col = [c.flash, c.red, c.blue][k];
    const rad = 3 + p * 8;
    if (p < 0.85) for (let a = 0; a < 10; a++) {
      const ang = (a / 10) * Math.PI * 2 + k;
      r.dot(bx + Math.cos(ang) * rad, by + Math.sin(ang) * rad * 0.8, col);
      r.dot(bx + Math.cos(ang) * rad * 0.6, by + Math.sin(ang) * rad * 0.5, col);
    }
  }

  // The cathedral: a white cube under five golden domes.
  r.fill(rect(76, 44, 50, 32), c.wall, c.wallS, 3);
  for (let x = 80; x < 124; x += 8) r.fill([...ellipse(x + 3, 54, 3, 4, Math.PI, Math.PI * 2, 8), [x + 6, 64], [x, 64]], c.roof);
  overture1812Dome(r, 101, 34, 11, 12);
  overture1812Dome(r, 82, 42, 5, 6);
  overture1812Dome(r, 120, 42, 5, 6);

  // The bell tower, its bell swinging.
  r.fill(rect(134, 30, 12, 46), c.wall, c.wallS, 5);
  overture1812Dome(r, 140, 30, 5, 6);
  r.fill(rect(136, 38, 8, 10), c.roof);
  const sw = wave(f, 1.2) * 0.5;
  r.fill(place([[-2.5, 0], [2.5, 0], [3.5, 6], [-3.5, 6]], 140, 39, sw), c.gold, c.goldD, 4);
  paintPlanes(r, overture1812GroundC, f);

  // The cannon, recoiling as it fires, smoke rolling out across the ground.
  const fire = f.still ? 0 : (f.t * 0.35) % 1;
  const kick = fire < 0.1 ? 2 : 0;
  const barrel = place([[-2, -4], [30, -2.5], [31, -3.5], [31, 3.5], [30, 2.5], [-2, 4]], 14 - kick, 80, -0.3);
  r.fill(barrel, c.ironL, c.smoke, 3);
  r.stroke(barrel, c.iron);
  r.fill([[8 - kick, 92], [30 - kick, 92], [24 - kick, 82], [12 - kick, 84]], c.wood);
  r.fill(ellipse(20 - kick, 90, 7, 7, 0, Math.PI * 2, 16), c.wood, c.goldD, 3);
  r.stroke(ellipse(20 - kick, 90, 7, 7, 0, Math.PI * 2, 16), c.iron);
  r.fill(ellipse(20 - kick, 90, 2, 2, 0, Math.PI * 2, 8), c.iron);
  if (fire < 0.15) r.fill(ellipse(47, 70, 4, 3, 0, Math.PI * 2, 10), c.flash);
  for (let k = 0; k < 5; k++) {
    const p = f.still ? k / 5 : (fire + k / 5) % 1;
    r.fill(ellipse(48 + p * 22, 68 - p * 10, 2 + p * 5, 1.5 + p * 3, 0, Math.PI * 2, 10), c.smoke, c.s2, Math.round(p * 10));
  }
}

// ---------------------------------------------------------------------------
// 48. Romeo and Juliet: Juliet on her moonlit balcony, Romeo below in the
//     garden, and the crossed swords of the feuding families
// ---------------------------------------------------------------------------

const romeoJulietC = palette({
  s0: "#0e1430",
  s1: "#1e2650",
  s2: "#34306a",
  moon: "#f2ecc8",
  stone: "#a89a8a",
  stoneS: "#6e6258",
  leaf: "#16301e",
  leafL: "#2a5032",
  rose: "#c8304a",
  dress: "#ece8f0",
  cloak: "#5a2a5a",
  cloakL: "#8a3a6a",
  skin: "#e0b898",
  hair: "#3a2418",
  steel: "#d0d4dc",
  hilt: "#c8a040",
});
const romeoJulietSkyC = fracture(520, [[romeoJulietC.c.s0, romeoJulietC.c.s1], [romeoJulietC.c.s1, romeoJulietC.c.s2], [romeoJulietC.c.s1, romeoJulietC.c.s0]], 4, [-8, -8, 168, 64]);
const romeoJulietGardenC = fracture(523, [[romeoJulietC.c.leaf, romeoJulietC.c.leafL], [romeoJulietC.c.leafL, romeoJulietC.c.leaf]], 4, [-8, 70, 168, 108]);

function renderRomeoJulietC(r: Raster, f: Frame) {
  const { c } = romeoJulietC;
  paintPlanes(r, romeoJulietSkyC, f);
  r.fill(ellipse(70, 16, 7, 7, 0, Math.PI * 2, 20), c.moon);
  for (let k = 0; k < 8; k++) if (f.still || wave(f, 0.7, k * 2.1) > -0.3) r.dot(14 + k * 17, 6 + ((k * 7) % 11), c.moon);

  // The Capulets' house, with Juliet's balcony.
  r.fill(rect(106, 6, 58, 94), c.stone, c.stoneS, 5);
  r.fill([...ellipse(124, 30, 7, 6, Math.PI, Math.PI * 2, 10), [131, 44], [117, 44]], c.s0);
  r.fill(rect(104, 44, 36, 3), c.stoneS);
  for (let x = 106; x < 140; x += 4) r.fill(rect(x, 47, 2, 8), c.stone);
  r.fill(rect(104, 55, 36, 2), c.stoneS);
  r.fill([[110, 57], [134, 57], [128, 62], [116, 62]], c.stoneS);

  // Juliet leans out in a pale gown.
  const lean = wave(f, 0.3) * 0.8;
  r.fill([[119 + lean, 34], [127 + lean, 34], [129, 47], [117, 47]], c.dress);
  r.fill(ellipse(123 + lean, 31, 2.5, 3, 0, Math.PI * 2, 10), c.skin);
  r.fill(ellipse(123 + lean, 29.5, 3, 2, Math.PI, Math.PI * 2, 8), c.hair);
  r.line(119 + lean, 37, 113 + lean, 44, c.skin);

  // Ivy and roses climb the wall.
  for (let k = 0; k < 14; k++) {
    const y = 96 - k * 4;
    r.fill(ellipse(104 + ((k * 3) % 5), y, 2.5, 2, 0, Math.PI * 2, 8), c.leafL);
    if (k % 3 === 0) r.dot(105, y - 1, c.rose);
  }
  paintPlanes(r, romeoJulietGardenC, f);

  // Romeo in the garden below, reaching up.
  const reach = wave(f, 0.4) * 2;
  r.fill([[56, 66], [66, 66], [70, 92], [52, 92]], c.cloak, c.cloakL, 4);
  r.fill(ellipse(61, 62, 3, 3.5, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(61, 60, 3.4, 2.2, Math.PI, Math.PI * 2, 8), c.hair);
  r.line(65, 68, 80 + reach, 54 - reach, c.cloakL);
  r.line(66, 69, 81 + reach, 55 - reach, c.cloakL);
  r.dot(81 + reach, 53 - reach, c.skin);

  // Two crossed swords: the feud between the Montagues and the Capulets.
  r.line(12, 18, 40, 46, c.steel);
  r.line(13, 18, 41, 46, c.steel);
  r.line(40, 18, 12, 46, c.steel);
  r.line(41, 18, 13, 46, c.steel);
  r.line(34, 36, 42, 42, c.hilt);
  r.line(18, 36, 10, 42, c.hilt);
  r.fill(ellipse(41, 46, 2, 2, 0, Math.PI * 2, 8), c.hilt);
  r.fill(ellipse(12, 46, 2, 2, 0, Math.PI * 2, 8), c.hilt);
}

// ---------------------------------------------------------------------------
// 49. The Blue Danube: the river winding past Vienna at dawn, a couple
//     waltzing on a terrace and an autograph fan
// ---------------------------------------------------------------------------

const blueDanubeC = palette({
  s0: "#f4d8b8",
  s1: "#f8e8d0",
  s2: "#d8c8e0",
  sun: "#fff4d8",
  hill: "#6a8a6a",
  hillL: "#8aa880",
  hillF: "#4a6a52",
  river: "#3a6ab0",
  riverL: "#7aa8e0",
  spire: "#5a4a48",
  stone: "#e8dcc8",
  stoneS: "#b8a890",
  gown: "#a8c8f0",
  gownL: "#e0ecfa",
  coat: "#1a1a28",
  skin: "#e8c0a0",
  fan: "#f8f0e0",
  ink: "#2a2430",
});
const blueDanubeSkyC = fracture(530, [[blueDanubeC.c.s0, blueDanubeC.c.s1], [blueDanubeC.c.s1, blueDanubeC.c.s2], [blueDanubeC.c.s1, blueDanubeC.c.sun]], 3, [-8, -8, 168, 40]);
const blueDanubeTerraceC = fracture(533, [[blueDanubeC.c.stone, blueDanubeC.c.stoneS], [blueDanubeC.c.stoneS, blueDanubeC.c.stone]], 3, [-8, 80, 168, 108]);

function renderBlueDanubeC(r: Raster, f: Frame) {
  const { c } = blueDanubeC;
  paintPlanes(r, blueDanubeSkyC, f);
  r.fill(ellipse(124, 30, 9, 9, Math.PI, Math.PI * 2, 14), c.sun);

  // Rolling hills, and a city of spires on the far bank.
  r.fill([[-4, 44], [20, 30], [50, 36], [80, 28], [110, 34], [140, 26], [164, 32], [164, 60], [-4, 60]], c.hill, c.hillL, 5);
  for (const [x, h] of [[54, 12], [60, 7], [66, 16], [72, 8], [78, 10]]) {
    r.fill(rect(x, 42 - h, 4, h + 2), c.spire);
    r.fill([[x, 42 - h], [x + 4, 42 - h], [x + 2, 36 - h]], c.spire);
  }
  r.fill([[-4, 52], [40, 46], [90, 54], [130, 48], [164, 54], [164, 66], [-4, 66]], c.hillF);

  // The river, sweeping in a wide curve towards us, its ripples moving.
  const river: Pt[] = [[96, 50], [112, 50], [96, 60], [70, 70], [56, 82], [70, 92], [26, 92], [20, 80], [44, 66], [80, 56]];
  r.fill(river, c.river);
  for (let k = 0; k < 10; k++) {
    const p = f.still ? k / 10 : (f.t * 0.04 + k / 10) % 1;
    const y = 52 + p * 38;
    const x = 100 - p * 62 + Math.sin(p * 5) * 4;
    r.fill(rect(x - 1 - p * 3, y, 2 + p * 6, 1), c.riverL);
  }
  paintPlanes(r, blueDanubeTerraceC, f);
  r.fill(rect(-1, 78, 162, 2), c.stoneS);
  for (let x = 2; x < 160; x += 6) r.fill(rect(x, 72, 2, 6), c.stone);
  r.fill(rect(-1, 71, 162, 2), c.stone);

  // A couple turning in the waltz.
  const turn = wave(f, 0.9) * 2;
  const dx = 116 + turn;
  r.fill([[dx - 2, 68], [dx + 4, 68], [dx + 12, 94], [dx - 10, 94]], c.gown, c.gownL, 5);
  r.fill(ellipse(dx + 1, 64, 2.5, 3, 0, Math.PI * 2, 10), c.skin);
  r.fill([[dx + 6, 62], [dx + 12, 62], [dx + 13, 84], [dx + 5, 84]], c.coat);
  r.fill(rect(dx + 6, 84, 2, 10), c.coat);
  r.fill(rect(dx + 10, 84, 2, 10), c.coat);
  r.fill(ellipse(dx + 9, 58, 2.5, 3, 0, Math.PI * 2, 10), c.skin);
  r.line(dx + 4, 66, dx + 7, 64, c.coat);

  // A lady's autograph fan, open, with a few bars of music written on it.
  r.fill(ellipse(34, 98, 22, 18, Math.PI * 1.05, Math.PI * 1.95, 14).concat([[34, 98]]), c.fan);
  for (let k = 0; k <= 8; k++) {
    const a = Math.PI * 1.05 + k * 0.1125 * Math.PI;
    r.line(34 + Math.cos(a) * 6, 98 + Math.sin(a) * 5, 34 + Math.cos(a) * 22, 98 + Math.sin(a) * 18, c.stoneS);
  }
  r.stroke(ellipse(34, 98, 22, 18, Math.PI * 1.05, Math.PI * 1.95, 14), c.stoneS, false);
  r.stroke(ellipse(34, 98, 15, 12, Math.PI * 1.2, Math.PI * 1.8, 10), c.gown, false);
  r.stroke(ellipse(34, 98, 17, 14, Math.PI * 1.2, Math.PI * 1.8, 10), c.gown, false);
  for (let k = 0; k < 5; k++) {
    const a = Math.PI * 1.25 + k * 0.12 * Math.PI;
    r.fill(ellipse(34 + Math.cos(a) * 16, 98 + Math.sin(a) * 13, 1.2, 1, 0, Math.PI * 2, 6), c.ink);
  }
  r.fill(ellipse(34, 98, 3, 3, 0, Math.PI * 2, 8), c.ink);
}

// ---------------------------------------------------------------------------
// 50. The Hebrides: Fingal's Cave on Staffa, its basalt columns over a
//     rolling sea, and a small boat bringing visitors
// ---------------------------------------------------------------------------

const hebridesC = palette({
  s0: "#8a98a8",
  s1: "#b8c4cc",
  s2: "#dce2e4",
  basalt: "#2a2a30",
  basaltL: "#4a4c56",
  basaltH: "#6a6e7a",
  cave: "#0e0e14",
  grass: "#5a7a4a",
  sea: "#2a4a5a",
  seaL: "#4a7484",
  foam: "#e8eef0",
  boat: "#6a3a1e",
  sail: "#e0d8c0",
  gull: "#f4f4f4",
});
const hebridesSkyC = fracture(540, [[hebridesC.c.s0, hebridesC.c.s1], [hebridesC.c.s1, hebridesC.c.s2], [hebridesC.c.s1, hebridesC.c.s0]], 4, [-8, -8, 168, 50]);
const hebridesSeaC = fracture(543, [[hebridesC.c.sea, hebridesC.c.seaL], [hebridesC.c.seaL, hebridesC.c.sea]], 4, [-8, 62, 168, 108]);

function renderHebridesC(r: Raster, f: Frame) {
  const { c } = hebridesC;
  paintPlanes(r, hebridesSkyC, f);

  // The island: a grass cap over rows of six-sided basalt columns.
  r.fill([[-4, 14], [30, 8], [80, 10], [104, 18], [104, 24], [-4, 24]], c.grass);
  r.fill(rect(-4, 20, 108, 46), c.basalt);
  for (let x = -2; x < 104; x += 5) {
    const top = 20 + ((x * 7) % 5);
    r.fill(rect(x, top, 4, 46), c.basaltL, c.basalt, 5);
    r.line(x + 4, top, x + 4, 66, c.basalt);
    r.dot(x + 1, top, c.basaltH);
  }
  // The great arch of the cave, dark inside.
  r.fill([...ellipse(56, 66, 16, 34, Math.PI, Math.PI * 2, 18)], c.cave);
  for (let k = 0; k < 5; k++) r.line(44 + k * 6, 66, 44 + k * 6, 50 - Math.abs(k - 2) * 5, c.basaltL);
  r.fill(ellipse(56, 66, 16, 34, Math.PI * 1.15, Math.PI * 1.85, 14).concat([[56, 40]]), c.cave);

  // Gulls wheeling over the cliff.
  for (let k = 0; k < 3; k++) {
    const p = f.still ? k / 3 : (f.t * 0.03 + k / 3) % 1;
    const gx = 110 + Math.cos(p * Math.PI * 2) * 22;
    const gy = 16 + Math.sin(p * Math.PI * 2) * 6;
    const flap = wave(f, 3, k) > 0 ? 1 : 0;
    r.line(gx - 3, gy - flap, gx, gy, c.gull);
    r.line(gx, gy, gx + 3, gy - flap, c.gull);
  }

  // The sea rolling in, waves breaking into the cave mouth.
  paintPlanes(r, hebridesSeaC, f);
  for (let k = 0; k < 6; k++) {
    const y = 68 + k * 5;
    const off = f.still ? 0 : (f.t * (4 + k)) % 24;
    for (let x = -24 + off; x < 164; x += 24) {
      r.stroke(ellipse(x + k * 5, y, 6, 2, Math.PI, Math.PI * 2, 6), c.foam, false);
    }
  }
  r.fill(ellipse(56, 66, 15, 2, 0, Math.PI * 2, 12), c.foam, c.seaL, 6);

  // A small sailing boat rising and falling on the swell.
  const bob = wave(f, 0.7) * 1.5;
  r.fill([[118, 64 + bob], [140, 64 + bob], [136, 69 + bob], [122, 69 + bob]], c.boat);
  r.line(129, 64 + bob, 129, 46 + bob, c.boat);
  r.fill([[130, 47 + bob], [130, 62 + bob], [140, 62 + bob]], c.sail);
  r.fill([[128, 49 + bob], [128, 62 + bob], [120, 62 + bob]], c.sail, c.s1, 4);
}

// ---------------------------------------------------------------------------
// 51. Orpheus in the Underworld: can-can dancers kicking on a theatre stage,
//     Olympus in the clouds above, the flames of the underworld below
// ---------------------------------------------------------------------------

const orpheusC = palette({
  back: "#2a0e18",
  backL: "#4a1a28",
  curtain: "#a01828",
  curtainD: "#600c18",
  gold: "#e8b840",
  cloud: "#f0e8f0",
  cloudS: "#c8b8d0",
  sky: "#7a8ac8",
  stage: "#6a3a1e",
  stageL: "#8a5428",
  skirt: "#f8f4f0",
  frill: "#e83a6a",
  stock: "#141014",
  skin: "#f0c8a8",
  flame: "#f07a20",
  flameL: "#ffd040",
  violin: "#a8541a",
  violinD: "#5a2a0e",
});
const orpheusBackC = fracture(550, [[orpheusC.c.back, orpheusC.c.backL], [orpheusC.c.backL, orpheusC.c.back]], 4, [-8, -8, 168, 76]);
const orpheusStageC = fracture(553, [[orpheusC.c.stage, orpheusC.c.stageL], [orpheusC.c.stageL, orpheusC.c.stage]], 3, [-8, 76, 168, 108]);

function orpheusDancer(r: Raster, f: Frame, x: number, phase: number) {
  const { c } = orpheusC;
  const kick = f.still ? 0.5 : (Math.sin(f.t * 2.4 + phase) + 1) / 2;
  r.fill(ellipse(x, 48, 2.5, 3, 0, Math.PI * 2, 10), c.skin);
  r.fill(ellipse(x, 46, 3, 2, Math.PI, Math.PI * 2, 8), c.stock);
  r.fill(rect(x - 2, 51, 4, 8), c.stock);
  // The skirt flips up with each kick, showing its frills.
  r.fill([[x - 2, 58], [x + 2, 58], [x + 9, 60 - kick * 6], [x + 6, 66], [x - 6, 66]], c.skirt, c.frill, 5);
  r.stroke([[x + 9, 60 - kick * 6], [x + 6, 66], [x - 6, 66]], c.frill, false);
  r.line(x - 1, 66, x - 2, 78, c.stock);
  r.line(x, 66, x - 1, 78, c.stock);
  r.line(x + 1, 64, x + 4 + kick * 6, 76 - kick * 22, c.stock);
  r.line(x + 2, 64, x + 5 + kick * 6, 76 - kick * 22, c.stock);
  r.line(x - 2, 52, x - 7, 56, c.skin);
}

function renderOrpheusC(r: Raster, f: Frame) {
  const { c } = orpheusC;
  paintPlanes(r, orpheusBackC, f);

  // Olympus: the gods' clouds, painted on the backdrop.
  r.fill(rect(30, 4, 100, 26), c.sky);
  for (let k = 0; k < 6; k++) r.fill(ellipse(40 + k * 16, 24 + (k % 2) * 2, 10, 6, 0, Math.PI * 2, 14), c.cloud, c.cloudS, 4);
  r.fill([[72, 18], [88, 18], [86, 10], [74, 10]], c.gold);
  for (let x = 74; x < 88; x += 3) r.line(x, 10, x, 18, c.cloudS);

  // The flames of the underworld leaping at the back of the stage.
  for (let k = 0; k < 12; k++) {
    const h = 8 + Math.abs(wave(f, 2.2, k * 1.9)) * 8;
    const x = 20 + k * 11;
    r.fill([[x - 5, 76], [x + 5, 76], [x, 76 - h]], c.flame);
    r.fill([[x - 2, 76], [x + 2, 76], [x, 76 - h * 0.5]], c.flameL);
  }
  paintPlanes(r, orpheusStageC, f);
  for (let x = 4; x < 160; x += 10) r.fill(ellipse(x, 98, 2, 1, 0, Math.PI * 2, 6), c.flameL);

  // The line of can-can dancers.
  for (let k = 0; k < 4; k++) orpheusDancer(r, f, 54 + k * 16, k * 0.5);

  // Orpheus's violin, resting at the edge of the stage.
  r.fill(place(ellipse(0, 0, 7, 5.5, 0, Math.PI * 2, 14), 26, 86, 0.46), c.violin, c.violinD, 3);
  r.fill(place(ellipse(0, 0, 5.5, 4.5, 0, Math.PI * 2, 14), 32, 76, 0.46), c.violin, c.violinD, 3);
  r.fill([[27, 82], [32, 81], [33, 80], [28, 83]], c.violinD);
  thick(r, 34, 72, 43, 54, c.violinD);
  r.fill(ellipse(44, 52, 2, 2, 0, Math.PI * 2, 8), c.violinD);
  r.line(24, 90, 41, 56, c.gold);
  r.line(14, 70, 44, 92, c.cloud);

  // Red velvet curtains, gathered with gold cords.
  r.fill([[-4, -4], [26, -4], [18, 30], [10, 100], [-4, 100]], c.curtain, c.curtainD, 5);
  r.fill([[164, -4], [134, -4], [142, 30], [150, 100], [164, 100]], c.curtain, c.curtainD, 5);
  for (let x = 0; x < 160; x += 8) r.fill(ellipse(x + 4, 0, 5, 4, 0, Math.PI, 8), c.curtain);
  r.line(10, 36, 20, 36, c.gold);
  r.line(140, 36, 150, 36, c.gold);
}

// ---------------------------------------------------------------------------
// 52. Il trovatore, Anvil Chorus: Gypsies at their anvils in a mountain camp at dawn
// ---------------------------------------------------------------------------

const anvilC = palette({
  s0: "#3a2a4e",
  s1: "#a4506a",
  s2: "#ee9a5e",
  sun: "#ffe2a2",
  mtn: "#3e2a44",
  mtnL: "#5e3a52",
  ground: "#3a2a20",
  groundL: "#5a4030",
  iron: "#24242c",
  ironL: "#70707e",
  skin: "#c08860",
  red: "#b02a2a",
  shirt: "#e6d6b4",
  fire: "#ff9030",
  fireL: "#ffe070",
  tent: "#8a5a3a",
});
const anvilSkyC = fracture(560, [[anvilC.c.s0, anvilC.c.s1], [anvilC.c.s1, anvilC.c.s2], [anvilC.c.s1, anvilC.c.s0]], 3, [-8, -8, 168, 52]);
const anvilGroundC = fracture(561, [[anvilC.c.ground, anvilC.c.groundL], [anvilC.c.groundL, anvilC.c.ground]], 3, [-8, 64, 168, 108]);

function anvilIronC(r: Raster, x: number, y: number) {
  const { c } = anvilC;
  r.fill([[x - 8, y - 8], [x + 7, y - 8], [x + 13, y - 7], [x + 7, y - 5], [x - 8, y - 5]], c.iron);
  r.fill(rect(x - 8, y - 8, 15, 1), c.ironL);
  r.fill([[x - 3, y - 5], [x + 3, y - 5], [x + 2, y - 1], [x - 2, y - 1]], c.iron);
  r.fill([[x - 6, y - 1], [x + 6, y - 1], [x + 7, y + 2], [x - 7, y + 2]], c.iron);
}

/** A Gypsy smith beside his anvil; `lift` 1 is the hammer high, 0 is the blow. */
function anvilSmithC(r: Raster, x: number, y: number, lift: number, dir: 1 | -1) {
  const { c } = anvilC;
  thick(r, x - 2, y + 12, x - 4, y + 24, c.iron);
  thick(r, x + 1, y + 12, x + 3, y + 24, c.iron);
  r.fill([[x - 4, y], [x + 4, y], [x + 3, y + 13], [x - 3, y + 13]], c.shirt);
  r.fill(rect(x - 4, y + 9, 8, 2), c.red);
  r.fill(ellipse(x, y - 4, 3, 3.5, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(x, y - 6, 3.4, 2.2, Math.PI, Math.PI * 2, 8), c.red);
  // The hammer arm swings from high overhead down to the anvil.
  const a = -0.25 - lift * 1.9;
  const hx = x + dir * Math.cos(a) * 13;
  const hy = y + 2 + Math.sin(a) * 13;
  thick(r, x + dir * 2, y + 2, hx, hy, c.skin);
  // The handle runs on past the fist to a heavy square head.
  const ex = x + dir * Math.cos(a) * 20;
  const ey = y + 2 + Math.sin(a) * 20;
  r.line(hx, hy, ex, ey, c.tent);
  r.fill(place(rect(-3, -2.5, 6, 5), ex, ey, a), c.iron);
  r.fill(place(rect(-3, -2.5, 6, 1), ex, ey, a), c.ironL);
}

function renderAnvilChorusC(r: Raster, f: Frame) {
  const { c } = anvilC;
  paintPlanes(r, anvilSkyC, f);

  // Dawn breaks over the mountains of Biscay.
  const rise = f.still ? 0 : Math.min(4, (f.t * 0.02) % 8);
  r.fill(ellipse(118, 44 - rise, 10, 10, 0, Math.PI * 2, 24), c.sun, c.s2, 3);
  r.fill([[-4, 64], [18, 36], [34, 48], [58, 28], [84, 52], [104, 38], [128, 56], [150, 40], [164, 50], [164, 66], [-4, 66]], c.mtn, c.mtnL, 4);
  paintPlanes(r, anvilGroundC, f);

  // The camp: a tent, and a fire that has burned through the night.
  r.fill([[2, 72], [20, 44], [38, 72]], c.tent, c.groundL, 3);
  r.fill([[16, 72], [20, 56], [24, 72]], c.iron);
  for (let k = 0; k < 3; k++) r.line(38 + k * 4, 92, 50 - k * 3, 86, c.groundL);
  const fl = wave(f, 3.1);
  r.fill([[38, 90], [41, 80 - fl], [44, 86], [46, 76 + fl], [49, 85], [52, 81 - fl], [54, 90]], c.fire);
  r.fill([[42, 90], [45, 83 + fl], [47, 87], [50, 84 - fl], [51, 90]], c.fireL);

  // Two smiths beat out the rhythm, one after the other.
  const lift1 = f.still ? 1 : (Math.cos(f.t * 2.6) + 1) / 2;
  const lift2 = f.still ? 0 : (Math.cos(f.t * 2.6 + Math.PI) + 1) / 2;
  anvilIronC(r, 84, 86);
  anvilSmithC(r, 70, 62, lift1, 1);
  anvilIronC(r, 128, 86);
  anvilSmithC(r, 142, 62, lift2, -1);

  // Sparks fly from whichever anvil was just struck.
  const sparks = (x: number, lift: number, seed: number) => {
    if (lift > 0.3) return;
    const step = f.still ? 0 : Math.floor(f.t * 8);
    for (let k = 0; k < 7; k++) {
      const h = hash(k + seed, step);
      r.dot(x - 6 + h * 14, 74 - hash(step, k + seed) * 9, k % 2 ? c.fireL : c.fire);
    }
  };
  sparks(84, lift1, 3);
  sparks(128, lift2, 11);
}

// ---------------------------------------------------------------------------
// 53. La traviata, Libiamo: a toast under the chandelier at Violetta's party
// ---------------------------------------------------------------------------

const libC = palette({
  w0: "#3e1420",
  w1: "#5e2230",
  w2: "#7a3038",
  gold: "#d0a448",
  goldL: "#f4dc90",
  flame: "#fff2b8",
  gown: "#f2eadc",
  gownS: "#c4b8a2",
  black: "#141016",
  skin: "#e2b28e",
  hair: "#3a2216",
  champ: "#f0d470",
  glass: "#cfe0e6",
  cloth: "#e6ddcc",
  leaf: "#2e5a2a",
  curtain: "#8a1e2a",
});
const libWallC = fracture(570, [[libC.c.w0, libC.c.w1], [libC.c.w1, libC.c.w2], [libC.c.w1, libC.c.w0]], 4);

function libGlassC(r: Raster, x: number, y: number, f: Frame, phase: number) {
  const { c } = libC;
  r.fill([[x - 2, y - 4], [x + 2, y - 4], [x + 1, y], [x - 1, y]], c.glass, c.champ, 8);
  r.line(x, y, x, y + 3, c.glass);
  r.line(x - 1, y + 3, x + 1, y + 3, c.glass);
  for (let k = 0; k < 2; k++) {
    const p = f.still ? 0.4 + k * 0.3 : (f.t * 0.5 + k * 0.5 + phase) % 1;
    r.dot(x + (k ? 1 : -1), y - 5 - p * 6, c.goldL);
  }
}

function renderLibiamoC(r: Raster, f: Frame) {
  const { c } = libC;
  paintPlanes(r, libWallC, f);

  // Heavy curtains frame the salon.
  r.fill([[-4, -4], [22, -4], [16, 40], [24, 100], [-4, 100]], c.curtain, c.w0, 5);
  r.fill([[164, -4], [138, -4], [144, 40], [136, 100], [164, 100]], c.curtain, c.w0, 5);
  r.line(12, 0, 8, 98, c.w0);
  r.line(148, 0, 152, 98, c.w0);

  // The chandelier sways a little; its candles flicker.
  const sway = wave(f, 0.5) * 1.5;
  r.line(80, 0, 80 + sway, 8, c.gold);
  r.fill(ellipse(80 + sway, 14, 16, 4, 0, Math.PI, 14), c.gold, c.goldL, 3);
  r.fill(ellipse(80 + sway, 13, 16, 2, 0, Math.PI * 2, 14), c.goldL);
  for (let k = -3; k <= 3; k++) {
    const x = 80 + sway + k * 5;
    r.line(x, 9, x, 12, c.gown);
    r.dot(x, 8 - (wave(f, 5, k) > 0.5 ? 1 : 0), c.flame);
  }
  for (let k = -2; k <= 2; k++) r.dot(80 + sway + k * 6, 19, c.goldL);

  // Guests in the shadows behind.
  for (const [x, h] of [[34, 30], [46, 28], [114, 29], [126, 31]] as [number, number][]) {
    r.fill(ellipse(x, h + 18, 3, 3.5, 0, Math.PI * 2, 10), c.w0);
    r.fill([[x - 5, h + 22], [x + 5, h + 22], [x + 6, h + 44], [x - 6, h + 44]], c.w0);
  }

  // Violetta in white, Alfredo in black, raising their glasses to each other.
  const lift = wave(f, 0.7) * 2;
  r.fill([[54, 46], [62, 46], [72, 84], [44, 84]], c.gown, c.gownS, 4);
  r.fill([[54, 46], [62, 46], [60, 56], [56, 56]], c.gownS);
  r.fill(ellipse(58, 40, 3.5, 4, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(58, 37, 4, 3, Math.PI, Math.PI * 2, 8), c.hair);
  r.fill(ellipse(62, 37, 2, 2, 0, Math.PI * 2, 6), c.gown);
  thick(r, 61, 48, 72, 40 - lift, c.skin);
  libGlassC(r, 73, 38 - lift, f, 0);

  r.fill([[96, 44], [104, 44], [106, 70], [94, 70]], c.black);
  r.fill([[98, 44], [102, 44], [100, 52]], c.gown);
  thick(r, 96, 70, 95, 86, c.black);
  thick(r, 102, 70, 104, 86, c.black);
  r.fill(ellipse(100, 39, 3.5, 4, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(100, 36, 4, 2.5, Math.PI, Math.PI * 2, 8), c.hair);
  thick(r, 95, 47, 86, 40 + lift, c.black);
  libGlassC(r, 85, 38 + lift, f, 0.5);

  // The supper table, with glasses, a bottle and a white camellia.
  r.fill([[20, 84], [140, 84], [148, 100], [12, 100]], c.cloth, c.gownS, 3);
  r.fill(rect(24, 70, 4, 14), c.leaf);
  r.fill(rect(25, 66, 2, 4), c.leaf);
  r.dot(25, 72, c.goldL);
  for (const x of [36, 52, 108, 120]) libGlassC(r, x, 84, f, x * 0.01);
  r.line(124, 88, 136, 84, c.leaf);
  r.fill([[128, 87], [131, 84], [133, 88]], c.leaf);
  r.fill(ellipse(132, 82, 4, 3.5, 0, Math.PI * 2, 12), c.gown, c.gownS, 3);
  r.dot(132, 82, c.gownS);
}

// ---------------------------------------------------------------------------
// 54. Lohengrin, Bridal Chorus: Elsa and the Swan Knight led by torchlight to the bridal chamber
// ---------------------------------------------------------------------------

const briC = palette({
  st0: "#1e1a2a",
  st1: "#2e2a3e",
  st2: "#463e54",
  warm: "#f0b860",
  warmL: "#ffe0a0",
  white: "#f4f0e6",
  whiteS: "#c4c0cc",
  veil: "#dcdcea",
  armour: "#a8b0c0",
  armourD: "#5e6474",
  skin: "#e2b896",
  hair: "#d8b050",
  gown: "#6a3a5a",
  gownL: "#8e5276",
  flame: "#ff9a30",
  blue: "#3a5aa0",
});
const briHallC = fracture(580, [[briC.c.st0, briC.c.st1], [briC.c.st1, briC.c.st2], [briC.c.st1, briC.c.st0]], 4);

function briMaidC(r: Raster, f: Frame, x: number, y: number, phase: number) {
  const { c } = briC;
  const bob = wave(f, 0.8, phase) > 0.3 ? 1 : 0;
  r.fill([[x - 3, y - bob], [x + 3, y - bob], [x + 6, y + 26], [x - 6, y + 26]], c.gown, c.gownL, 4);
  r.fill(ellipse(x, y - 4 - bob, 2.6, 3, 0, Math.PI * 2, 10), c.skin);
  r.fill(ellipse(x, y - 6 - bob, 3, 2, Math.PI, Math.PI * 2, 8), c.hair);
  // A torch held high, its flame bending.
  r.line(x + 4, y + 8 - bob, x + 6, y - 8 - bob, c.armourD);
  const lean = wave(f, 3, phase);
  r.fill([[x + 4, y - 8 - bob], [x + 6 + lean, y - 15 - bob], [x + 8, y - 8 - bob]], c.flame);
  r.dot(x + 6, y - 10 - bob, c.warmL);
}

function renderBridalChorusC(r: Raster, f: Frame) {
  const { c } = briC;
  paintPlanes(r, briHallC, f);

  // A rose window and the pointed arch of the bridal chamber, warm inside.
  r.fill(ellipse(50, 18, 11, 11, 0, Math.PI * 2, 22), c.st2);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + (f.still ? 0 : f.t * 0.02);
    r.fill([[50, 18], [50 + Math.cos(a) * 10, 18 + Math.sin(a) * 10], [50 + Math.cos(a + 0.4) * 10, 18 + Math.sin(a + 0.4) * 10]], k % 2 ? c.blue : c.gownL);
  }
  r.stroke(ellipse(50, 18, 11, 11, 0, Math.PI * 2, 22), c.whiteS);
  r.fill([[112, 100], [112, 40], [118, 24], [130, 14], [142, 24], [148, 40], [148, 100]], c.warm, c.warmL, 4 + Math.round(wave(f, 0.6) * 2));
  r.stroke([[112, 100], [112, 40], [118, 24], [130, 14], [142, 24], [148, 40], [148, 100]], c.st0, false);
  // The bridal bed inside, with its canopy and pillows.
  r.fill([[116, 40], [144, 40], [140, 46], [120, 46]], c.gownL);
  r.line(120, 46, 120, 74, c.gown);
  r.line(140, 46, 140, 74, c.gown);
  r.fill(rect(120, 62, 20, 10), c.white, c.whiteS, 3);
  r.fill(rect(120, 56, 20, 6), c.gownL, c.gown, 4);
  r.fill(ellipse(124, 61, 3, 1.6, 0, Math.PI * 2, 8), c.white);
  r.fill(ellipse(136, 61, 3, 1.6, 0, Math.PI * 2, 8), c.white);
  r.fill(rect(-4, 92, 168, 12), c.st0, c.st1, 4);

  // The bridal pair walk slowly toward the chamber.
  const step = f.still ? 0 : wave(f, 0.25) * 3;
  const ex = 72 + step;
  r.fill([[ex - 4, 46], [ex + 4, 46], [ex + 9, 90], [ex - 13, 92]], c.white, c.whiteS, 3);
  r.fill([[ex - 4, 38], [ex - 1, 36], [ex - 18, 92], [ex - 24, 92]], c.veil, c.white, 6);
  r.fill(ellipse(ex, 40, 3.2, 3.8, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(ex, 37, 3.6, 2.2, Math.PI, Math.PI * 2, 8), c.hair);
  r.fill(ellipse(ex, 35, 3, 1.2, 0, Math.PI * 2, 8), c.white);

  const lx = 90 + step;
  r.fill([[lx - 4, 44], [lx + 4, 44], [lx + 5, 70], [lx - 5, 70]], c.armour, c.armourD, 4);
  thick(r, lx - 3, 70, lx - 4, 90, c.armourD);
  thick(r, lx + 1, 70, lx + 2, 90, c.armourD);
  r.fill(ellipse(lx, 39, 3.2, 3.8, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(lx, 36, 3.8, 2.6, Math.PI, Math.PI * 2, 8), c.armour);
  r.fill([[lx - 4, 44], [lx + 6, 44], [lx + 9, 80], [lx + 4, 82]], c.white, c.whiteS, 2);
  // His shield bears the swan that brought him.
  r.fill([[lx + 6, 54], [lx + 16, 54], [lx + 16, 64], [lx + 11, 72], [lx + 6, 64]], c.blue);
  r.fill(ellipse(lx + 11, 64, 3.5, 2, 0, Math.PI * 2, 10), c.white);
  r.line(lx + 13, 63, lx + 13, 58, c.white);
  r.dot(lx + 12, 58, c.white);
  thick(r, lx - 3, 50, ex + 3, 52, c.skin);

  // The bridesmaids follow with torches.
  briMaidC(r, f, 22, 62, 0);
  briMaidC(r, f, 40, 64, 1.7);
}

// ---------------------------------------------------------------------------
// 55. Flight of the Bumblebee: Prince Gvidon, turned into a bumblebee, flies over the sea
// ---------------------------------------------------------------------------

const bumC = palette({
  s0: "#8ec4e4",
  s1: "#b8dcee",
  cloud: "#eef6fa",
  sea: "#2a6a96",
  seaL: "#3e88b2",
  foam: "#d8eef6",
  isle: "#4a7a3a",
  wall: "#e8dcc0",
  dome: "#d8a030",
  domeG: "#3a8a5a",
  yellow: "#f4c020",
  black: "#141210",
  wing: "#e8f4fa",
  white: "#fafaf6",
  beak: "#e88a30",
  sail: "#f0e6cc",
  hull: "#6a3a22",
});
const bumSkyC = fracture(590, [[bumC.c.s0, bumC.c.s1], [bumC.c.s1, bumC.c.cloud], [bumC.c.s1, bumC.c.s0]], 3, [-8, -8, 168, 56]);
const bumSeaC = fracture(591, [[bumC.c.sea, bumC.c.seaL], [bumC.c.seaL, bumC.c.sea], [bumC.c.seaL, bumC.c.foam]], 4, [-8, 56, 168, 108]);

function renderBumblebeeC(r: Raster, f: Frame) {
  const { c } = bumC;
  paintPlanes(r, bumSkyC, f);
  paintPlanes(r, bumSeaC, f);

  // The island city of Prince Gvidon on the horizon, golden domes and white walls.
  r.fill([[-4, 58], [6, 48], [52, 46], [66, 58]], c.isle);
  r.fill(rect(10, 40, 36, 10), c.wall);
  for (let x = 10; x < 46; x += 4) r.fill(rect(x, 38, 2, 2), c.wall);
  for (const [x, h, col] of [[16, 8, c.dome], [28, 12, c.domeG], [40, 8, c.dome]] as [number, number, number][]) {
    r.fill(rect(x - 3, 40 - h, 6, h), c.wall);
    r.fill(ellipse(x, 40 - h, 4.5, 5, Math.PI, Math.PI * 2, 12), col);
    r.line(x, 40 - h - 5, x, 40 - h - 8, col);
  }

  // The tsar's ship, sailing for home.
  const roll = wave(f, 0.7) * 1.5;
  r.fill([[112, 70 + roll], [148, 70 - roll], [142, 78], [118, 78]], c.hull);
  r.line(130, 70, 130, 44, c.hull);
  r.fill([[131, 46], [146, 50 - roll], [146, 66 - roll], [131, 66]], c.sail, c.wing, 3);
  r.fill([[129, 48], [116, 52 + roll], [116, 66 + roll], [129, 66]], c.sail, c.wing, 3);
  r.fill([[130, 44], [136, 42], [130, 40]], c.beak);

  // The Swan-Bird who worked the magic, gliding below.
  const sx = 30 + wave(f, 0.3) * 3;
  r.fill(ellipse(sx, 84, 9, 4, 0, Math.PI * 2, 16), c.white);
  r.fill([[sx - 8, 82], [sx - 2, 80], [sx - 12, 76]], c.white);
  // A long curved neck: what makes a swan a swan.
  r.stroke([[sx + 6, 83], [sx + 9, 78], [sx + 9, 74], [sx + 7, 70], [sx + 8, 66]], c.white, false);
  r.stroke([[sx + 7, 83], [sx + 10, 78], [sx + 10, 74], [sx + 8, 70], [sx + 9, 66]], c.white, false);
  r.fill(ellipse(sx + 10, 65, 2.4, 1.8, 0, Math.PI * 2, 8), c.white);
  r.fill([[sx + 12, 64], [sx + 15, 66], [sx + 12, 66]], c.beak);
  r.dot(sx + 10, 64, c.black);
  r.line(sx - 8, 89, sx + 10, 89, c.foam);

  // The bumblebee zigzags at full speed, leaving a buzzing trail.
  const at = (t: number): Pt => [80 + Math.sin(t * 1.9) * 16 + Math.sin(t * 5.3) * 4, 40 + Math.sin(t * 2.7) * 9 + Math.cos(t * 6.1) * 3];
  const t0 = f.still ? 0.4 : f.t;
  for (let k = 8; k > 0; k--) {
    const [x, y] = at(t0 - k * 0.06);
    if (k % 2 === 0) r.dot(x, y, c.black);
  }
  const [bx, by] = at(t0);
  const flap = f.still ? 1 : Math.floor(f.t * 20) % 2;
  r.fill(ellipse(bx - 2, by - 5 - flap * 2, 4, 3, 0, Math.PI * 2, 10), c.wing);
  r.fill(ellipse(bx + 3, by - 5 - (1 - flap) * 2, 4, 3, 0, Math.PI * 2, 10), c.wing);
  r.fill(ellipse(bx, by, 7, 4.5, 0, Math.PI * 2, 16), c.yellow);
  for (const dx of [-3, 1, 5]) r.fill(rect(bx + dx, by - 4, 2, 9), c.black);
  r.fill(ellipse(bx - 8, by - 1, 3, 3, 0, Math.PI * 2, 10), c.black);
  r.dot(bx - 9, by - 2, c.white);
  r.line(bx - 9, by - 4, bx - 11, by - 7, c.black);
  r.line(bx + 7, by, bx + 9, by + 1, c.black);
}

// ---------------------------------------------------------------------------
// 56. Surprise Symphony, Andante: a London concert room, a dozing listener and the drum stroke
// ---------------------------------------------------------------------------

const surC = palette({
  w0: "#d8c8a4",
  w1: "#e8dcbc",
  w2: "#c4b088",
  gold: "#c89a40",
  goldL: "#f0d890",
  flame: "#fff4c0",
  copper: "#b0602a",
  copperL: "#d8884a",
  head: "#f0e6cc",
  coat: "#3a4a7a",
  coatL: "#566aa0",
  wig: "#f2f0ea",
  skin: "#e6b896",
  chair: "#7a2a2a",
  wood: "#5a3a22",
  black: "#1a1614",
  burst: "#fff8e0",
});
const surWallC = fracture(600, [[surC.c.w0, surC.c.w1], [surC.c.w1, surC.c.w2], [surC.c.w0, surC.c.w2]], 4);

function renderSurpriseC(r: Raster, f: Frame) {
  const { c } = surC;
  paintPlanes(r, surWallC, f);

  // Pilasters and a candle chandelier in the Hanover Square Rooms.
  for (const x of [8, 64, 150]) {
    r.fill(rect(x - 3, 0, 6, 88), c.w1, c.w2, 3);
    r.fill(rect(x - 4, 0, 8, 3), c.gold);
  }
  r.line(96, 0, 96, 6, c.gold);
  r.fill(ellipse(96, 10, 12, 3, 0, Math.PI, 12), c.gold, c.goldL, 4);
  for (let k = -2; k <= 2; k++) {
    r.line(96 + k * 5, 6, 96 + k * 5, 9, c.head);
    r.dot(96 + k * 5, 5 - (wave(f, 4, k) > 0.6 ? 1 : 0), c.flame);
  }
  r.fill(rect(-4, 86, 168, 18), c.wood, c.black, 3);

  // Once in a while, the drum: one loud stroke in a quiet tune.
  const cyc = f.still ? 7.2 : f.t % 8;
  const bang = cyc > 7 ? 1 - (cyc - 7) : 0;

  // A listener nods off in his chair... and starts awake.
  const nod = bang > 0 ? 0 : Math.min(3, cyc * 0.5);
  const jump = bang > 0 ? 3 : 0;
  r.fill([[24, 58], [50, 58], [50, 90], [24, 90]], c.chair);
  r.fill(rect(22, 40, 6, 50), c.chair);
  r.fill([[30, 54 - jump], [44, 54 - jump], [46, 76], [28, 76]], c.coat, c.coatL, 3);
  thick(r, 30, 76, 32, 90, c.black);
  thick(r, 40, 76, 42, 90, c.black);
  r.fill(ellipse(38, 46 - jump + nod, 5, 5.5, 0, Math.PI * 2, 14), c.skin);
  r.fill(ellipse(36, 44 - jump + nod, 6.5, 4.5, Math.PI * 0.9, Math.PI * 2.1, 12), c.wig);
  r.fill(ellipse(32, 50 - jump + nod, 2.5, 2, 0, Math.PI * 2, 8), c.wig);
  if (bang > 0) {
    r.fill(rect(39, 44 - jump, 2, 2), c.black);
    r.fill(rect(42, 44 - jump, 2, 2), c.black);
    r.fill(ellipse(41, 49 - jump, 1.5, 1.5, 0, Math.PI * 2, 6), c.black);
    thick(r, 44, 58 - jump, 52, 46 - jump, c.coat);
  } else {
    r.line(39, 45 + nod, 41, 45 + nod, c.black);
    r.line(42, 45 + nod, 44, 45 + nod, c.black);
    thick(r, 44, 60, 46, 70, c.coat);
  }

  // The kettledrum, its stick, and the burst of sound.
  r.fill(ellipse(112, 66, 18, 5, 0, Math.PI * 2, 20), c.head);
  r.fill(ellipse(112, 66, 18, 18, 0, Math.PI, 20), c.copper, c.copperL, 5);
  r.stroke(ellipse(112, 66, 18, 5, 0, Math.PI * 2, 20), c.gold);
  thick(r, 102, 82, 98, 90, c.black);
  thick(r, 122, 82, 126, 90, c.black);
  const sy = bang > 0 ? 62 : 46 + wave(f, 0.6) * 2;
  r.line(126, sy - 14, 116, sy, c.wood);
  r.fill(ellipse(116, sy, 2, 2, 0, Math.PI * 2, 8), c.head);
  if (bang > 0) {
    for (let k = 0; k < 9; k++) {
      const a = Math.PI + (k / 8) * Math.PI;
      const r0 = 22;
      const r1 = 22 + 10 * bang;
      r.line(112 + Math.cos(a) * r0, 62 + Math.sin(a) * r0 * 0.7, 112 + Math.cos(a) * r1, 62 + Math.sin(a) * r1 * 0.7, c.burst);
    }
  }

  // The tune on the stand: notes that tiptoe, then one fat chord.
  r.fill(rect(70, 30, 18, 14), c.head);
  r.line(79, 44, 79, 70, c.wood);
  for (let k = 0; k < 4; k++) r.line(71, 33 + k * 3, 87, 33 + k * 3, c.w2);
  for (let k = 0; k < 4; k++) r.dot(73 + k * 3, 39 - (k % 2) * 2, c.black);
  r.fill(rect(85, 33, 2, 7), c.black);
}

// ---------------------------------------------------------------------------
// 57. The Marriage of Figaro, Overture: Figaro measures the room while Susanna tries on her bonnet
// ---------------------------------------------------------------------------

const figC = palette({
  w0: "#e8d2a8",
  w1: "#f2e2c0",
  w2: "#d4b886",
  tile: "#b8603a",
  tileL: "#d07e52",
  sky: "#8ec8e8",
  sun: "#fff0b0",
  orange: "#f08a20",
  leaf: "#3a6a2a",
  wood: "#6a3e22",
  woodL: "#8e5a32",
  glass: "#bcd8e4",
  jacket: "#2e6a5a",
  skin: "#dca880",
  hair: "#2a1a12",
  dress: "#e6e0f0",
  bonnet: "#f6f2e6",
  rose: "#e0506a",
  ink: "#1e1612",
});
const figWallC = fracture(610, [[figC.c.w0, figC.c.w1], [figC.c.w1, figC.c.w2], [figC.c.w0, figC.c.w2]], 4, [-8, -8, 168, 70]);
const figFloorC = fracture(611, [[figC.c.tile, figC.c.tileL], [figC.c.tileL, figC.c.tile]], 3, [-8, 70, 168, 108]);

function renderFigaroC(r: Raster, f: Frame) {
  const { c } = figC;
  paintPlanes(r, figWallC, f);
  paintPlanes(r, figFloorC, f);
  for (let x = -6; x < 166; x += 12) r.line(x, 70, x - 14, 100, c.tile);

  // An arched window onto the Andalusian morning, an orange tree outside.
  r.fill([[20, 58], [20, 26], [24, 16], [34, 10], [44, 16], [48, 26], [48, 58]], c.sky);
  r.fill(ellipse(40, 20, 4, 4, 0, Math.PI * 2, 10), c.sun);
  r.fill(ellipse(30, 44, 9, 8, 0, Math.PI * 2, 16), c.leaf);
  r.fill(rect(29, 50, 2, 8), c.wood);
  for (const [x, y] of [[26, 42], [33, 40], [30, 47], [35, 46]] as Pt[]) r.fill(rect(x, y, 2, 2), c.orange);
  r.stroke([[20, 58], [20, 26], [24, 16], [34, 10], [44, 16], [48, 26], [48, 58]], c.woodL);
  r.line(34, 10, 34, 58, c.woodL);
  r.fill(rect(17, 58, 34, 3), c.woodL);

  // Figaro on his knees, measuring where the bed will go: "five, ten, twenty".
  const reach = wave(f, 0.9) * 4;
  r.fill([[52, 64], [62, 62], [66, 76], [54, 78]], c.jacket);
  r.fill(rect(54, 78, 14, 4), c.ink);
  thick(r, 66, 80, 76, 82, c.ink);
  r.fill(ellipse(57, 58, 3.4, 3.8, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(57, 55, 4, 2.4, Math.PI, Math.PI * 2, 8), c.hair);
  r.fill(rect(53, 56, 2, 4), c.hair);
  thick(r, 62, 66, 72 + reach, 76, c.skin);
  // The measuring rod, marked in tens.
  r.fill(rect(72 + reach, 76, 40, 2), c.bonnet);
  for (let k = 0; k <= 8; k++) r.dot(72 + reach + k * 5, 76, c.ink);
  // Chalk marks for the bed's corners.
  for (const [x, y] of [[74, 88], [118, 88], [80, 96], [124, 96]] as Pt[]) {
    r.line(x - 2, y, x + 2, y, c.bonnet);
    r.line(x, y - 1, x, y + 1, c.bonnet);
  }

  // Susanna at the mirror, trying on the bonnet she sewed for her wedding.
  r.fill([[124, 18], [150, 18], [150, 64], [124, 64]], c.woodL);
  r.fill([[127, 21], [147, 21], [147, 61], [127, 61]], c.glass, c.w1, 3);
  const tilt = wave(f, 0.5) * 0.15;
  r.fill([[108, 44], [116, 44], [122, 90], [100, 90]], c.dress, c.w2, 3);
  r.fill(rect(106, 54, 12, 2), c.rose);
  r.fill(ellipse(112, 38, 3.6, 4, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(112, 35, 4, 2.6, Math.PI, Math.PI * 2, 8), c.hair);
  r.fill(place(ellipse(0, 0, 7, 3.2, Math.PI, Math.PI * 2, 12), 112, 34, tilt), c.bonnet);
  r.fill(place(rect(-8, 0, 16, 1), 112, 34, tilt), c.bonnet);
  r.fill(ellipse(117, 32, 1.6, 1.6, 0, Math.PI * 2, 6), c.rose);
  thick(r, 116, 46, 115, 36, c.skin);
  // Her reflection, softer.
  r.fill(ellipse(137, 38, 3.4, 3.8, 0, Math.PI * 2, 12), c.skin, c.glass, 6);
  r.fill(ellipse(137, 34, 6, 2.8, Math.PI, Math.PI * 2, 12), c.bonnet, c.glass, 6);
  r.fill([[133, 44], [141, 44], [143, 61], [131, 61]], c.dress, c.glass, 6);
}

// ---------------------------------------------------------------------------
// 58. Grande valse brillante: sylphs in white dancing by moonlight on the 1909 Paris stage
// ---------------------------------------------------------------------------

const valseBrillanteC = palette({
  n0: "#101a3a",
  n1: "#1e2c58",
  n2: "#34477e",
  moon: "#f2ecc8",
  glow: "#9fb0d6",
  tree: "#0c1426",
  tree2: "#18284a",
  floor: "#3a3c5c",
  floorL: "#55587e",
  white: "#f4f2ec",
  whiteS: "#b8bcd2",
  skin: "#e2c8b0",
  black: "#141018",
  red: "#9a1c28",
  redD: "#5a0e18",
  gold: "#e0b040",
});
const valseBrillanteSkyC = fracture(620, [[valseBrillanteC.c.n0, valseBrillanteC.c.n1], [valseBrillanteC.c.n1, valseBrillanteC.c.n2], [valseBrillanteC.c.n1, valseBrillanteC.c.n0]], 4, [-8, -8, 168, 76]);
const valseBrillanteFloorC = fracture(621, [[valseBrillanteC.c.floor, valseBrillanteC.c.floorL], [valseBrillanteC.c.floorL, valseBrillanteC.c.floor]], 3, [-8, 74, 168, 108]);

function valseBrillanteSylphC(r: Raster, f: Frame, x: number, y: number, phase: number) {
  const { c } = valseBrillanteC;
  const sway = wave(f, 0.6, phase) * 1.5;
  const lift = wave(f, 0.6, phase + 1) > 0.3 ? 1 : 0;
  const hx = x + sway;
  y -= lift;
  // Long white romantic tutu, bodice, head and the little wings of a sylph.
  r.fill([[hx - 7, y - 6], [hx - 2, y - 17], [hx + 2, y - 17], [hx + 7, y - 6]], c.white, c.whiteS, 4);
  r.fill(rect(hx - 2, y - 23, 4, 7), c.white);
  r.fill(ellipse(hx, y - 26, 2.2, 2.6, 0, Math.PI * 2, 10), c.skin);
  r.fill([[hx - 2, y - 21], [hx - 7, y - 25], [hx - 6, y - 18]], c.whiteS);
  r.fill([[hx + 2, y - 21], [hx + 7, y - 25], [hx + 6, y - 18]], c.whiteS);
  // Arms lifted in a curve above the head.
  r.line(hx - 2, y - 22, hx - 5, y - 30 - sway, c.skin);
  r.line(hx + 2, y - 22, hx + 5, y - 30 + sway, c.skin);
  r.line(hx - 1, y - 6, hx - 1, y, c.whiteS);
  r.line(hx + 1, y - 6, hx + 2, y - 1, c.whiteS);
}

function renderValseBrillanteC(r: Raster, f: Frame) {
  const { c } = valseBrillanteC;
  paintPlanes(r, valseBrillanteSkyC, f);

  // The moon, with a soft halo.
  r.fill(ellipse(104, 20, 13, 12, 0, Math.PI * 2, 24), c.n2, c.glow, 4);
  r.fill(ellipse(104, 20, 8, 8, 0, Math.PI * 2, 20), c.moon);

  // The painted forest of the set: dark trees framing a glade.
  for (const [tx, h, w] of [[26, 58, 14], [44, 46, 10], [130, 54, 13], [114, 44, 9]] as [number, number, number][]) {
    r.fill(rect(tx - 1, 76 - h * 0.4, 3, h * 0.4), c.tree);
    r.fill([[tx - w, 76 - h * 0.35], [tx, 76 - h], [tx + w, 76 - h * 0.35]].map((p) => drift(p as Pt, f, 0.6)), c.tree, c.tree2, 3);
  }
  paintPlanes(r, valseBrillanteFloorC, f);
  r.tint(ellipse(90, 82, 40, 8, 0, Math.PI * 2, 24), { [c.floor]: c.floorL, [c.floorL]: c.glow }, 6);

  // Sylphs in a half circle, and the poet in his black tunic at the centre.
  valseBrillanteSylphC(r, f, 52, 86, 0);
  valseBrillanteSylphC(r, f, 70, 80, 1.2);
  valseBrillanteSylphC(r, f, 108, 80, 2.4);
  valseBrillanteSylphC(r, f, 126, 86, 3.6);
  const px = 89;
  r.fill(rect(px - 3, 64, 6, 10), c.black);
  r.fill(ellipse(px, 60, 2.4, 2.8, 0, Math.PI * 2, 10), c.skin);
  r.fill(ellipse(px, 58.5, 2.6, 1.6, Math.PI, Math.PI * 2, 8), c.black);
  r.line(px - 2, 74, px - 4, 86, c.white);
  r.line(px + 2, 74, px + 3, 86, c.white);
  r.line(px - 3, 66, px - 9, 60 + wave(f, 0.5) * 2, c.white);
  r.line(px + 3, 66, px + 9, 70, c.white);

  // Red velvet curtains and a gold-fringed valance frame the stage.
  r.fill([[-2, -2], [16, -2], [12, 40], [16, 102], [-2, 102]], c.red, c.redD, 5);
  r.fill([[144, -2], [162, -2], [162, 102], [144, 102], [148, 40]], c.red, c.redD, 5);
  r.fill(rect(-2, -2, 164, 8), c.red);
  for (let x = 0; x < 160; x += 10) r.fill(ellipse(x + 5, 6, 5, 4, 0, Math.PI, 8), c.redD);
  for (let x = 1; x < 160; x += 3) r.dot(x, 9 + ((x / 3) % 2), c.gold);

  // Footlights along the front of the stage, flickering a little.
  for (let x = 22; x < 140; x += 9) {
    r.fill(rect(x, 96, 4, 2), c.black);
    if (wave(f, 2.1, x) > -0.6) r.dot(x + 2, 95, c.gold);
  }
}

// ---------------------------------------------------------------------------
// 59. “Ocean” Étude: rolling waves under a storm, a lighthouse, light breaking through
// ---------------------------------------------------------------------------

const oceanEtudeC = palette({
  s0: "#2a3346",
  s1: "#3e4a62",
  s2: "#5a6680",
  sun: "#f4e0a0",
  sunL: "#fff4d0",
  deep: "#0e2a3c",
  sea: "#16445a",
  seaL: "#2a6a7e",
  crest: "#7ab0b8",
  foam: "#eef4f2",
  rock: "#24221e",
  rockL: "#4a463e",
  tower: "#e8e2d4",
  band: "#b02a24",
  lamp: "#ffd860",
  gull: "#f0f0ea",
});
const oceanEtudeSkyC = fracture(630, [[oceanEtudeC.c.s0, oceanEtudeC.c.s1], [oceanEtudeC.c.s1, oceanEtudeC.c.s2], [oceanEtudeC.c.s1, oceanEtudeC.c.s0]], 4, [-8, -8, 168, 50]);

/** One rolling row of sea: a crest line that rises and falls, filled down to the bottom. */
function oceanEtudeRowC(r: Raster, f: Frame, y: number, amp: number, len: number, speed: number, a: number, b: number, level: number) {
  const { c } = oceanEtudeC;
  const pts: Pt[] = [];
  const t = f.still ? 0 : f.t * speed;
  for (let x = -4; x <= 164; x += 4) pts.push([x, y + Math.sin(x / len + t) * amp + Math.sin(x / (len * 0.43) - t * 0.7) * amp * 0.35]);
  r.fill([...pts, [164, 102], [-4, 102]], a, b, level);
  for (const [x, py] of pts) if (Math.sin(x / len + t) < -0.75) r.dot(x, py, c.foam);
}

function renderOceanEtudeC(r: Raster, f: Frame) {
  const { c } = oceanEtudeC;
  paintPlanes(r, oceanEtudeSkyC, f);

  // Light breaking through the storm clouds: the climax turns to C major.
  r.fill([[86, -2], [124, -2], [116, 46], [70, 46]], c.s2, c.sun, 3);
  r.fill(ellipse(104, 8, 9, 6, 0, Math.PI * 2, 18), c.sun, c.sunL, 6);

  // The lighthouse on its rock, its beam sweeping.
  r.fill([[118, 58], [124, 44], [146, 46], [154, 60]], c.rock, c.rockL, 4);
  r.fill([[130, 46], [129.5, 22], [138.5, 22], [138, 46]], c.tower);
  for (const y of [28, 38]) r.fill(rect(129.6, y, 8.8, 4), c.band);
  r.fill(rect(129, 16, 10, 6), c.rock);
  r.fill(rect(131, 17, 6, 4), c.lamp);
  r.fill([[128, 15], [134, 10], [140, 15]], c.band);
  const sweep = f.still ? 0.4 : Math.sin(f.t * 0.5);
  if (sweep > -0.2) r.fill([[132, 19], [132 - 40 * sweep - 10, 12], [132 - 40 * sweep - 10, 26]], c.s2, c.lamp, 5);

  // Rows of rolling waves, deeper and bigger towards us.
  oceanEtudeRowC(r, f, 50, 1.5, 9, 0.6, c.sea, c.seaL, 4);
  oceanEtudeRowC(r, f, 60, 2.5, 11, 0.5, c.seaL, c.sea, 6);
  oceanEtudeRowC(r, f, 72, 3.5, 14, 0.45, c.sea, c.deep, 5);
  oceanEtudeRowC(r, f, 86, 5, 18, 0.4, c.deep, c.sea, 4);

  // A great breaking wave rearing up on the left, its foam curling over.
  const rise = wave(f, 0.4) * 2;
  r.fill([[-4, 102], [-4, 60 - rise], [10, 50 - rise], [30, 46 - rise], [44, 54 - rise], [38, 60], [50, 80], [62, 102]], c.seaL, c.crest, 5);
  r.fill([[10, 50 - rise], [30, 46 - rise], [44, 54 - rise], [40, 58 - rise], [32, 52 - rise], [20, 53 - rise]], c.foam, c.crest, 4);
  for (let k = 0; k < 10; k++) r.dot(30 + k * 2 + wave(f, 1.3, k) * 2, 58 - rise + (k % 3) * 2, c.foam);

  // Gulls riding the wind.
  for (let k = 0; k < 3; k++) {
    const gx = 50 + k * 18 + wave(f, 0.3, k * 2) * 6;
    const gy = 22 + k * 5 + wave(f, 0.7, k) * 2;
    const flap = wave(f, 2.2, k) > 0 ? 2 : 0;
    r.line(gx - 3, gy - flap, gx, gy, c.gull);
    r.line(gx, gy, gx + 3, gy - flap, c.gull);
  }
}

// ---------------------------------------------------------------------------
// 60. Winter, Largo: by the fire indoors while the rain pours down outside
// ---------------------------------------------------------------------------

const winterC = palette({
  w0: "#4a2c1e",
  w1: "#5e3a26",
  w2: "#744a30",
  stone: "#8a8278",
  stoneD: "#5a544c",
  soot: "#1a1210",
  f0: "#c8401c",
  f1: "#f0901c",
  f2: "#ffe070",
  log: "#3e2616",
  night: "#1a2640",
  nightL: "#2c3c5e",
  rain: "#8aa4c8",
  snow: "#eef0f4",
  wood: "#2a1a10",
  chair: "#7a1e28",
  chairL: "#9e3038",
  shawl: "#3a5a3a",
  skin: "#e0b890",
  rug: "#6a4a7a",
});
const winterWallC = fracture(640, [[winterC.c.w0, winterC.c.w1], [winterC.c.w1, winterC.c.w2], [winterC.c.w1, winterC.c.w0]], 4, [-8, -8, 168, 80]);

function renderWinterC(r: Raster, f: Frame) {
  const { c } = winterC;
  paintPlanes(r, winterWallC, f);
  r.fill(rect(-2, 78, 164, 24), c.wood);
  for (let y = 82; y < 100; y += 5) r.line(0, y, 160, y, c.log);

  // The window: night, rain slanting past, snow left on the sill.
  r.fill(rect(108, 14, 36, 44), c.night);
  for (let k = 0; k < 26; k++) {
    const sx = 108 + ((k * 13.7) % 36);
    const sy = 14 + ((k * 7.3 + (f.still ? 0 : f.t * 24)) % 44);
    r.line(sx, sy, sx - 1, sy + 3, c.rain);
  }
  r.stroke(rect(108, 14, 36, 44), c.wood);
  r.fill(rect(125, 14, 2, 44), c.wood);
  r.fill(rect(108, 35, 36, 2), c.wood);
  r.fill(rect(104, 57, 44, 4), c.wood);
  r.fill([[106, 57], [146, 57], [144, 55], [108, 55]], c.snow);

  // The stone fireplace with its fire.
  r.fill(rect(4, 26, 52, 54), c.stone, c.stoneD, 4);
  r.fill(rect(0, 22, 60, 5), c.stoneD);
  r.fill([[14, 80], [14, 46], [46, 46], [46, 80]], c.soot);
  r.fill(ellipse(30, 46, 16, 8, Math.PI, Math.PI * 2, 12), c.soot);
  r.fill(rect(16, 74, 28, 4), c.log);
  r.fill([[18, 72], [40, 70], [42, 74], [20, 76]], c.log);
  for (let k = 0; k < 5; k++) {
    const fx = 19 + k * 5.5;
    const h = 14 + Math.sin(k * 2.1) * 4 + wave(f, 2.4, k * 1.7) * 3;
    r.fill([[fx - 4, 73], [fx + 1 + wave(f, 3, k) * 1.5, 73 - h], [fx + 4, 73]], c.f0, c.f1, 6);
    r.fill([[fx - 2, 73], [fx + 1, 73 - h * 0.55], [fx + 3, 73]], c.f1, c.f2, 7);
  }
  // Firelight warms the wall and floor around it.
  r.tint(ellipse(30, 70, 46, 26, 0, Math.PI * 2, 24), { [c.w0]: c.w1, [c.w1]: c.w2, [c.wood]: c.log, [c.stoneD]: c.stone }, 4 + Math.round(wave(f, 1.7) * 2));

  // A rug, and an armchair turned to the fire, its sitter wrapped in a shawl.
  r.fill(ellipse(70, 90, 30, 6, 0, Math.PI * 2, 20), c.rug);
  r.fill([[60, 86], [62, 54], [72, 48], [84, 50], [88, 86]], c.chair, c.chairL, 4);
  r.fill(rect(56, 70, 36, 10), c.chairL, c.chair, 3);
  r.fill(rect(58, 80, 3, 7), c.wood);
  r.fill(rect(87, 80, 3, 7), c.wood);
  r.fill(ellipse(66, 52, 5, 5.5, 0, Math.PI * 2, 14), c.skin);
  r.fill([[58, 70], [60, 58], [70, 56], [72, 70]], c.shawl);
  r.fill(ellipse(66, 49, 5, 3, Math.PI, Math.PI * 2, 10), c.log);
  // Hands held out towards the warmth.
  r.line(60, 62, 52, 63 + wave(f, 0.5) * 0.6, c.skin);
}

// ---------------------------------------------------------------------------
// 61. Hungarian Dance No. 1: a village csárdás, a violinist playing by lantern light
// ---------------------------------------------------------------------------

const hungarianDanceC = palette({
  d0: "#2a1838",
  d1: "#46284e",
  d2: "#7a3a4a",
  ember: "#d87040",
  thatch: "#8a6a30",
  thatchD: "#5a4220",
  wall: "#e8dcc0",
  ground: "#5a4028",
  groundL: "#7a5834",
  lamp: "#ffd060",
  red: "#c8202c",
  redD: "#801420",
  green: "#2e6a34",
  white: "#f2eee4",
  black: "#141010",
  skin: "#d8a880",
  violin: "#a0521c",
});
const hungarianDanceSkyC = fracture(650, [[hungarianDanceC.c.d0, hungarianDanceC.c.d1], [hungarianDanceC.c.d1, hungarianDanceC.c.d2], [hungarianDanceC.c.d1, hungarianDanceC.c.d0]], 4, [-8, -8, 168, 52]);
const hungarianDanceGroundC = fracture(651, [[hungarianDanceC.c.ground, hungarianDanceC.c.groundL], [hungarianDanceC.c.groundL, hungarianDanceC.c.ground]], 3, [-8, 70, 168, 108]);

function renderHungarianDanceC(r: Raster, f: Frame) {
  const { c } = hungarianDanceC;
  paintPlanes(r, hungarianDanceSkyC, f);
  r.fill(rect(-2, 48, 164, 4), c.ember, c.d2, 6);

  // Whitewashed cottages with thatched roofs.
  for (const [hx, w] of [[8, 34], [116, 40]] as [number, number][]) {
    r.fill(rect(hx, 50, w, 22), c.wall);
    r.fill([[hx - 4, 52], [hx + w / 2, 32], [hx + w + 4, 52]], c.thatch, c.thatchD, 5);
    r.fill(rect(hx + w / 2 - 3, 58, 6, 6), c.lamp);
    r.fill(rect(hx + w / 2 - 0.5, 58, 1, 6), c.thatchD);
  }
  paintPlanes(r, hungarianDanceGroundC, f);

  // A string of lanterns across the square, swaying.
  r.stroke([[-2, 14], [40, 24], [80, 20], [120, 24], [162, 14]], c.black, false);
  for (let k = 0; k < 8; k++) {
    const lx = 10 + k * 20;
    const ly = 20 + Math.abs(Math.sin(k * 1.3)) * 3 + wave(f, 0.8, k) * 1;
    r.fill(ellipse(lx, ly + 3, 2.5, 3, 0, Math.PI * 2, 10), k % 3 === 0 ? c.red : c.lamp);
  }

  // The violinist, bow racing.
  const vx = 30;
  r.fill([[vx - 5, 88], [vx - 4, 66], [vx + 4, 66], [vx + 5, 88]], c.black);
  r.fill(rect(vx - 3, 66, 6, 8), c.white);
  r.fill(ellipse(vx, 61, 3, 3.5, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(vx, 58, 4, 1.6, Math.PI, Math.PI * 2, 8), c.black);
  r.fill(rect(vx - 5, 58, 10, 1), c.black);
  r.fill(place(ellipse(0, 0, 5, 2.4, 0, Math.PI * 2, 12), vx + 6, 65, -0.4), c.violin);
  r.line(vx + 10, 63, vx + 16, 60, c.black);
  const bow = wave(f, 3.2) * 5;
  r.line(vx + 2 + bow, 70, vx + 12 + bow, 58, c.wall);
  r.line(vx - 2, 68, vx + 3 + bow * 0.6, 69, c.white);

  // The dancing couple, her red skirt flaring as they turn.
  const turn = wave(f, 0.9);
  const dx = 88;
  r.fill([[dx - 12 - turn * 4, 86], [dx - 4, 70], [dx + 2, 70], [dx + 8 - turn * 2, 86]], c.red, c.redD, 4);
  for (let x = dx - 10 - turn * 4; x < dx + 7 - turn * 2; x += 3) r.dot(x, 84, c.green);
  r.fill(rect(dx - 4, 62, 6, 9), c.white);
  r.fill([[dx - 4, 64], [dx + 2, 64], [dx + 1, 70], [dx - 3, 70]], c.black);
  r.fill(ellipse(dx - 1, 58, 2.8, 3.2, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(dx - 1, 56.5, 3.4, 2.4, Math.PI, Math.PI * 2, 8), c.red);
  const mx = dx + 14;
  r.fill(rect(mx - 3, 60, 7, 12), c.white);
  r.fill(rect(mx - 3, 62, 7, 7), c.black);
  r.fill(rect(mx - 3, 72, 3, 14), c.black);
  r.fill(rect(mx + 1, 72, 3, 12 - Math.max(0, turn) * 4), c.black);
  r.fill(ellipse(mx + 0.5, 56, 3, 3.4, 0, Math.PI * 2, 12), c.skin);
  r.fill(rect(mx - 4, 52, 9, 2), c.black);
  r.line(mx - 3, 63, dx + 1, 64, c.white);
  r.line(mx + 4, 62, mx + 8, 55 + turn * 2, c.white);
}

// ---------------------------------------------------------------------------
// 62. Academic Festival Overture: students raising their steins in a university hall
// ---------------------------------------------------------------------------

const academicFestivalC = palette({
  h0: "#d8c49a",
  h1: "#e8d8b0",
  h2: "#bca070",
  gold: "#d8a838",
  goldD: "#a07020",
  blue: "#4a6aa0",
  blueL: "#8aaad0",
  fresco: "#c88a6a",
  wood: "#5a3418",
  woodL: "#7a4a24",
  parch: "#f2e8cc",
  seal: "#b01c20",
  ribbon: "#2a4a8a",
  coat: "#2a2a3a",
  coat2: "#3e2a2a",
  skin: "#e0b48c",
  cap1: "#c02a2a",
  cap2: "#2a8a4a",
  cap3: "#e0c040",
  stein: "#c8c8c0",
  beer: "#e8b030",
  foam: "#fbf6e8",
});
const academicFestivalWallC = fracture(660, [[academicFestivalC.c.h0, academicFestivalC.c.h1], [academicFestivalC.c.h1, academicFestivalC.c.h2], [academicFestivalC.c.h0, academicFestivalC.c.h2]], 4, [-8, 10, 168, 70]);

function renderAcademicFestivalC(r: Raster, f: Frame) {
  const { c } = academicFestivalC;
  paintPlanes(r, academicFestivalWallC, f);

  // A painted ceiling over gilded cornices.
  r.fill(rect(-2, -2, 164, 12), c.fresco, c.blueL, 5);
  for (let x = 0; x < 160; x += 20) r.fill(ellipse(x + 10, 4, 6, 3, 0, Math.PI * 2, 12), c.blue, c.blueL, 6);
  r.fill(rect(-2, 10, 164, 3), c.gold, c.goldD, 6);

  // Tall arched windows, light falling in.
  for (const wx of [10, 40, 70]) {
    r.fill([...ellipse(wx + 7, 24, 7, 7, Math.PI, Math.PI * 2, 10), [wx + 14, 56], [wx, 56]], c.blue, c.blueL, 6);
    r.stroke([...ellipse(wx + 7, 24, 7, 7, Math.PI, Math.PI * 2, 10), [wx + 14, 56], [wx, 56]], c.gold);
    r.line(wx + 7, 18, wx + 7, 56, c.gold);
    r.tint([[wx, 56], [wx + 14, 56], [wx + 22, 70], [wx + 6, 70]], { [c.h0]: c.h1, [c.h2]: c.h0 }, 8);
  }

  // The dais: a lectern, and the doctor’s diploma with its red seal and ribbon.
  r.fill(rect(96, 50, 64, 20), c.wood, c.woodL, 4);
  r.fill(rect(96, 48, 64, 3), c.gold);
  r.fill([[104, 50], [108, 34], [118, 34], [120, 50]], c.woodL, c.wood, 3);
  const unroll = wave(f, 0.3) * 1.5;
  r.fill(rect(124, 20 - unroll, 26, 30 + unroll), c.parch);
  r.fill(rect(122, 18 - unroll, 30, 3), c.h2);
  r.fill(rect(122, 49, 30, 3), c.h2);
  for (let y = 25; y < 40; y += 3) r.line(128, y, 146, y, c.h2);
  r.fill(ellipse(137, 43, 4, 4, 0, Math.PI * 2, 12), c.seal);
  r.fill([[135, 46], [133, 54], [137, 50]], c.ribbon);
  r.fill([[139, 46], [141, 54], [137, 50]], c.ribbon);

  // The floor, and a row of students in coloured caps, steins raised to sing.
  r.fill(rect(-2, 70, 164, 32), c.wood, c.woodL, 2);
  const caps = [c.cap1, c.cap2, c.cap3, c.cap1, c.cap2, c.cap3];
  for (let k = 0; k < 6; k++) {
    const sx = 12 + k * 26;
    const sy = 80 + (k % 2) * 4;
    const up = wave(f, 1.1, k * 1.3) > 0 ? 3 : 0;
    r.fill([[sx - 9, 102], [sx - 7, sy + 4], [sx + 7, sy + 4], [sx + 9, 102]], k % 2 ? c.coat : c.coat2);
    r.fill(ellipse(sx, sy - 2, 4.5, 5, 0, Math.PI * 2, 14), c.skin);
    r.fill(rect(sx - 5, sy - 8, 10, 3), caps[k]);
    r.fill(rect(sx - 6, sy - 6, 12, 1), c.coat);
    r.line(sx + 6, sy + 6, sx + 10, sy - 6 - up, c.skin);
    r.fill(rect(sx + 8, sy - 14 - up, 6, 8), c.stein);
    r.fill(rect(sx + 9, sy - 12 - up, 4, 5), c.beer);
    r.fill(ellipse(sx + 11, sy - 14 - up, 3.5, 1.6, 0, Math.PI * 2, 10), c.foam);
  }
}

// ---------------------------------------------------------------------------
// 63. Italian Concerto: an Italian piazza, a band of strings against a lone soloist, two keyboards
// ---------------------------------------------------------------------------

const italianConcertoC = palette({
  s0: "#f0c890",
  s1: "#f6dcae",
  s2: "#e8b078",
  terra: "#c8683a",
  terraL: "#dc8a56",
  ochre: "#e0a850",
  shade: "#8a4426",
  cypress: "#1e3a24",
  cypressL: "#2e5432",
  stone: "#e8d8b8",
  stoneD: "#b8a07a",
  coat: "#3a2a4a",
  coat2: "#6a2a2a",
  skin: "#e0b48c",
  wood: "#7a3a14",
  ivory: "#f4ecd8",
  ebony: "#1a1414",
  case: "#2a4a3a",
  gold: "#d8a838",
});
const italianConcertoSkyC = fracture(670, [[italianConcertoC.c.s0, italianConcertoC.c.s1], [italianConcertoC.c.s1, italianConcertoC.c.s2], [italianConcertoC.c.s0, italianConcertoC.c.s2]], 3, [-8, -8, 168, 40]);
const italianConcertoWallC = fracture(671, [[italianConcertoC.c.terra, italianConcertoC.c.terraL], [italianConcertoC.c.terraL, italianConcertoC.c.ochre], [italianConcertoC.c.terra, italianConcertoC.c.shade]], 4, [-8, 22, 100, 78]);

function italianConcertoPlayerC(r: Raster, f: Frame, x: number, y: number, coat: number, phase: number) {
  const { c } = italianConcertoC;
  r.fill([[x - 4, y + 16], [x - 3, y + 4], [x + 3, y + 4], [x + 4, y + 16]], coat);
  r.fill(ellipse(x, y, 2.6, 3, 0, Math.PI * 2, 10), c.skin);
  r.fill(place(ellipse(0, 0, 3.5, 1.8, 0, Math.PI * 2, 10), x + 4, y + 5, -0.5), c.wood);
  const bow = wave(f, 1.6, phase) * 3;
  r.line(x + 1 + bow, y + 10, x + 9 + bow, y + 2, c.stone);
}

function renderItalianConcertoC(r: Raster, f: Frame) {
  const { c } = italianConcertoC;
  paintPlanes(r, italianConcertoSkyC, f);

  // Cypresses on the hills beyond.
  r.fill([[96, 40], [120, 30], [150, 34], [164, 40], [164, 50], [96, 50]], c.cypressL);
  for (const [tx, h] of [[108, 22], [128, 28], [146, 20]] as [number, number][]) {
    r.fill(ellipse(tx, 46 - h / 2, 3, h / 2, 0, Math.PI * 2, 12).map((p) => drift(p, f, 0.3)), c.cypress);
  }

  // A terracotta loggia, its arches full of players: the tutti.
  paintPlanes(r, italianConcertoWallC, f);
  r.fill(rect(-2, 20, 96, 4), c.stone);
  for (let k = 0; k < 4; k++) {
    const ax = 4 + k * 23;
    r.fill([...ellipse(ax + 8, 36, 8, 8, Math.PI, Math.PI * 2, 10), [ax + 16, 66], [ax, 66]], c.shade);
    r.fill(rect(ax + 16, 28, 3, 40), c.stone, c.stoneD, 4);
    italianConcertoPlayerC(r, f, ax + 8, 46, k % 2 ? c.coat : c.coat2, k * 0.9);
  }
  r.fill(rect(-2, 66, 96, 3), c.stone);

  // The paved piazza, and the lone soloist standing apart in the sun.
  r.fill(rect(-2, 69, 164, 14), c.stone, c.stoneD, 3);
  r.fill([[94, 50], [164, 50], [164, 70], [94, 70]], c.ochre, c.s2, 4);
  italianConcertoPlayerC(r, f, 120, 52, c.coat2, 2.5);
  r.fill(rect(112, 68, 16, 2), c.shade);

  // In front, the two keyboards of the harpsichord: one loud, one soft.
  r.fill(rect(-2, 82, 164, 20), c.case);
  r.fill(rect(-2, 82, 164, 2), c.gold);
  for (const [ky, kh] of [[85, 6], [93, 7]] as [number, number][]) {
    r.fill(rect(4, ky, 152, kh), c.ivory);
    for (let x = 4; x < 156; x += 4) r.line(x, ky, x, ky + kh - 1, c.stoneD);
    for (let x = 6; x < 156; x += 4) if (x % 28 !== 18 && x % 28 !== 2) r.fill(rect(x, ky, 2, kh * 0.55), c.ebony);
  }
  // Keys go down as the music runs across them.
  const run = f.still ? 60 : 8 + ((f.t * 22) % 144);
  r.fill(rect(Math.round(run / 4) * 4 + 0.5, 93, 3, 7), c.stoneD);
}

// ---------------------------------------------------------------------------
// 64. Bach, Partita No. 3, Preludio: a guitar, a violin on the wall, the 1720 manuscript
// ---------------------------------------------------------------------------

const partitaC = palette({
  w0: "#5a3a22",
  w1: "#7a5432",
  w2: "#9a6e40",
  gold: "#d8a850",
  light: "#f0d898",
  sky: "#a8c8d8",
  skyL: "#d8ecf0",
  cream: "#f2e6c8",
  ink: "#2a1a10",
  wood: "#c47a34",
  woodL: "#e09a50",
  woodD: "#7a3e18",
  floor: "#3a2414",
  string: "#e8e0c8",
});
const partitaWallC = fracture(681, [[partitaC.c.w0, partitaC.c.w1], [partitaC.c.w1, partitaC.c.w2], [partitaC.c.w1, partitaC.c.w0]], 4, [-8, -8, 168, 90]);
const partitaFloorC = fracture(683, [[partitaC.c.floor, partitaC.c.w0], [partitaC.c.w0, partitaC.c.floor]], 3, [-8, 88, 168, 108]);

function renderPartitaC(r: Raster, f: Frame) {
  const { c } = partitaC;
  paintPlanes(r, partitaWallC, f);
  paintPlanes(r, partitaFloorC, f);

  // A window of Köthen daylight, its beam falling across the room.
  r.fill(rect(8, 8, 28, 36), c.sky, c.skyL, 5);
  r.fill(rect(21, 8, 2, 36), c.ink);
  r.fill(rect(8, 25, 28, 2), c.ink);
  r.stroke(rect(7, 7, 30, 38), c.ink);
  r.tint([[8, 44], [36, 44], [92, 90], [50, 90]], { [c.w0]: c.w1, [c.w1]: c.w2, [c.w2]: c.gold, [c.floor]: c.w0 }, 6 + Math.round(wave(f, 0.2) * 2));

  // The violin it was written for, hanging on the wall.
  const vx = 80;
  r.fill(ellipse(vx, 38, 7, 6, 0, Math.PI * 2, 16), c.woodD, c.wood, 6);
  r.fill(ellipse(vx, 27, 6, 5, 0, Math.PI * 2, 16), c.woodD, c.wood, 6);
  r.fill(rect(vx - 2, 30, 4, 4), c.woodD);
  r.fill(rect(vx - 1, 9, 2, 15), c.ink);
  r.fill(ellipse(vx, 8, 2, 2, 0, Math.PI * 2, 8), c.woodD);
  r.dot(vx - 3, 34, c.ink);
  r.dot(vx + 3, 34, c.ink);
  r.line(vx, 4, vx, 2, c.ink);

  // The manuscript on its stand, dated 1720, almost all running semiquavers.
  r.line(113, 52, 113, 90, c.ink);
  r.line(113, 90, 105, 94, c.ink);
  r.line(113, 90, 121, 94, c.ink);
  r.fill([[96, 16], [130, 18], [129, 52], [97, 50]], c.cream);
  for (let s = 0; s < 3; s++) {
    for (let l = 0; l < 4; l++) r.line(99, 21 + s * 10 + l * 2, 127, 22 + s * 10 + l * 2, c.w2);
    for (let x = 100; x < 127; x += 2) r.dot(x, 21 + s * 10 + Math.round(3 + 2.5 * Math.sin(x * 0.7 + s)), c.ink);
  }

  // The notes stream off the page towards the guitar that plays them here.
  for (let k = 0; k < 14; k++) {
    const p = f.still ? k / 14 : (f.t * 0.05 + k / 14) % 1;
    const x = 96 - p * 46;
    const y = 40 + p * 22 + Math.sin(p * 9 + (f.still ? 0 : f.t * 0.6)) * 4;
    r.dot(x, y, c.light);
    if (k % 3 === 0) r.dot(x, y - 1, c.light);
  }

  // A guitar, leaning in the light.
  const g = (pts: Pt[]) => place(pts, 36, 76, 0.42 + wave(f, 0.25) * 0.02);
  r.fill(g(ellipse(0, 8, 12, 10, 0, Math.PI * 2, 22)), c.wood, c.woodL, 4);
  r.fill(g(ellipse(0, -7, 9, 8, 0, Math.PI * 2, 20)), c.wood, c.woodL, 4);
  r.fill(g(ellipse(0, -1, 3.5, 3.5, 0, Math.PI * 2, 12)), c.ink);
  r.fill(g(rect(-2, -48, 4, 34)), c.woodD);
  r.fill(g([[-3, -56], [3, -56], [2.5, -48], [-2.5, -48]]), c.ink);
  r.fill(g(rect(-4, 11, 8, 2)), c.ink);
  for (const sx of [-1, 0.5]) {
    const [a, b] = g([[sx, 11], [sx, -54]]);
    r.line(a[0], a[1], b[0], b[1], c.string);
  }
}

// ---------------------------------------------------------------------------
// 65. Schumann, Piano Concerto: Clara at the piano, the oboe singing her name
// ---------------------------------------------------------------------------

const schConC = palette({
  h0: "#3a1e24",
  h1: "#5a2e30",
  h2: "#7a4436",
  gold: "#d8b060",
  goldL: "#f4dc98",
  flame: "#fff0b0",
  stage: "#8a5a34",
  stageL: "#a8743e",
  black: "#141012",
  ivory: "#f0e8d4",
  dress: "#2e5a4a",
  dressL: "#4a7e66",
  skin: "#e0b898",
  hair: "#4a2a1a",
  suit: "#22202a",
});
const schConHallC = fracture(691, [[schConC.c.h0, schConC.c.h1], [schConC.c.h1, schConC.c.h2], [schConC.c.h1, schConC.c.h0]], 4, [-8, -8, 168, 70]);
const schConStageC = fracture(693, [[schConC.c.stage, schConC.c.stageL], [schConC.c.stageL, schConC.c.stage]], 3, [-8, 70, 168, 108]);

function renderSchumannConcertoC(r: Raster, f: Frame) {
  const { c } = schConC;
  paintPlanes(r, schConHallC, f);
  paintPlanes(r, schConStageC, f);

  // The hall: gilded pilasters and a chandelier of flickering candles.
  for (const x of [6, 46, 112, 152]) r.fill(rect(x - 2, 0, 4, 70), c.gold, c.goldL, 3);
  r.fill(rect(-1, 68, 162, 3), c.gold);
  r.line(80, 0, 80, 8, c.gold);
  r.fill([[66, 12], [94, 12], [88, 18], [72, 18]], c.gold, c.goldL, 5);
  for (let k = 0; k < 6; k++) {
    const x = 68 + k * 5;
    r.line(x, 12, x, 9, c.ivory);
    if (f.still || hash(k, Math.floor(f.t * 3)) > 0.25) r.dot(x, 8, c.flame);
  }

  // The grand piano, lid raised.
  r.fill([[30, 54], [92, 54], [92, 62], [30, 62]], c.black);
  r.fill(ellipse(88, 58, 8, 4, -Math.PI / 2, Math.PI / 2, 10).concat([[60, 62], [60, 54]]), c.black);
  r.fill([[36, 54], [88, 54], [56, 30]], c.black);
  r.line(56, 30, 62, 54, c.gold);
  r.fill(rect(30, 54, 10, 3), c.ivory);
  for (let x = 31; x < 40; x += 2) r.dot(x, 54, c.black);
  for (const x of [34, 64, 88]) r.fill(rect(x - 1, 62, 2, 14), c.black);

  // Clara at the keyboard, her hands moving.
  r.fill([[14, 76], [34, 76], [28, 58], [20, 58]], c.dress, c.dressL, 5);
  r.fill([[20, 50], [28, 50], [28, 60], [20, 60]], c.dress);
  r.fill(ellipse(24, 45, 3.5, 4, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(23, 42, 4, 2.5, Math.PI, Math.PI * 2, 10), c.hair);
  r.fill(ellipse(20, 44, 2, 2, 0, Math.PI * 2, 8), c.hair);
  const hand = wave(f, 2.2) * 1.5;
  r.line(27, 52, 32 + hand, 54, c.skin);
  r.line(27, 53, 35 - hand, 55, c.skin);

  // The oboist, and the four notes of the theme rising: C–H–A–A, “Chiara”.
  const ox = 126;
  r.fill([[ox - 6, 76], [ox + 6, 76], [ox + 5, 50], [ox - 5, 50]], c.suit);
  r.fill(ellipse(ox, 45, 3.5, 4, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(ox, 42, 4, 2.2, Math.PI, Math.PI * 2, 10), c.hair);
  r.line(ox - 2, 48, ox - 10, 62, c.black);
  r.line(ox - 1, 48, ox - 9, 62, c.black);
  r.fill([[ox - 12, 62], [ox - 7, 62], [ox - 8, 65], [ox - 11, 65]], c.black);
  r.line(ox - 4, 53, ox - 7, 56, c.skin);
  for (let k = 0; k < 4; k++) {
    const p = f.still ? 0.4 : (f.t * 0.08 + k * 0.25) % 1;
    const x = ox - 18 - k * 9 + Math.sin(p * 6 + k) * 2;
    const y = 50 - p * 30 - k * 3;
    r.fill(ellipse(x, y, 2, 1.5, 0, Math.PI * 2, 8), c.goldL);
    r.line(x + 2, y, x + 2, y - 6, c.goldL);
  }
}

// ---------------------------------------------------------------------------
// 66. Saint-Saëns, Introduction and Rondo Capriccioso: Sarasate on a Paris stage
// ---------------------------------------------------------------------------

const rondoC = palette({
  b0: "#1a1424",
  b1: "#2c2034",
  red: "#a81e2a",
  redL: "#d43a3a",
  redD: "#5e0e18",
  gold: "#e0b040",
  glow: "#ffe8a0",
  board: "#6a4426",
  boardL: "#8a5c32",
  black: "#100c10",
  white: "#f0eadc",
  skin: "#dcae88",
  violin: "#b8602a",
  note: "#f4d878",
});
const rondoBackC = fracture(701, [[rondoC.c.b0, rondoC.c.b1], [rondoC.c.b1, rondoC.c.b0]], 4, [-8, -8, 168, 74]);
const rondoBoardC = fracture(703, [[rondoC.c.board, rondoC.c.boardL], [rondoC.c.boardL, rondoC.c.board]], 3, [-8, 74, 168, 108]);

function renderRondoC(r: Raster, f: Frame) {
  const { c } = rondoC;
  paintPlanes(r, rondoBackC, f);
  paintPlanes(r, rondoBoardC, f);

  // Red curtains gathered at either side, swagged across the top.
  const sway = wave(f, 0.3) * 1.5;
  r.fill([[-2, -2], [24, -2], [18 + sway, 40], [26, 80], [-2, 80]], c.red, c.redL, 4);
  r.fill([[162, -2], [136, -2], [142 - sway, 40], [134, 80], [162, 80]], c.red, c.redL, 4);
  for (const x of [6, 14, 146, 154]) r.line(x, 0, x + (x < 80 ? 4 : -4), 78, c.redD);
  r.fill([[-2, -2], [162, -2], [162, 6], [120, 12], [80, 8], [40, 12], [-2, 6]], c.redD, c.red, 4);
  r.fill(rect(-1, 74, 162, 2), c.gold);
  for (let x = 30; x < 132; x += 12) r.fill(ellipse(x, 79, 3, 1.5, Math.PI, Math.PI * 2, 8), c.glow);

  // The swirling rondo: notes circling back again and again.
  for (let k = 0; k < 10; k++) {
    const a = k * 0.628 + (f.still ? 0 : f.t * 0.35);
    const x = 80 + Math.cos(a) * 34;
    const y = 30 + Math.sin(a) * 12;
    r.fill(ellipse(x, y, 1.6, 1.2, 0, Math.PI * 2, 8), c.note);
    r.line(x + 1.5, y, x + 1.5, y - 4, c.note);
  }

  // Saint-Saëns conducting on his podium.
  const cx = 44;
  r.fill(rect(cx - 9, 66, 18, 8), c.board, c.black, 3);
  r.fill([[cx - 5, 66], [cx + 5, 66], [cx + 5, 46], [cx - 5, 46]], c.black);
  r.fill([[cx - 2, 46], [cx + 2, 46], [cx, 51]], c.white);
  r.fill(ellipse(cx, 41, 3.5, 4, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(cx + 1, 44, 3, 2.5, 0, Math.PI, 8), c.black);
  const beat = wave(f, 1.4) * 4;
  r.line(cx + 4, 48, cx + 12, 40 + beat, c.black);
  r.line(cx + 12, 40 + beat, cx + 18, 34 + beat, c.white);

  // Sarasate, the young Spanish virtuoso, with violin and bow.
  const sx = 104;
  r.fill([[sx - 6, 74], [sx + 6, 74], [sx + 5, 46], [sx - 5, 46]], c.black);
  r.fill(rect(sx - 6, 66, 12, 2), c.black);
  r.fill([[sx - 2, 46], [sx + 2, 46], [sx, 52]], c.white);
  r.fill(ellipse(sx, 40, 3.5, 4.5, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(sx, 37, 4, 3, Math.PI, Math.PI * 2, 10), c.black);
  r.fill(place(ellipse(0, 0, 6, 3, 0, Math.PI * 2, 14), sx - 6, 46, -0.35), c.violin);
  r.line(sx - 10, 47, sx - 20, 51, c.black);
  const bow = wave(f, 2.1) * 6;
  r.line(sx - 8 + bow, 38, sx + 2 + bow, 56, c.white);
  r.line(sx + 3, 50, sx - 1 + bow * 0.6, 48, c.skin);
}

// ---------------------------------------------------------------------------
// 67. Der Freischütz: the Wolf's Glen at midnight, magic bullets cast in the fire
// ---------------------------------------------------------------------------

const freiC = palette({
  n0: "#0c1018",
  n1: "#162030",
  n2: "#24304a",
  moon: "#f0ecd0",
  moonD: "#c8c4a0",
  rock: "#2e2a2e",
  rockL: "#4a4248",
  pine: "#0a140e",
  fire: "#e05a1a",
  fireL: "#ffb040",
  bullet: "#fff6c0",
  coat: "#3a4a2a",
  skin: "#c8a080",
  owl: "#6a5236",
});
const freiSkyC = fracture(711, [[freiC.c.n0, freiC.c.n1], [freiC.c.n1, freiC.c.n2], [freiC.c.n1, freiC.c.n0]], 3, [-8, -8, 168, 60]);
const freiRockC = fracture(713, [[freiC.c.rock, freiC.c.rockL], [freiC.c.rockL, freiC.c.rock], [freiC.c.rock, freiC.c.n0]], 4, [-8, 56, 168, 108]);

function pineC(r: Raster, x: number, base: number, h: number, c: number) {
  r.fill(rect(x - 1, base - 4, 2, 4), c);
  for (let k = 0; k < 4; k++) {
    const y = base - 4 - (k * h) / 4;
    const w = (h / 3) * (1 - k / 5);
    r.fill([[x - w, y], [x + w, y], [x, y - h / 2.6]], c);
  }
}

function renderFreischutzC(r: Raster, f: Frame) {
  const { c } = freiC;
  paintPlanes(r, freiSkyC, f);

  // The full moon, clouds sliding over it.
  r.fill(ellipse(126, 18, 10, 10, 0, Math.PI * 2, 22), c.moon, c.moonD, 3);
  const cl = f.still ? 0 : ((f.t * 1.5) % 80) - 20;
  r.fill([[100 + cl, 20], [130 + cl, 18], [140 + cl, 22], [108 + cl, 24]], c.n2);

  // The jagged walls of the glen, and the dark Bohemian forest above them.
  r.fill([[-4, 108], [-4, 20], [14, 34], [24, 28], [40, 56], [56, 64], [56, 108]], c.rock, c.rockL, 3);
  r.fill([[164, 108], [164, 30], [148, 44], [136, 40], [118, 62], [104, 66], [104, 108]], c.rock, c.rockL, 3);
  for (const [x, b, h] of [[6, 28, 22], [18, 32, 18], [30, 40, 16], [142, 42, 20], [154, 34, 24], [124, 54, 14]]) pineC(r, x, b, h, c.pine);
  paintPlanes(r, freiRockC, f);

  // A dead branch with an owl, its eyes glowing.
  r.line(140, 52, 118, 46, c.pine);
  r.line(128, 49, 124, 42, c.pine);
  r.fill(ellipse(132, 46, 3, 4, 0, Math.PI * 2, 10), c.owl);
  const blink = !f.still && hash(3, Math.floor(f.t * 0.7)) > 0.85;
  if (!blink) {
    r.dot(131, 45, c.fireL);
    r.dot(133, 45, c.fireL);
  }

  // The fire, the ladle, and the seven bullets glowing in a ring.
  const fl = wave(f, 3.1) * 2;
  r.fill([[70, 84], [90, 84], [86, 72 + fl], [80, 66 - fl], [74, 72 - fl]], c.fire, c.fireL, 5);
  r.fill([[76, 84], [84, 84], [80, 74 + fl]], c.fireL, c.bullet, 4);
  r.line(86, 70, 98, 62, c.rockL);
  r.fill(ellipse(84, 72, 4, 2, 0, Math.PI, 8), c.rockL);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + (f.still ? 0 : f.t * 0.4);
    r.fill(ellipse(80 + Math.cos(a) * 16, 56 + Math.sin(a) * 6, 1.4, 1.4, 0, Math.PI * 2, 6), k === 6 ? c.fire : c.bullet);
  }

  // Max the huntsman, rifle in hand, watching from the rocks.
  const hx = 34;
  r.fill([[hx - 5, 86], [hx + 5, 86], [hx + 4, 62], [hx - 4, 62]], c.coat);
  r.fill(ellipse(hx, 58, 3, 3.5, 0, Math.PI * 2, 10), c.skin);
  r.fill([[hx - 6, 56], [hx + 6, 56], [hx + 3, 52], [hx - 3, 52]], c.coat);
  r.line(hx + 4, 52, hx + 9, 84, c.pine);
  r.line(hx + 5, 52, hx + 10, 84, c.pine);
  r.tint(ellipse(80, 76, 30, 14, 0, Math.PI * 2, 18), { [c.rock]: c.rockL, [c.rockL]: c.owl, [c.coat]: c.owl }, 4 + Math.round(fl));
}

// ---------------------------------------------------------------------------
// 68. Albéniz, Asturias (Leyenda): a flamenco night in an Andalusian courtyard
// ---------------------------------------------------------------------------

const astC = palette({
  n0: "#141a34",
  n1: "#202a4c",
  star: "#e8e4f8",
  wall: "#e8d8b8",
  wallS: "#b89c74",
  tileB: "#2a5a9a",
  tileY: "#e0b040",
  red: "#c4182a",
  redL: "#e84a4a",
  black: "#141014",
  skin: "#c89068",
  guitar: "#c87a34",
  guitarD: "#6a3414",
  lamp: "#ffd870",
  floor: "#9a5a3a",
});
const astSkyC = fracture(721, [[astC.c.n0, astC.c.n1], [astC.c.n1, astC.c.n0]], 3, [-8, -8, 168, 40]);
const astFloorC = fracture(723, [[astC.c.floor, astC.c.wallS], [astC.c.wallS, astC.c.floor], [astC.c.floor, astC.c.guitarD]], 4, [-8, 82, 168, 108]);

function renderAsturiasC(r: Raster, f: Frame) {
  const { c } = astC;
  paintPlanes(r, astSkyC, f);
  for (let k = 0; k < 9; k++) {
    if (f.still || hash(k, Math.floor(f.t * 0.8)) > 0.2) r.dot(8 + ((k * 37) % 150), 4 + ((k * 13) % 26), c.star);
  }

  // A whitewashed wall pierced by a Moorish horseshoe arch, the night beyond it.
  const arch = ellipse(80, 34, 22, 22, Math.PI * 0.82, Math.PI * 2.18, 26).concat([[98, 82], [62, 82]]);
  r.fill([[-2, 18], [162, 18], [162, 82], [-2, 82]], c.wall, c.wallS, 2);
  r.fill(arch, c.n1, c.n0, 6);
  r.stroke(ellipse(80, 34, 25, 25, Math.PI * 0.85, Math.PI * 2.15, 26), c.wallS, false);
  for (let k = 0; k < 5; k++) r.dot(66 + k * 7, 44 + ((k * 5) % 9), c.star);

  // A band of azulejo tiles along the bottom of the wall.
  for (let x = -2; x < 162; x += 6) {
    r.fill(rect(x, 76, 6, 6), c.tileB);
    r.fill([[x + 3, 77], [x + 5, 79], [x + 3, 81], [x + 1, 79]], c.tileY);
  }
  paintPlanes(r, astFloorC, f);

  // A lantern swinging gently in the archway.
  const lx = 80 + wave(f, 0.7) * 2;
  r.line(80, 12, lx, 22, c.black);
  r.fill([[lx - 3, 22], [lx + 3, 22], [lx + 2, 30], [lx - 2, 30]], c.lamp, c.wall, 4);

  // The guitarist on a stool, thumb and finger alternating on the strings.
  const gx = 36;
  r.fill(rect(gx - 6, 80, 12, 2), c.guitarD);
  r.line(gx - 5, 82, gx - 5, 90, c.guitarD);
  r.line(gx + 5, 82, gx + 5, 90, c.guitarD);
  r.fill([[gx - 5, 80], [gx + 4, 80], [gx + 4, 56], [gx - 4, 56]], c.black);
  r.fill(ellipse(gx, 51, 3.5, 4, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(gx, 48, 4, 2.5, Math.PI, Math.PI * 2, 10), c.black);
  const g = (pts: Pt[]) => place(pts, gx + 8, 70, 0.35);
  r.fill(g(ellipse(6, 0, 7, 6, 0, Math.PI * 2, 18)), c.guitar);
  r.fill(g(ellipse(-4, 0, 5.5, 5, 0, Math.PI * 2, 16)), c.guitar);
  r.fill(g(ellipse(0, 0, 1.8, 1.8, 0, Math.PI * 2, 8)), c.black);
  r.fill(g(rect(-24, -1.2, 15, 2.4)), c.guitarD);
  r.fill(g(rect(-29, -1.6, 5, 3.2)), c.black);
  const [sa, sb] = g([[11, 0], [-28, 0]]);
  r.line(sa[0], sa[1], sb[0], sb[1], c.wall);
  const pluck = wave(f, 4) > 0 ? 1 : 0;
  r.line(gx + 3, 62, gx + 10, 68 + pluck, c.skin);

  // The dancer, mid-turn, her ruffled skirt flaring.
  const dx = 116;
  const turn = wave(f, 0.9) * 4;
  r.fill([[dx - 14 - turn, 88], [dx + 14 + turn, 88], [dx + 4, 64], [dx - 4, 64]], c.red, c.redL, 4);
  for (let k = 0; k < 3; k++) r.line(dx - 12 - turn + k * 2, 86 - k * 6, dx + 12 + turn - k * 2, 86 - k * 6, c.redL);
  r.fill([[dx - 3, 64], [dx + 3, 64], [dx + 3, 50], [dx - 3, 50]], c.red);
  r.fill(ellipse(dx, 45, 3.5, 4, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(dx - 1, 42, 4, 3, Math.PI, Math.PI * 2, 10), c.black);
  r.fill(ellipse(dx + 3, 41, 1.5, 1.5, 0, Math.PI * 2, 6), c.redL);
  r.line(dx - 3, 52, dx - 10, 40 - turn, c.skin);
  r.line(dx + 3, 52, dx + 9, 42 + turn, c.skin);
  r.fill(rect(dx - 4, 88, 3, 2), c.black);
  r.fill(rect(dx + 2, 88, 3, 2), c.black);
}

// ---------------------------------------------------------------------------
// 69. Dvořák, Carnival Overture: a wanderer reaches a city at nightfall, mid-carnival
// ---------------------------------------------------------------------------

const carnC = palette({
  s0: "#3a2a5a",
  s1: "#7a4a7a",
  s2: "#e08a5a",
  s3: "#f4c47a",
  city: "#241a2e",
  cityL: "#3a2c44",
  window: "#ffd870",
  square: "#5a4a4a",
  squareL: "#7a6458",
  red: "#d43a3a",
  green: "#3aa86a",
  blue: "#4a7ad8",
  skin: "#e0b090",
  cloak: "#4a3a2a",
  moon: "#f4ecd0",
});
const carnSkyC = fracture(731, [[carnC.c.s0, carnC.c.s1], [carnC.c.s1, carnC.c.s2], [carnC.c.s2, carnC.c.s3]], 3, [-8, -8, 168, 50]);
const carnSquareC = fracture(733, [[carnC.c.square, carnC.c.squareL], [carnC.c.squareL, carnC.c.square]], 4, [-8, 70, 168, 108]);

function renderCarnivalOvertureC(r: Raster, f: Frame) {
  const { c } = carnC;
  paintPlanes(r, carnSkyC, f);
  r.fill(ellipse(140, 12, 5, 5, 0, Math.PI * 2, 14), c.moon);

  // The city's roofs and twin Gothic spires against the dusk, windows lit.
  r.fill([[40, 70], [40, 40], [52, 30], [64, 40], [64, 34], [76, 26], [88, 34], [88, 42], [100, 34], [112, 42], [112, 38], [124, 30], [136, 38], [136, 46], [162, 46], [162, 70]], c.city, c.cityL, 3);
  for (const x of [70, 82]) {
    r.fill([[x - 4, 40], [x + 4, 40], [x + 4, 20], [x, 6], [x - 4, 20]], c.city);
    r.dot(x - 3, 20, c.cityL);
    r.dot(x + 3, 20, c.cityL);
  }
  for (let k = 0; k < 18; k++) {
    const x = 44 + ((k * 23) % 114);
    const y = 44 + ((k * 7) % 20);
    if (f.still || hash(k, Math.floor(f.t * 0.5)) > 0.15) r.fill(rect(x, y, 2, 2), c.window);
  }
  paintPlanes(r, carnSquareC, f);

  // Strings of coloured lanterns swaying over the square.
  for (let row = 0; row < 2; row++) {
    const at = (k: number) => 52 + row * 8 + Math.sin((k / 8) * Math.PI) * 6 + wave(f, 1.1, k + row);
    for (let k = 0; k < 8; k++) r.line(48 + k * 13, at(k) - 2, 61 + k * 13, at(k + 1) - 2, c.squareL);
    for (let k = 0; k < 9; k++) {
      const x = 48 + k * 13;
      const y = at(k);
      r.fill(ellipse(x, y, 2, 2.5, 0, Math.PI * 2, 8), [c.red, c.green, c.window, c.blue][(k + row) % 4]);
    }
  }

  // The dancers whirl in a ring, skirts and ribbons flying.
  const spin = f.still ? 0 : f.t * 0.8;
  for (let k = 0; k < 7; k++) {
    const a = spin + (k / 7) * Math.PI * 2;
    const x = 104 + Math.cos(a) * 26;
    const y = 82 + Math.sin(a) * 6;
    const col = [c.red, c.blue, c.green][k % 3];
    r.fill([[x - 4, y + 8], [x + 4, y + 8], [x + 1, y], [x - 1, y]], col);
    r.fill(ellipse(x, y - 2, 1.8, 2, 0, Math.PI * 2, 8), c.skin);
    r.line(x + 1, y + 2, x + 5, y - 2 + Math.sin(a * 2) * 2, c.skin);
  }

  // On the hill road outside, the lone wanderer with his staff looks on.
  r.fill([[-4, 108], [-4, 62], [20, 66], [44, 80], [60, 108]], c.city, c.cityL, 2);
  const wx = 20;
  r.fill([[wx - 4, 82], [wx + 4, 82], [wx + 3, 64], [wx - 3, 64]], c.cloak);
  r.fill(ellipse(wx, 60, 2.8, 3.2, 0, Math.PI * 2, 10), c.skin);
  r.fill([[wx - 4, 58], [wx + 4, 58], [wx, 54]], c.cloak);
  r.line(wx + 6, 56, wx + 8, 84, c.squareL);
  r.line(wx + 3, 68, wx + 6, 66, c.skin);
}

// ---------------------------------------------------------------------------
// 70. Egmont Overture: Count Egmont in armour before a Flemish town, his banner high
// ---------------------------------------------------------------------------

const egmontC = palette({
  s0: "#3a2a3c",
  s1: "#6a3e46",
  dawn: "#d8875a",
  gold: "#f0c870",
  town: "#4a3a3a",
  townL: "#6e5650",
  roof: "#8e3a2e",
  win: "#f2d48a",
  steel: "#9aa2ae",
  steelD: "#5a6270",
  black: "#141016",
  ruff: "#efe8da",
  skin: "#d8a888",
  red: "#b42a2a",
  redD: "#6e1a20",
  ground: "#2e2620",
});
const egmontSkyC = fracture(740, [[egmontC.c.s0, egmontC.c.s1], [egmontC.c.s1, egmontC.c.dawn], [egmontC.c.s1, egmontC.c.s0]], 4, [-8, -8, 168, 64]);
const egmontGroundC = fracture(741, [[egmontC.c.ground, egmontC.c.town], [egmontC.c.town, egmontC.c.ground]], 3, [-8, 78, 168, 108]);

function renderEgmontC(r: Raster, f: Frame) {
  const { c } = egmontC;
  paintPlanes(r, egmontSkyC, f);
  // A low dawn sun breaking behind the town.
  r.fill(ellipse(118, 56, 14, 14, Math.PI, Math.PI * 2, 16), c.gold, c.dawn, 5);

  // The stepped gables of a Flemish town, lit windows, a belfry.
  const gables: [number, number, number][] = [[2, 18, 50], [20, 16, 44], [36, 20, 52], [92, 18, 46], [110, 16, 52], [126, 22, 42], [148, 16, 48]];
  for (const [x, w, top] of gables) {
    r.fill([[x, 80], [x, top + 6], [x + 3, top + 6], [x + 3, top + 3], [x + w / 2, top - 4], [x + w - 3, top + 3], [x + w - 3, top + 6], [x + w, top + 6], [x + w, 80]], c.town, c.townL, 3);
    for (let wy = top + 9; wy < 76; wy += 7) {
      if (hash(x, wy) > 0.45) r.fill(rect(x + w / 2 - 1, wy, 2, 3), c.win);
    }
  }
  r.fill([[60, 80], [60, 30], [66, 30], [66, 22], [69, 14], [72, 22], [72, 30], [78, 30], [78, 80]], c.town, c.townL, 2);
  r.fill(rect(66, 34, 6, 5), c.win);
  r.fill([[56, 80], [56, 44], [82, 44], [82, 80]], c.roof, c.redD, 4);
  r.fill(ellipse(69, 66, 6, 8, Math.PI, Math.PI * 2, 10).concat([[75, 80], [63, 80]]), c.black);
  paintPlanes(r, egmontGroundC, f);

  // Count Egmont, in armour and a white ruff, standing firm.
  const ex = 40;
  r.fill([[ex - 6, 62], [ex + 6, 62], [ex + 5, 80], [ex - 5, 80]], c.steel, c.steelD, 6);
  r.fill(rect(ex - 5, 80, 4, 14), c.black);
  r.fill(rect(ex + 1, 80, 4, 14), c.black);
  r.fill([[ex - 8, 62], [ex - 14, 76], [ex - 10, 94], [ex - 4, 66]], c.red, c.redD, 5);
  r.fill(ellipse(ex, 61, 6, 2, 0, Math.PI * 2, 12), c.ruff);
  r.fill(ellipse(ex, 55, 3.5, 4.5, 0, Math.PI * 2, 12), c.skin);
  r.fill(ellipse(ex, 51, 4.5, 2.5, Math.PI, Math.PI * 2, 8), c.black);
  r.fill(rect(ex - 2, 58, 4, 2), c.black);
  // His sword arm raises the banner.
  r.line(ex + 6, 64, ex + 12, 56, c.steel);
  r.line(ex + 12, 92, ex + 12, 18, c.black);
  r.fill(ellipse(ex + 12, 17, 1.5, 1.5, 0, Math.PI * 2, 6), c.gold);
  const fl = wave(f, 0.7);
  const flag: Pt[] = [];
  for (let k = 0; k <= 6; k++) flag.push([ex + 13 + k * 5, 20 + Math.sin(k * 0.9 + (f.still ? 0 : f.t * 1.1)) * 2 + fl]);
  for (let k = 6; k >= 0; k--) flag.push([ex + 13 + k * 5, 38 + k * 0.6 + Math.sin(k * 0.9 + (f.still ? 0 : f.t * 1.1)) * 2 + fl]);
  r.fill(flag.map((p) => drift(p, f, 0.3)), c.ruff, c.gold, 2);
  // The ragged red saltire of Burgundy, under which the Low Countries' nobles served.
  const fy = Math.sin(3 * 0.9 + (f.still ? 0 : f.t * 1.1)) * 2 + fl;
  r.line(ex + 16, 23 + fy, ex + 40, 37 + fy, c.red);
  r.line(ex + 17, 23 + fy, ex + 41, 37 + fy, c.red);
  r.line(ex + 16, 37 + fy, ex + 40, 23 + fy, c.red);
  r.line(ex + 17, 37 + fy, ex + 41, 23 + fy, c.red);
}

// ---------------------------------------------------------------------------
// 71. Night on Bald Mountain: witches round Chernobog, a village church at the foot
// ---------------------------------------------------------------------------

const baldMountainC = palette({
  n0: "#0c0a1a",
  n1: "#1e1430",
  n2: "#3a1e3e",
  moon: "#e8e0b0",
  rock: "#1a1620",
  rockL: "#2e2632",
  fire: "#e8622a",
  fireL: "#f8c24a",
  wing: "#060408",
  eye: "#ff4a2a",
  witch: "#100c12",
  broom: "#8a5a2a",
  church: "#c8bca0",
  churchS: "#8a806a",
  dome: "#4a8a6a",
  dawn: "#c86a5a",
});
const baldMountainSkyC = fracture(750, [[baldMountainC.c.n0, baldMountainC.c.n1], [baldMountainC.c.n1, baldMountainC.c.n2], [baldMountainC.c.n1, baldMountainC.c.n0]], 4);

function renderBaldMountainC(r: Raster, f: Frame) {
  const { c } = baldMountainC;
  paintPlanes(r, baldMountainSkyC, f);
  r.fill(ellipse(140, 16, 8, 8, 0, Math.PI * 2, 18), c.moon);
  r.fill(ellipse(143, 14, 7, 7, 0, Math.PI * 2, 18), c.n1, c.moon, 3);

  // The bare black mountain, its summit fires flickering.
  r.fill([[-4, 100], [-4, 70], [24, 52], [50, 40], [66, 38], [86, 46], [112, 62], [132, 74], [164, 82], [164, 100]], c.rock, c.rockL, 3);
  for (let k = 0; k < 4; k++) {
    const fx = 48 + k * 9;
    const h = 4 + (f.still ? 1 : Math.abs(Math.sin(f.t * 3 + k * 2)) * 3);
    r.fill([[fx - 3, 42 + (k % 2)], [fx, 42 - h], [fx + 3, 42 + (k % 2)]], c.fire, c.fireL, 5);
  }

  // Chernobog rises over the summit, wings spread, eyes burning.
  const lift = wave(f, 0.25) * 1.5;
  const wingL: Pt[] = [[60, 30], [30, 6], [36, 18], [20, 12], [30, 26], [14, 26], [40, 36]];
  const wingR: Pt[] = wingL.map(([x, y]) => [132 - x, y]);
  r.fill(wingL.map((p) => drift([p[0], p[1] + lift], f, 0.6)), c.wing);
  r.fill(wingR.map((p) => drift([p[0], p[1] + lift], f, 0.6)), c.wing);
  r.fill([[58, 40], [60, 22 + lift], [72, 22 + lift], [74, 40]], c.wing);
  r.fill(ellipse(66, 18 + lift, 6, 6, 0, Math.PI * 2, 12), c.wing);
  r.fill([[61, 14 + lift], [58, 4 + lift], [64, 12 + lift]], c.wing);
  r.fill([[71, 14 + lift], [74, 4 + lift], [68, 12 + lift]], c.wing);
  r.dot(64, 18 + lift, c.eye);
  r.dot(68, 18 + lift, c.eye);

  // Witches on broomsticks circling the mountain.
  for (let k = 0; k < 4; k++) {
    const a = (f.still ? 0 : f.t * 0.25) + k * (Math.PI / 2);
    const wx = 66 + Math.cos(a) * 44;
    const wy = 40 + Math.sin(a) * 14;
    const dir = Math.sin(a) > 0 ? -1 : 1;
    r.line(wx - 6 * dir, wy + 2, wx + 6 * dir, wy, c.broom);
    r.fill([[wx - 6 * dir, wy], [wx - 10 * dir, wy + 4], [wx - 5 * dir, wy + 3]], c.broom);
    r.fill([[wx - 2, wy + 1], [wx + 2, wy + 1], [wx + 1, wy - 5], [wx - 1, wy - 5]], c.witch);
    r.fill([[wx - 3, wy - 5], [wx + 3, wy - 5], [wx + dir, wy - 11]], c.witch);
  }

  // At the foot, a village church with an onion dome; its bell will end the night.
  r.fill(rect(120, 76, 20, 18), c.church, c.churchS, 4);
  r.fill(rect(126, 62, 8, 14), c.church, c.churchS, 4);
  r.fill(ellipse(130, 60, 5, 6, 0, Math.PI * 2, 12), c.dome);
  r.line(130, 54, 130, 49, c.church);
  r.line(128, 51, 132, 51, c.church);
  r.fill(rect(129, 66, 2, 4), c.fireL);
  r.fill(rect(127, 84, 6, 10), c.rock);
  r.fill([[-4, 100], [-4, 96], [164, 92], [164, 100]], c.dawn, c.rock, 8);
}

// ---------------------------------------------------------------------------
// 72. William Tell Overture: an Alpine meadow, a herdsman's horn, a storm and Tell's crossbow
// ---------------------------------------------------------------------------

const williamTellC = palette({
  s0: "#8ec4e8",
  s1: "#c8e4f4",
  storm: "#4a5266",
  stormD: "#2e3444",
  bolt: "#fff6c0",
  snow: "#f4f6fa",
  rock: "#7a8494",
  rockD: "#4e5664",
  grass: "#5a9a3a",
  grassL: "#8ac454",
  pine: "#1e4a2e",
  cow: "#8a4a2a",
  white: "#f2ece0",
  wood: "#a06a34",
  woodD: "#5e3a1a",
  red: "#c43a2a",
  apple: "#d8302a",
  leaf: "#3a7a2a",
});
const williamTellSkyC = fracture(760, [[williamTellC.c.s0, williamTellC.c.s1], [williamTellC.c.s1, williamTellC.c.s0]], 3, [-8, -8, 168, 50]);
const williamTellMeadowC = fracture(761, [[williamTellC.c.grass, williamTellC.c.grassL], [williamTellC.c.grassL, williamTellC.c.grass]], 4, [-8, 62, 168, 108]);

function renderWilliamTellC(r: Raster, f: Frame) {
  const { c } = williamTellC;
  paintPlanes(r, williamTellSkyC, f);

  // Storm clouds gather on the left, lightning now and then.
  const drift0 = wave(f, 0.1) * 3;
  r.fill([[-4, -4], [64 + drift0, -4], [70 + drift0, 6], [58 + drift0, 14], [40, 18], [20, 14], [-4, 20]], c.storm, c.stormD, 6);
  if (!f.still && f.t % 7 < 0.3) {
    r.stroke([[44, 14], [38, 24], [44, 26], [36, 40]], c.bolt, false);
  }
  for (let k = 0; k < 8; k++) r.line(6 + k * 7, 18 + (k % 3), 2 + k * 7, 26 + (k % 3), c.stormD);

  // Snowy Alps.
  r.fill([[-4, 66], [20, 34], [36, 46], [62, 22], [86, 44], [104, 30], [130, 50], [146, 36], [164, 52], [164, 66]], c.rock, c.rockD, 5);
  r.fill([[52, 32], [62, 22], [72, 32], [66, 30], [60, 34]], c.snow);
  r.fill([[98, 36], [104, 30], [110, 36], [104, 35]], c.snow);
  r.fill([[140, 42], [146, 36], [152, 42], [146, 41]], c.snow);
  r.fill([[14, 42], [20, 34], [26, 42], [20, 40]], c.snow);
  paintPlanes(r, williamTellMeadowC, f);
  for (const px of [6, 14, 150]) {
    r.fill([[px - 4, 70], [px, 56], [px + 4, 70]], c.pine);
    r.fill([[px - 5, 76], [px, 62], [px + 5, 76]], c.pine);
  }

  // Cows at pasture for the Ranz des vaches, a herdsman with his alphorn.
  const cows: [number, number][] = [[62, 74], [84, 80], [110, 72]];
  cows.forEach(([cx, cy], i) => {
    const nod = wave(f, 0.6, i * 2) > 0.5 ? 1 : 0;
    r.fill(rect(cx - 6, cy - 4, 12, 6), c.cow, c.white, 4);
    r.fill(rect(cx + 5, cy - 5 + nod, 4, 4), c.cow);
    for (const lx of [cx - 5, cx - 2, cx + 2, cx + 4]) r.line(lx, cy + 2, lx, cy + 5, c.woodD);
    r.dot(cx + 8, cy - 3 + nod, c.white);
  });
  r.fill(rect(128, 66, 5, 12), c.red);
  r.fill(ellipse(130.5, 63, 2.5, 3, 0, Math.PI * 2, 10), c.white);
  r.fill(rect(129, 78, 1, 6), c.woodD);
  r.fill(rect(132, 78, 1, 6), c.woodD);
  r.line(131, 66, 104, 92, c.wood);
  r.line(132, 66, 105, 92, c.wood);
  r.fill([[100, 90], [106, 88], [107, 95], [101, 95]], c.wood, c.woodD, 4);

  // Tell's crossbow and the apple, in the foreground.
  r.line(18, 96, 48, 80, c.woodD);
  r.line(19, 96, 49, 80, c.woodD);
  r.stroke([[34, 78], [44, 82], [50, 92]], c.wood, false);
  r.stroke([[34, 78], [40, 88], [50, 92]], c.woodD, false);
  r.fill(ellipse(26, 82, 4, 4, 0, Math.PI * 2, 12), c.apple);
  r.dot(25, 80, c.white);
  r.line(26, 78, 27, 76, c.woodD);
  r.fill([[27, 77], [31, 75], [29, 78]], c.leaf);
  r.line(44, 86, 62, 92, c.woodD);
  r.fill([[62, 92], [58, 90], [59, 94]], c.rock);
}

// ---------------------------------------------------------------------------
// 73. Hungarian Rhapsody No. 2: a lantern-lit csárda, a fiddler, a cimbalom and dancers
// ---------------------------------------------------------------------------

const hungarianRhapsodyC = palette({
  w0: "#3a1e14",
  w1: "#5a2e1a",
  w2: "#7a4224",
  lamp: "#f8d27a",
  glow: "#e8a04a",
  floor: "#6a4426",
  floorL: "#8a5a32",
  wood: "#a0642e",
  string: "#f0e6c8",
  black: "#141010",
  skin: "#d8a47c",
  shirt: "#f2ece0",
  red: "#c4282a",
  green: "#2e7a3a",
  blue: "#2a4a8a",
  gold: "#e8c040",
});
const hungarianRhapsodyWallC = fracture(770, [[hungarianRhapsodyC.c.w0, hungarianRhapsodyC.c.w1], [hungarianRhapsodyC.c.w1, hungarianRhapsodyC.c.w2], [hungarianRhapsodyC.c.w1, hungarianRhapsodyC.c.w0]], 4, [-8, -8, 168, 66]);
const hungarianRhapsodyFloorC = fracture(771, [[hungarianRhapsodyC.c.floor, hungarianRhapsodyC.c.floorL], [hungarianRhapsodyC.c.floorL, hungarianRhapsodyC.c.floor]], 3, [-8, 66, 168, 108]);

function renderHungarianRhapsodyC(r: Raster, f: Frame) {
  const { c } = hungarianRhapsodyC;
  paintPlanes(r, hungarianRhapsodyWallC, f);
  paintPlanes(r, hungarianRhapsodyFloorC, f);

  // A hanging lantern, its pool of warm light.
  const sway = wave(f, 0.5) * 2;
  r.line(80, 0, 80 + sway, 10, c.black);
  r.fill(rect(77 + sway, 10, 6, 7), c.lamp, c.glow, 4);
  r.tint(ellipse(80, 40, 40, 30, 0, Math.PI * 2, 24), { [c.w0]: c.w1, [c.w1]: c.w2 }, 6);
  // Folk-painted plates on the wall.
  for (const [px, col] of [[16, c.red], [34, c.blue], [126, c.green], [144, c.red]] as [number, number][]) {
    r.fill(ellipse(px, 22, 6, 6, 0, Math.PI * 2, 14), c.shirt);
    r.fill(ellipse(px, 22, 3, 3, 0, Math.PI * 2, 10), col);
  }

  // The cimbalom on its legs, hammers dancing over the strings.
  r.fill([[10, 62], [56, 62], [52, 72], [14, 72]], c.wood, c.w2, 4);
  for (let k = 0; k < 6; k++) r.line(14, 64 + k * 1.4, 52, 64 + k * 1.4, c.string);
  r.fill(rect(15, 72, 2, 20), c.w0);
  r.fill(rect(49, 72, 2, 20), c.w0);
  const hit = f.still ? 0 : Math.sin(f.t * 6) * 2;
  r.fill([[28, 48], [36, 48], [37, 60], [27, 60]], c.shirt);
  r.fill(ellipse(32, 44, 3, 3.5, 0, Math.PI * 2, 10), c.skin);
  r.fill(ellipse(32, 41, 3.5, 2, Math.PI, Math.PI * 2, 8), c.black);
  r.line(28, 52, 24, 63 + hit, c.skin);
  r.line(36, 52, 40, 63 - hit, c.skin);
  r.dot(24, 64 + hit, c.black);
  r.dot(40, 64 - hit, c.black);

  // The fiddler, in an embroidered vest.
  const bow = wave(f, 1.6) * 5;
  r.fill([[70, 52], [80, 52], [81, 76], [69, 76]], c.shirt);
  r.fill([[70, 52], [74, 52], [74, 70], [70, 70]], c.black);
  r.fill([[76, 52], [80, 52], [80, 70], [76, 70]], c.black);
  for (let y = 56; y < 68; y += 4) {
    r.dot(72, y, c.red);
    r.dot(78, y, c.gold);
  }
  r.fill(rect(70, 76, 4, 16), c.black);
  r.fill(rect(76, 76, 4, 16), c.black);
  r.fill(ellipse(75, 47, 3.5, 4, 0, Math.PI * 2, 10), c.skin);
  r.fill(ellipse(75, 44, 4, 2.2, Math.PI, Math.PI * 2, 8), c.black);
  r.fill(place([[-2, -6], [2, -6], [3, 6], [-3, 6]], 66, 54, 1.0), c.wood);
  r.line(70, 52, 58, 58, c.wood);
  r.line(80, 58, 62 + bow, 48 - bow * 0.3, c.string);
  r.line(80, 58, 70, 54, c.skin);

  // A couple dancing the friska.
  const spin = f.still ? 0 : f.t * 1.4;
  const dx = 124;
  const ox = Math.cos(spin) * 5;
  r.fill([[dx - 12 + ox, 92], [dx - 3 + ox, 62], [dx + 6 + ox, 92]], c.red, c.gold, 2);
  r.fill(rect(dx - 5 + ox, 54, 4, 10), c.shirt);
  r.fill(ellipse(dx - 3 + ox, 50, 3, 3.5, 0, Math.PI * 2, 10), c.skin);
  r.fill(ellipse(dx - 3 + ox, 47, 3.2, 2, Math.PI, Math.PI * 2, 8), c.red);
  r.fill(rect(dx + 6 - ox, 52, 6, 22), c.blue);
  r.fill(rect(dx + 6 - ox, 74, 2, 18), c.black);
  r.fill(rect(dx + 10 - ox, 74, 2, 18), c.black);
  r.fill(ellipse(dx + 9 - ox, 48, 3, 3.5, 0, Math.PI * 2, 10), c.skin);
  r.fill(rect(dx + 5 - ox, 43, 8, 2), c.black);
  r.line(dx + ox, 58, dx + 6 - ox, 58, c.skin);
}

// ---------------------------------------------------------------------------
// 74. Te Deum, Prelude: trumpets and drums before a domed Baroque church, banners flying
// ---------------------------------------------------------------------------

const teDeumC = palette({
  s0: "#4a7ac8",
  s1: "#8ab4e8",
  s2: "#d4e4f4",
  stone: "#e8dcc0",
  stoneS: "#b8a882",
  dome: "#5a6a8a",
  domeL: "#8a9ab4",
  gold: "#f0c848",
  goldD: "#a87a20",
  dark: "#2a2430",
  blue: "#2a3a8a",
  fleur: "#f6eaa8",
  red: "#a82a2a",
  white: "#f6f2ea",
  skin: "#e0b090",
  drum: "#8a4a24",
});
const teDeumSkyC = fracture(780, [[teDeumC.c.s0, teDeumC.c.s1], [teDeumC.c.s1, teDeumC.c.s2], [teDeumC.c.s1, teDeumC.c.s0]], 4, [-8, -8, 168, 70]);

function renderTeDeumC(r: Raster, f: Frame) {
  const { c } = teDeumC;
  paintPlanes(r, teDeumSkyC, f);

  // The domed church of Saint-Louis: columns, pediment, gilded cross.
  r.fill(ellipse(80, 30, 20, 18, Math.PI, Math.PI * 2, 16).concat([[100, 32], [60, 32]]), c.dome, c.domeL, 4);
  for (let k = -3; k <= 3; k++) r.line(80 + k * 5, 14 + Math.abs(k) * 1.5, 80 + k * 6, 30, c.domeL);
  r.fill(rect(77, 6, 6, 6), c.gold, c.goldD, 4);
  r.line(80, 0, 80, 6, c.gold);
  r.line(78, 2, 82, 2, c.gold);
  r.fill(rect(56, 30, 48, 6), c.stone, c.stoneS, 3);
  r.fill([[44, 48], [80, 34], [116, 48]], c.stone, c.stoneS, 4);
  r.stroke([[48, 47], [80, 36], [112, 47]], c.stoneS, false);
  r.fill(rect(44, 48, 72, 40), c.stone, c.stoneS, 2);
  for (let x = 48; x < 114; x += 9) r.fill(rect(x, 52, 3, 32), c.white, c.stoneS, 3);
  r.fill(ellipse(80, 72, 6, 7, Math.PI, Math.PI * 2, 10).concat([[86, 88], [74, 88]]), c.dark);

  // Royal blue banners with gold lilies, rippling in the wind.
  for (const bx of [24, 136]) {
    r.line(bx, 94, bx, 18, c.dark);
    const pts: Pt[] = [];
    for (let k = 0; k <= 4; k++) pts.push([bx + 1 + k * 4, 20 + Math.sin(k + (f.still ? 0 : f.t * 1.3) + bx) * 1.5]);
    for (let k = 4; k >= 0; k--) pts.push([bx + 1 + k * 4, 40 + Math.sin(k + (f.still ? 0 : f.t * 1.3) + bx) * 1.5]);
    r.fill(pts, c.blue);
    r.fill([[bx + 9, 26], [bx + 11, 30], [bx + 9, 34], [bx + 7, 30]], c.fleur);
  }

  // Two trumpeters raise their bells; the timpanist strikes.
  const lift = wave(f, 0.9) * 1.5;
  for (const tx of [12, 36]) {
    r.fill([[tx - 4, 74], [tx + 4, 74], [tx + 4, 92], [tx - 4, 92]], c.red, c.dark, 3);
    r.fill(ellipse(tx, 70, 3, 3.5, 0, Math.PI * 2, 10), c.skin);
    r.fill(ellipse(tx, 67, 3.5, 2, Math.PI, Math.PI * 2, 8), c.dark);
    r.line(tx + 2, 71, tx + 16, 64 - lift, c.gold);
    r.line(tx + 2, 72, tx + 16, 65 - lift, c.goldD);
    r.fill([[tx + 15, 61 - lift], [tx + 19, 59 - lift], [tx + 19, 68 - lift], [tx + 15, 67 - lift]], c.gold, c.goldD, 3);
    r.fill([[tx + 6, 68 - lift], [tx + 12, 66 - lift], [tx + 12, 72 - lift], [tx + 6, 74 - lift]], c.blue);
  }
  const strike = f.still ? 0 : Math.max(0, Math.sin(f.t * 4)) * 3;
  for (const dx of [124, 140]) {
    r.fill(ellipse(dx, 84, 7, 8, 0, Math.PI, 12).concat([[dx + 7, 84], [dx - 7, 84]]), c.drum, c.goldD, 3);
    r.fill(ellipse(dx, 84, 7, 2, 0, Math.PI * 2, 12), c.white);
  }
  r.fill([[128, 62], [136, 62], [137, 80], [127, 80]], c.red, c.dark, 3);
  r.fill(ellipse(132, 58, 3, 3.5, 0, Math.PI * 2, 10), c.skin);
  r.fill(ellipse(132, 55, 3.5, 2, Math.PI, Math.PI * 2, 8), c.dark);
  r.line(128, 66, 122, 78 - strike, c.white);
  r.line(136, 66, 142, 78 + strike - 3, c.white);
  r.dot(122, 79 - strike, c.dark);
  r.dot(142, 79 + strike - 3, c.dark);
}

// ---------------------------------------------------------------------------
// 75. Šárka: the warrior maiden bound to an oak, Ctirad riding up, spears in the rocks
// ---------------------------------------------------------------------------

const sarkaC = palette({
  s0: "#2a3a3e",
  s1: "#4a5a52",
  s2: "#8a8a6a",
  sun: "#e8b45a",
  rock: "#5a5650",
  rockD: "#3a3634",
  leaf: "#2e4a2a",
  leafL: "#4e6e3a",
  bark: "#4a3220",
  dress: "#e8e0c8",
  hair: "#c8902a",
  skin: "#e0b898",
  rope: "#b89a5a",
  horn: "#e8d6a0",
  steel: "#a8b0b8",
  steelD: "#626a74",
  horse: "#6a4a32",
  red: "#9a2a22",
  spear: "#d8dce0",
});
const sarkaSkyC = fracture(790, [[sarkaC.c.s0, sarkaC.c.s1], [sarkaC.c.s1, sarkaC.c.s2], [sarkaC.c.s1, sarkaC.c.s0]], 4, [-8, -8, 168, 60]);
const sarkaGroundC = fracture(791, [[sarkaC.c.leaf, sarkaC.c.leafL], [sarkaC.c.leafL, sarkaC.c.leaf], [sarkaC.c.leaf, sarkaC.c.rockD]], 4, [-8, 74, 168, 108]);

function renderSarkaC(r: Raster, f: Frame) {
  const { c } = sarkaC;
  paintPlanes(r, sarkaSkyC, f);
  r.fill(ellipse(112, 52, 12, 12, Math.PI, Math.PI * 2, 14), c.sun, c.s2, 4);

  // The rocky gorge, where the other maidens wait in hiding: only their spear tips show.
  r.fill([[-4, 80], [-4, 30], [10, 22], [22, 34], [30, 28], [40, 80]], c.rock, c.rockD, 5);
  r.fill([[118, 80], [128, 36], [140, 26], [152, 34], [164, 24], [164, 80]], c.rock, c.rockD, 5);
  for (let k = 0; k < 5; k++) {
    const sx = 132 + k * 6;
    const up = f.still ? 0 : Math.max(0, Math.sin(f.t * 0.4 + k)) * 2;
    r.line(sx, 30 - up + (k % 2) * 3, sx, 40, c.steelD);
    r.fill([[sx - 1, 30 - up + (k % 2) * 3], [sx, 26 - up + (k % 2) * 3], [sx + 1, 30 - up + (k % 2) * 3]], c.spear);
  }
  for (let k = 0; k < 3; k++) {
    const sx = 14 + k * 7;
    r.line(sx, 30 + k * 2, sx, 42, c.steelD);
    r.fill([[sx - 1, 30 + k * 2], [sx, 26 + k * 2], [sx + 1, 30 + k * 2]], c.spear);
  }
  paintPlanes(r, sarkaGroundC, f);

  // The great oak, its crown stirring.
  r.fill([[44, 94], [48, 40], [56, 40], [60, 94]], c.bark);
  r.line(50, 44, 36, 30, c.bark);
  r.line(55, 44, 70, 28, c.bark);
  for (const [lx, ly, lr] of [[40, 22, 12], [58, 16, 14], [72, 26, 10], [34, 32, 8]] as [number, number, number][]) {
    r.fill(ellipse(lx + wave(f, 0.3, lx) * 0.8, ly, lr, lr * 0.8, 0, Math.PI * 2, 16), c.leaf, c.leafL, 5);
  }

  // Šárka, bound to the trunk, her hunting horn at her side.
  r.fill([[47, 56], [57, 56], [60, 88], [44, 88]], c.dress, c.s2, 3);
  r.fill([[47, 48], [52, 45], [57, 48], [58, 64], [46, 64]], c.hair);
  r.fill(ellipse(52, 51, 3, 3.5, 0, Math.PI * 2, 10), c.skin);
  r.fill(ellipse(52, 48, 3.5, 2, Math.PI, Math.PI * 2, 8), c.hair);
  for (const y of [62, 70, 78]) r.line(44, y, 60, y + 1, c.rope);
  r.fill([[60, 72], [66, 74], [68, 70], [69, 76], [61, 76]], c.horn);
  r.line(58, 66, 62, 72, c.rope);

  // Ctirad rides up, armoured, to set her free.
  const trot = wave(f, 1.2);
  const hx = 98;
  const hy = trot;
  r.fill([[hx - 16, 66 + hy], [hx + 10, 66 + hy], [hx + 12, 72 + hy], [hx + 8, 80 + hy], [hx - 14, 80 + hy], [hx - 18, 72 + hy]], c.horse);
  r.fill([[hx - 18, 70 + hy], [hx - 14, 66 + hy], [hx - 20, 52 + hy], [hx - 25, 54 + hy]], c.horse);
  r.fill([[hx - 25, 52 + hy], [hx - 20, 50 + hy], [hx - 27, 60 + hy], [hx - 31, 59 + hy]], c.horse);
  r.line(hx - 21, 51 + hy, hx - 17, 64 + hy, c.bark);
  r.dot(hx - 24, 54 + hy, c.rockD);
  const step = f.still ? 0 : Math.sin(f.t * 2.4) * 2;
  for (const [lx, s2] of [[hx - 14, step], [hx - 10, -step], [hx + 4, -step], [hx + 8, step]] as [number, number][]) {
    r.line(lx, 80 + hy, lx + s2, 93, c.horse);
    r.line(lx + 1, 80 + hy, lx + 1 + s2, 93, c.horse);
  }
  r.line(hx + 11, 68 + hy, hx + 15, 82 + hy, c.bark);
  r.line(hx + 12, 68 + hy, hx + 16, 82 + hy, c.bark);
  r.fill([[hx - 10, 62 + hy], [hx + 4, 62 + hy], [hx + 6, 72 + hy], [hx - 12, 72 + hy]], c.red);
  // Ctirad in mail and helm, his spear upright.
  r.fill([[hx - 7, 46 + hy], [hx + 1, 46 + hy], [hx + 2, 64 + hy], [hx - 8, 64 + hy]], c.steel, c.steelD, 4);
  r.line(hx - 3, 64 + hy, hx - 5, 76 + hy, c.steelD);
  r.line(hx - 2, 64 + hy, hx - 4, 76 + hy, c.steelD);
  r.fill(ellipse(hx - 3, 42 + hy, 3.5, 4, 0, Math.PI * 2, 10), c.steel);
  r.fill([[hx - 7, 41 + hy], [hx + 1, 41 + hy], [hx - 3, 36 + hy]], c.steel);
  r.fill(rect(hx - 6, 42 + hy, 6, 1), c.steelD);
  r.line(hx + 2, 50 + hy, hx - 2, 58 + hy, c.steel);
  r.line(hx + 4, 24 + hy, hx + 4, 74 + hy, c.bark);
  r.fill([[hx + 3, 24 + hy], [hx + 4, 19 + hy], [hx + 5, 24 + hy]], c.spear);
}

// ---------------------------------------------------------------------------
// 76. Für Elise: a Viennese fortepiano in April, the album leaf on its desk, an unknown silhouette
// ---------------------------------------------------------------------------

const furEliseC = palette({
  w0: "#5e4446",
  w1: "#7e5a54",
  w2: "#9c7462",
  fl0: "#33241e",
  fl1: "#4e3a2c",
  wood: "#5a3420",
  woodL: "#7e4c2c",
  ivory: "#ece2c8",
  ebony: "#1a1210",
  paper: "#efe6cc",
  paperS: "#b8a684",
  ink: "#2a1e16",
  gold: "#c89a3a",
  goldD: "#8a6424",
  cream: "#e4d6b8",
  shade: "#141010",
  sky: "#b4cad4",
  skyL: "#d8e4e2",
  frame: "#dccfb4",
  branch: "#4a3426",
  blossom: "#eeb2c0",
  blossomL: "#fadce2",
  flame: "#f8d070",
  wax: "#f0e8d8",
});
const furEliseWallC = fracture(800, [[furEliseC.c.w0, furEliseC.c.w1], [furEliseC.c.w1, furEliseC.c.w2], [furEliseC.c.w1, furEliseC.c.w0]], 4, [-8, -8, 168, 72]);
const furEliseFloorC = fracture(801, [[furEliseC.c.fl0, furEliseC.c.fl1], [furEliseC.c.fl1, furEliseC.c.fl0], [furEliseC.c.fl0, furEliseC.c.wood]], 3, [-8, 72, 168, 108]);
const furEliseBlossoms: Pt[] = [[100, 14], [96, 19], [92, 17], [89, 24], [85, 27], [94, 26], [99, 22], [87, 31]];

function renderFurEliseC(r: Raster, f: Frame) {
  const { c } = furEliseC;
  paintPlanes(r, furEliseWallC, f);
  paintPlanes(r, furEliseFloorC, f);

  // An April window, a branch of blossom across it, petals drifting into the room.
  r.fill(rect(74, 6, 32, 50), c.frame);
  r.fill(rect(76, 8, 28, 46), c.sky, c.skyL, 5);
  r.line(104, 12, 84, 32, c.branch);
  r.line(104, 13, 85, 33, c.branch);
  r.line(95, 21, 92, 14, c.branch);
  furEliseBlossoms.forEach(([bx, by], i) => {
    r.fill(ellipse(bx, by, 2, 1.6, 0, Math.PI * 2, 8), c.blossom);
    if (f.still || wave(f, 0.5, i) > -0.3) r.dot(bx, by, c.blossomL);
  });
  r.fill(rect(89, 8, 2, 46), c.frame);
  r.fill(rect(76, 30, 28, 2), c.frame);
  for (let k = 0; k < 4; k++) {
    const fall = f.still ? k * 9 : (f.t * 2.5 + k * 9) % 40;
    r.dot(80 + k * 6 + Math.sin(f.t * 0.8 + k) * 3, 56 + fall * 0.9, c.blossom);
  }

  // A silhouette in a gilt oval: whoever Elise was, she keeps her face turned away.
  r.fill(ellipse(130, 32, 13, 16, 0, Math.PI * 2, 24), c.gold, c.goldD, 4);
  r.fill(ellipse(130, 32, 11, 14, 0, Math.PI * 2, 24), c.cream);
  r.fill([[122, 46], [140, 46], [136, 41], [136, 31], [134, 23], [130, 20], [126, 21], [124, 24], [124, 27], [121, 30], [123, 31], [122, 33], [123, 34], [123, 36], [126, 37], [127, 42]], c.shade);
  r.fill(ellipse(136, 24, 3.5, 3.5, 0, Math.PI * 2, 10), c.shade);
  r.line(130, 4, 130, 16, c.goldD);

  // The fortepiano, its candle, and the album leaf open on the music desk.
  r.fill([[24, 54], [52, 54], [50, 32], [26, 32]], c.wood, c.woodL, 3);
  const leaf: Pt[] = [[27, 52], [49, 52], [48, 34], [28, 34]];
  r.fill(leaf.map((p) => drift(p, f, 0.3)), c.paper, c.paperS, 2);
  for (let k = 0; k < 5; k++) r.line(30, 38 + k * 2, 46, 38 + k * 2, c.paperS);
  // The opening's rocking between E and D-sharp, one note lit at a time.
  const rock = f.still ? 0 : Math.floor(f.t * 2) % 2;
  for (let n = 0; n < 6; n++) r.dot(31 + n * 2.5, 40 + ((n + rock) % 2), c.ink);
  for (let k = 0; k < 3; k++) r.line(30, 46 + k * 2, 30 + 14 - k * 3, 46 + k * 2, c.paperS);
  r.fill(rect(4, 54, 70, 13), c.wood, c.woodL, 2);
  r.line(4, 54, 73, 54, c.woodL);
  r.fill(rect(16, 57, 38, 5), c.ivory);
  for (let x = 18; x < 53; x += 3) if (x % 21 !== 0) r.fill(rect(x, 57, 1, 3), c.ebony);
  for (const x of [6, 38, 70]) r.fill([[x - 1, 67], [x + 2, 67], [x + 1, 90], [x, 90]], c.wood);
  r.fill(rect(60, 47, 3, 7), c.wax);
  const flick = wave(f, 3.1) * 0.6;
  r.fill([[60 + flick, 46], [61.5, 41 + flick], [63 - flick, 46]], c.flame);
}

// ---------------------------------------------------------------------------
// 77. Toccata and Fugue: a dark organ loft, the pipes fanned out, a copy of the score by candlelight
// ---------------------------------------------------------------------------

const toccataC = palette({
  s0: "#14101c",
  s1: "#251c34",
  s2: "#3a2a4a",
  pipe: "#b8bcc8",
  pipeL: "#e8eaf0",
  pipeD: "#6a6c80",
  mouth: "#0e0c14",
  wood: "#5a3420",
  woodL: "#8a5632",
  key: "#ece2c8",
  ebony: "#1a1210",
  paper: "#efe6cc",
  paperS: "#b8a684",
  ink: "#2a1e16",
  wax: "#f0e8d8",
  flame: "#f8d070",
  glow: "#7a5a3a",
});
const toccataWallC = fracture(810, [[toccataC.c.s0, toccataC.c.s1], [toccataC.c.s1, toccataC.c.s0], [toccataC.c.s1, toccataC.c.s2]], 4);

function renderToccataC(r: Raster, f: Frame) {
  const { c } = toccataC;
  paintPlanes(r, toccataWallC, f);
  // Candlelight pools on the wall behind the score.
  r.fill(ellipse(128, 52, 24, 20, 0, Math.PI * 2, 20), c.s2, c.glow, 3);

  // The pipes, tallest in the middle, a bright glint running along them.
  const lit = f.still ? 5 : Math.floor(f.t * 3) % 12;
  for (let i = 0; i < 12; i++) {
    const x = 24 + i * 6;
    const h = 58 - Math.abs(i - 5.5) * 5;
    r.fill(rect(x, 72 - h, 5, h), c.pipe, c.pipeD, 3);
    r.fill(rect(x, 72 - h, 1, h), c.pipeL);
    r.fill(rect(x + 1, 72 - 10, 3, 3), c.mouth);
    r.fill(ellipse(x + 2.5, 72 - h, 2.5, 1, 0, Math.PI * 2, 8), c.mouth);
    if (i === lit) r.fill(rect(x + 1, 74 - h, 2, h - 4), c.pipeL);
  }

  // The console: case, keys and a long pedal bar.
  r.fill(rect(16, 72, 84, 22), c.wood, c.woodL, 2);
  r.line(16, 72, 99, 72, c.woodL);
  r.fill(rect(22, 76, 72, 6), c.key);
  for (let x = 24; x < 92; x += 4) r.fill(rect(x, 76, 1, 4), c.ebony);
  r.fill(rect(26, 88, 64, 3), c.woodL);

  // The score on a stand, a candle beside it.
  r.fill([[110, 78], [146, 78], [144, 48], [112, 48]].map((p) => drift(p as Pt, f, 0.3)), c.paper, c.paperS, 2);
  for (let k = 0; k < 5; k++) r.line(115, 54 + k * 4, 141, 54 + k * 4, c.paperS);
  const run = f.still ? 3 : Math.floor(f.t * 4) % 8;
  for (let n = 0; n < 8; n++) r.dot(116 + n * 3, 66 - Math.abs(n - 3.5) * 2 - (n === run ? 1 : 0), c.ink);
  r.fill(rect(124, 76, 4, 18), c.wood);
  r.fill(rect(150, 70, 4, 24), c.wax);
  const flick = wave(f, 3.3) * 0.6;
  r.fill([[150 + flick, 69], [152, 63 + flick], [154 - flick, 69]], c.flame);
}

// ---------------------------------------------------------------------------
// 78. Canon in D: three violins entering one after another over a walking bass, a wedding ring
// ---------------------------------------------------------------------------

const canonC = palette({
  w0: "#4a5266",
  w1: "#667088",
  w2: "#8490a4",
  fl0: "#3a2a22",
  fl1: "#5a4032",
  vio: "#a8541e",
  vioL: "#d88a3e",
  vioD: "#6a3010",
  string: "#e8dcc0",
  ebony: "#1a1210",
  cello: "#8a3c1c",
  celloL: "#b8602c",
  paper: "#efe6cc",
  paperS: "#b8a684",
  ink: "#2a1e16",
  gold: "#e0b84a",
  goldD: "#8a6424",
  cush: "#7a2a3a",
  cushL: "#a8485a",
  glass: "#cfe0ec",
  frame: "#d8ccb0",
});
const canonWallC = fracture(820, [[canonC.c.w0, canonC.c.w1], [canonC.c.w1, canonC.c.w2], [canonC.c.w1, canonC.c.w0]], 4, [-8, -8, 168, 74]);
const canonFloorC = fracture(821, [[canonC.c.fl0, canonC.c.fl1], [canonC.c.fl1, canonC.c.fl0]], 3, [-8, 74, 168, 108]);

function violinC(r: Raster, f: Frame, x: number, y: number, on: boolean) {
  const { c } = canonC;
  const sway = f.still ? 0 : wave(f, 1.1, x) * 0.04;
  r.fill(place(ellipse(0, -3, 4.5, 4, 0, Math.PI * 2, 14), x, y, sway), c.vio, c.vioL, on ? 8 : 3);
  r.fill(place(ellipse(0, 4, 5.5, 5, 0, Math.PI * 2, 14), x, y, sway), c.vio, c.vioL, on ? 8 : 3);
  r.fill(place(rect(-1, -18, 2, 14), x, y, sway), c.ebony);
  r.fill(place(ellipse(0, -19, 1.8, 1.8, 0, Math.PI * 2, 8), x, y, sway), c.vioD);
  r.line(x, y - 14, x, y + 8, c.string);
  r.fill(place(rect(-2, 6, 4, 1), x, y, sway), c.ebony);
}

function renderCanonC(r: Raster, f: Frame) {
  const { c } = canonC;
  paintPlanes(r, canonWallC, f);
  paintPlanes(r, canonFloorC, f);

  // A tall arched window.
  r.fill([[8, 74], [8, 30], [14, 20], [24, 16], [34, 20], [40, 30], [40, 74]], c.frame);
  r.fill([[11, 72], [11, 31], [16, 23], [24, 19], [32, 23], [37, 31], [37, 72]], c.glass, c.w2, 3);
  r.fill(rect(23, 19, 2, 53), c.frame);

  // The sheet pinned up: one short bass line, over and over.
  r.fill(rect(124, 18, 26, 22), c.paper, c.paperS, 2);
  for (let k = 0; k < 3; k++) r.line(127, 24 + k * 5, 147, 24 + k * 5, c.paperS);
  for (let n = 0; n < 8; n++) r.dot(129 + n * 2.5, 33 - (n * 3) % 8 * 0.9, c.ink);

  // Three violins, each lit as its turn comes round, two measures after the last.
  const turn = f.still ? 0 : Math.floor(f.t * 0.8) % 3;
  violinC(r, f, 60, 52, turn === 0);
  violinC(r, f, 80, 58, turn === 1);
  violinC(r, f, 100, 64, turn === 2);

  // The cello that plays the bass.
  r.fill(ellipse(26, 82, 11, 9, 0, Math.PI * 2, 20), c.cello, c.celloL, 3);
  r.fill(ellipse(26, 68, 8, 7, 0, Math.PI * 2, 18), c.cello, c.celloL, 3);
  r.fill(rect(25, 40, 2, 28), c.ebony);
  r.line(26, 42, 26, 86, c.string);
  r.fill(rect(25, 91, 2, 6), c.ebony);

  // A wedding ring on a cushion.
  r.fill(ellipse(132, 80, 11, 5, 0, Math.PI * 2, 16), c.cush, c.cushL, 3);
  r.fill(ellipse(132, 77, 4, 3.5, 0, Math.PI * 2, 14), c.gold);
  r.fill(ellipse(132, 77, 2.3, 2, 0, Math.PI * 2, 10), c.cush);
  if (f.still || wave(f, 1.7) > 0) r.dot(135, 74, c.cushL);
}

// ---------------------------------------------------------------------------
// 79. Hallelujah: the chorus in rising ranks, the trumpets above, an empty royal seat
// ---------------------------------------------------------------------------

const hallelujahC = palette({
  s0: "#1c1424",
  s1: "#34223a",
  s2: "#5a3448",
  robe: "#241a2c",
  robeL: "#4a3a5a",
  skin: "#d6ae88",
  gold: "#e8c050",
  goldL: "#fbe49a",
  goldD: "#8a6424",
  red: "#8a1e2c",
  redL: "#b8344a",
  wood: "#4e3020",
  paper: "#efe6cc",
  ink: "#2a1e16",
  quill: "#e8e0d0",
  ray: "#f4d878",
});
const hallelujahBackC = fracture(830, [[hallelujahC.c.s0, hallelujahC.c.s1], [hallelujahC.c.s1, hallelujahC.c.s0], [hallelujahC.c.s1, hallelujahC.c.s2]], 4);

function renderHallelujahC(r: Raster, f: Frame) {
  const { c } = hallelujahC;
  paintPlanes(r, hallelujahBackC, f);

  // Light spilling down from the trumpets.
  const ray = 3 + Math.round(wave(f, 0.4) * 2);
  r.fill([[70, 22], [90, 22], [118, 96], [42, 96]], c.s2, c.ray, ray);

  // Trumpets raised high, a pair of them, with a flag of gold.
  for (const side of [-1, 1]) {
    const x = 80 + side * 15;
    r.line(x - side * 12, 24, x + side * 6, 16, c.gold);
    r.line(x - side * 12, 25, x + side * 6, 17, c.goldL);
    r.fill([[x + side * 6, 12], [x + side * 14, 9], [x + side * 14, 23], [x + side * 6, 20]], c.gold, c.goldL, 5);
    r.fill(rect(x - side * 8 - 1, 22, 3, 3), c.goldD);
  }

  // The chorus: four ranks rising, mouths open on the one word, gold edges to their music.
  for (let row = 0; row < 4; row++) {
    const y = 50 + row * 11;
    const n = 9 + row;
    for (let i = 0; i < n; i++) {
      const x = 80 + (i - (n - 1) / 2) * 7;
      const lift = f.still ? 0 : Math.max(0, wave(f, 2.2, i * 0.9 + row)) * 1.2;
      r.fill([[x - 3, y + 11], [x + 3, y + 11], [x + 2, y + 3], [x - 2, y + 3]], c.robe, c.robeL, 2);
      r.fill(ellipse(x, y + 1 - lift, 2.2, 2.4, 0, Math.PI * 2, 8), c.skin);
      r.dot(x, y + 2 - lift, c.ink);
    }
  }

  // An empty royal seat in a box at the side: the king who may, or may not, have stood.
  r.fill(rect(6, 40, 30, 38), c.wood);
  r.fill(rect(9, 43, 24, 32), c.red, c.redL, 3);
  r.fill(rect(15, 54, 12, 14), c.gold, c.goldD, 3);
  r.fill(rect(15, 48, 12, 7), c.red);
  r.fill([[15, 48], [18, 43], [21, 47], [24, 43], [27, 48]], c.gold);
  r.dot(18, 43, c.goldL);
  r.dot(24, 43, c.goldL);

  // The score and a quill.
  r.fill(rect(126, 70, 26, 20), c.paper);
  for (let k = 0; k < 4; k++) r.line(129, 75 + k * 4, 149, 75 + k * 4, c.s2);
  r.line(150, 68, 136, 88, c.quill);
  r.dot(136, 89, c.ink);
}

// ---------------------------------------------------------------------------
// 80. Water Music: two barges on the Thames at dusk, the king's under its canopy, the players behind
// ---------------------------------------------------------------------------

const waterMusicC = palette({
  sk0: "#2e3a5a",
  sk1: "#5a5a82",
  sk2: "#d89a6a",
  wat0: "#1c2c48",
  wat1: "#3a5478",
  wat2: "#6a8aa8",
  hull: "#3a2418",
  hullL: "#6a4228",
  canopy: "#8a1e2c",
  canopyL: "#c04a50",
  gold: "#e8c050",
  goldL: "#fbe49a",
  oar: "#a88a5a",
  robe: "#2a2036",
  skin: "#d6ae88",
  horn: "#d8a838",
  lamp: "#fbe49a",
  bank: "#161c2c",
});
const waterSkyC = fracture(840, [[waterMusicC.c.sk0, waterMusicC.c.sk1], [waterMusicC.c.sk1, waterMusicC.c.sk2], [waterMusicC.c.sk1, waterMusicC.c.sk0]], 3, [-8, -8, 168, 58]);

function renderWaterMusicC(r: Raster, f: Frame) {
  const { c } = waterMusicC;
  paintPlanes(r, waterSkyC, f);
  r.fill([[-8, 46], [30, 40], [60, 44], [100, 38], [168, 44], [168, 58], [-8, 58]], c.bank);
  for (const lx of [22, 70, 118]) r.dot(lx, 44, c.lamp);

  // The river, ruffled by the barges' wake.
  r.fill(rect(-8, 56, 176, 52), c.wat0, c.wat1, 4);
  for (let k = 0; k < 14; k++) {
    const y = 60 + k * 3;
    const x0 = (k * 37) % 150;
    const sway = wave(f, 0.9, k) * 3;
    r.line(x0 + sway, y, x0 + 14 + sway, y, c.wat2);
  }

  // The king's barge, left: gilded prow, red canopy and its crown.
  r.fill([[10, 70], [76, 70], [70, 80], [16, 80]], c.hull, c.hullL, 3);
  r.line(10, 70, 76, 70, c.gold);
  r.fill([[6, 70], [10, 70], [10, 62], [6, 60]], c.gold);
  r.fill(rect(24, 52, 40, 18), c.canopyL, c.canopy, 3);
  r.fill([[22, 52], [66, 52], [60, 46], [28, 46]], c.canopy, c.canopyL, 4);
  r.fill([[40, 46], [44, 38], [48, 44], [52, 38], [56, 46]], c.gold);
  r.dot(44, 38, c.goldL);
  r.dot(52, 38, c.goldL);
  for (let k = 0; k < 5; k++) r.line(18 + k * 14, 80, 12 + k * 14 + wave(f, 1, k) * 2, 92, c.oar);

  // The players' barge, right: a row of musicians and a golden horn.
  r.fill([[84, 72], [150, 72], [144, 82], [90, 82]], c.hull, c.hullL, 3);
  for (let i = 0; i < 7; i++) {
    const x = 90 + i * 8;
    const bob = f.still ? 0 : wave(f, 2, i) * 0.7;
    r.fill([[x - 2, 72], [x + 3, 72], [x + 2, 62 + bob], [x - 1, 62 + bob]], c.robe);
    r.fill(ellipse(x + 0.5, 60 + bob, 2, 2.2, 0, Math.PI * 2, 8), c.skin);
  }
  r.fill(ellipse(124, 56, 6, 6, 0, Math.PI * 2, 16), c.horn, c.goldL, 3);
  r.fill(ellipse(124, 56, 3.5, 3.5, 0, Math.PI * 2, 12), c.sk0);
  r.line(130, 56, 138, 60, c.horn);
  r.line(131, 57, 139, 61, c.horn);
  for (let k = 0; k < 4; k++) r.line(94 + k * 16, 82, 90 + k * 16 + wave(f, 1, k) * 2, 92, c.oar);
}

// ---------------------------------------------------------------------------
// 81. Ode to Joy: Beethoven with his back to the hall, the chorus above, the circle of stars
// ---------------------------------------------------------------------------

const odeC = palette({
  w0: "#2a2438",
  w1: "#463a54",
  w2: "#6a5468",
  gold: "#e8c050",
  goldL: "#fbe49a",
  blue: "#1e3a8a",
  blueL: "#3a5cb4",
  coat: "#16121c",
  coatL: "#34304a",
  skin: "#d6ae88",
  hair: "#8a8a98",
  robe: "#3a2a4a",
  robeL: "#6a5280",
  hand: "#e8c8a0",
  paper: "#efe6cc",
  ink: "#2a1e16",
  pit: "#0e0a14",
  wood: "#5a3420",
});
const odeBackC = fracture(850, [[odeC.c.w0, odeC.c.w1], [odeC.c.w1, odeC.c.w0], [odeC.c.w1, odeC.c.w2]], 4, [-8, -8, 168, 56]);

function renderOdeC(r: Raster, f: Frame) {
  const { c } = odeC;
  paintPlanes(r, odeBackC, f);

  // The chorus on a gallery at the back: two ranks of faces over a gold rail.
  r.fill(rect(40, 12, 80, 22), c.robe, c.robeL, 2);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 12; i++) {
      const x = 46 + i * 6.2 + row * 3;
      const open = f.still ? 0 : Math.max(0, wave(f, 2, i + row * 2)) * 0.8;
      r.fill(ellipse(x, 18 + row * 8, 2, 2.3 + open * 0.3, 0, Math.PI * 2, 8), c.skin);
    }
  }
  r.fill(rect(38, 33, 84, 2), c.gold);

  // A blue banner with a ring of twelve gold stars.
  r.fill(rect(124, 8, 32, 44), c.blue, c.blueL, 2);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const x = 140 + Math.cos(a) * 9;
    const y = 30 + Math.sin(a) * 9;
    r.dot(x, y, c.gold);
    r.dot(x, y - 1, c.goldL);
    r.dot(x - 1, y, c.gold);
    r.dot(x + 1, y, c.gold);
  }

  // The orchestra pit and the hall: rows of heads, hands coming together.
  r.fill(rect(-8, 56, 176, 52), c.pit, c.w0, 2);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 20; i++) {
      const x = 4 + i * 8 + (row % 2) * 4;
      r.fill(ellipse(x, 84 + row * 6, 2.8, 3, 0, Math.PI * 2, 8), c.coat);
      const clap = f.still ? 0 : Math.max(0, wave(f, 5, i * 1.3 + row)) * 2;
      r.dot(x - 1 - clap * 0.3, 80 + row * 6, c.hand);
      r.dot(x + 1 + clap * 0.3, 80 + row * 6, c.hand);
    }
  }

  // Beethoven from behind on his podium, arms up, a score open before him.
  r.fill(rect(64, 74, 32, 8), c.wood);
  r.fill([[70, 72], [90, 72], [87, 46], [73, 46]], c.coat, c.coatL, 2);
  r.fill(ellipse(80, 40, 6, 7, 0, Math.PI * 2, 14), c.hair);
  r.dot(73, 41, c.skin);
  r.dot(87, 41, c.skin);
  r.fill([[73, 38], [75, 31], [80, 29], [85, 31], [87, 38], [84, 34], [80, 33], [76, 34]], c.hair);
  const beat = f.still ? 0 : wave(f, 3.2) * 3;
  r.line(74, 50, 66, 40 + beat, c.coat);
  r.line(75, 50, 67, 40 + beat, c.coat);
  r.line(86, 50, 94, 40 - beat, c.coat);
  r.line(85, 50, 93, 40 - beat, c.coat);
  r.dot(66, 39 + beat, c.hand);
  r.dot(94, 39 - beat, c.hand);
  r.fill(rect(96, 62, 14, 10), c.paper);
  r.line(103, 62, 103, 71, c.ink);
  for (let k = 0; k < 3; k++) r.line(98, 65 + k * 2, 108, 65 + k * 2, c.ink);
}

// ---------------------------------------------------------------------------
// 82. Sugar Plum Fairy: a celesta, fountains of drops and a fairy on pointe in the Land of Sweets
// ---------------------------------------------------------------------------

const sugarPlumC = palette({
  n0: "#2a1a44",
  n1: "#3e2860",
  n2: "#5a3a7c",
  star: "#f6e8f8",
  pink: "#f0a0c4",
  pinkL: "#f8cce0",
  mint: "#9ad8c0",
  mintL: "#c8f0e0",
  plum: "#7a2a62",
  plumL: "#a8468a",
  sugar: "#f8f0f4",
  wood: "#6a3a2a",
  woodL: "#8e5a3e",
  ivory: "#f0e8d4",
  brass: "#d8a840",
  drop: "#b8e8f8",
  dropL: "#eefaff",
  skin: "#f0c8b0",
  tutu: "#fbd8ea",
});
const sugarPlumSkyC = fracture(810, [[sugarPlumC.c.n0, sugarPlumC.c.n1], [sugarPlumC.c.n1, sugarPlumC.c.n2], [sugarPlumC.c.n1, sugarPlumC.c.n0]], 4, [-8, -8, 168, 76]);
const sugarPlumFloorC = fracture(811, [[sugarPlumC.c.pink, sugarPlumC.c.pinkL], [sugarPlumC.c.mint, sugarPlumC.c.mintL], [sugarPlumC.c.pinkL, sugarPlumC.c.sugar]], 3, [-8, 76, 168, 108]);

function renderSugarPlumC(r: Raster, f: Frame) {
  const { c } = sugarPlumC;
  paintPlanes(r, sugarPlumSkyC, f);
  paintPlanes(r, sugarPlumFloorC, f);
  for (let k = 0; k < 14; k++) {
    const sx = 6 + ((k * 37) % 150);
    const sy = 4 + ((k * 23) % 40);
    if (f.still || wave(f, 1.1, k) > -0.4) r.dot(sx, sy, c.star);
  }

  // Candy towers on the horizon: a gumdrop dome and a striped stick.
  r.fill(ellipse(120, 70, 14, 16, Math.PI, Math.PI * 2, 14), c.plum, c.plumL, 3);
  r.fill(rect(106, 70, 28, 6), c.plum);
  r.fill(rect(148, 52, 5, 24), c.sugar);
  for (let y = 54; y < 76; y += 4) r.fill(rect(148, y, 5, 2), c.pink);

  // Fountains: drops thrown up and falling back, one arc after another.
  for (const [fx, ph] of [[96, 0], [112, 1.6]] as [number, number][]) {
    r.fill(ellipse(fx, 76, 6, 2, 0, Math.PI * 2, 10), c.mint);
    for (let k = 0; k < 7; k++) {
      const u = f.still ? k / 7 : ((f.t * 0.5 + k / 7 + ph) % 1);
      const dx = (k % 2 ? 1 : -1) * u * (5 + k);
      r.dot(fx + dx, 76 - Math.sin(u * Math.PI) * (18 + k), k % 3 ? c.drop : c.dropL);
    }
  }

  // The celesta: a small upright, its keys lit, a brass hammer rail.
  r.fill(rect(6, 54, 38, 26), c.wood, c.woodL, 3);
  r.fill(rect(8, 56, 34, 8), c.woodL);
  for (let x = 10; x < 40; x += 3) r.fill(rect(x, 58, 2, 4), c.brass);
  r.fill(rect(8, 66, 34, 6), c.ivory);
  for (let x = 10; x < 40; x += 4) r.fill(rect(x, 66, 1, 3), c.n0);
  r.fill([[10, 80], [14, 80], [13, 92], [11, 92]], c.wood);
  r.fill([[36, 80], [40, 80], [39, 92], [37, 92]], c.wood);
  const ring = f.still ? 0 : Math.floor(f.t * 3) % 6;
  r.dot(12 + ring * 5, 57, c.dropL);

  // The Sugar Plum Fairy on pointe, arms up, her tutu a plate of pink petals.
  const bob = wave(f, 2.2);
  const fy = 40 + bob;
  r.fill(ellipse(70, fy + 4, 13, 5, 0, Math.PI * 2, 18), c.tutu, c.pinkL, 3);
  r.fill([[66, fy + 3], [74, fy + 3], [73, fy - 12], [67, fy - 12]], c.pink, c.tutu, 2);
  r.fill(ellipse(70, fy - 17, 3.2, 3.6, 0, Math.PI * 2, 10), c.skin);
  r.fill(ellipse(70, fy - 21, 3.6, 2, Math.PI, Math.PI * 2, 8), c.plum);
  r.line(67, fy - 10, 61, fy - 22, c.skin);
  r.line(73, fy - 10, 79, fy - 22, c.skin);
  r.line(69, fy + 8, 69, 64, c.skin);
  r.line(71, fy + 8, 72, 62, c.skin);
  r.dot(70, fy - 25, c.brass);
  r.line(70, 64, 70, 66, c.sugar);
}

// ---------------------------------------------------------------------------
// 83. Swan Lake, Scene: a swan on a moonlit lake before a ruined chapel
// ---------------------------------------------------------------------------

const swanLakeC = palette({
  n0: "#0e1830",
  n1: "#18284c",
  n2: "#26406a",
  lake0: "#142a48",
  lake1: "#22446a",
  moon: "#f2eed8",
  moonL: "#fffcec",
  moonS: "#c8c4a8",
  swan: "#f4f2ec",
  swanS: "#b6c0d0",
  beak: "#e08a3a",
  stone: "#46506a",
  stoneL: "#66728e",
  pine: "#0a1a24",
  gleam: "#9cc4e0",
  crown: "#e8c85a",
});
const swanLakeSkyC = fracture(820, [[swanLakeC.c.n0, swanLakeC.c.n1], [swanLakeC.c.n1, swanLakeC.c.n2], [swanLakeC.c.n1, swanLakeC.c.n0]], 4, [-8, -8, 168, 58]);
const swanLakeWaterC = fracture(821, [[swanLakeC.c.lake0, swanLakeC.c.lake1], [swanLakeC.c.lake1, swanLakeC.c.lake0], [swanLakeC.c.lake0, swanLakeC.c.n1]], 3, [-8, 58, 168, 108]);

function renderSwanLakeC(r: Raster, f: Frame) {
  const { c } = swanLakeC;
  paintPlanes(r, swanLakeSkyC, f);
  paintPlanes(r, swanLakeWaterC, f);

  // The moon, with its path laid across the lake.
  r.fill(ellipse(124, 22, 11, 11, 0, Math.PI * 2, 24), c.moon, c.moonL, 3);
  r.dot(121, 19, c.moonS);
  r.dot(127, 25, c.moonS);
  r.dot(120, 24, c.moonS);
  for (let k = 0; k < 8; k++) {
    const gx = 124 + wave(f, 1.3, k) * 2 + (k % 2 ? 2 : -2);
    r.line(gx - 4 + k, 60 + k * 4, gx + 4 - k * 0.3, 60 + k * 4, c.gleam);
  }

  // A ruined chapel on the far shore, pines either side.
  r.fill(rect(14, 40, 26, 18), c.stone, c.stoneL, 2);
  r.fill([[12, 40], [27, 26], [42, 40]], c.stone);
  r.fill(ellipse(27, 50, 3, 5, Math.PI, Math.PI * 2, 8), c.n0);
  r.fill(rect(24, 50, 6, 8), c.n0);
  r.fill(rect(36, 32, 4, 8), c.stoneL);
  for (const px of [4, 46, 56]) r.fill([[px - 5, 58], [px, 36], [px + 5, 58]], c.pine);

  // The swan: a long curved neck, a crowned head, wings lifted a little.
  const sway = wave(f, 0.7) * 1.2;
  r.fill(ellipse(76, 74, 20, 8, 0, Math.PI * 2, 20), c.swan, c.swanS, 3);
  r.fill([[58, 72], [48, 56], [56, 66], [66, 70]], c.swan, c.swanS, 2);
  r.fill([[84, 72], [98, 54 + sway], [104, 68], [96, 74]], c.swan, c.swanS, 2);
  for (let k = 0; k < 60; k++) {
    const t = k / 59;
    r.fill(ellipse(60 - Math.sin(t * 2.4) * 8, 68 - t * 30, 3.2 - t * 0.6, 2.4, 0, Math.PI * 2, 8), c.swan, c.swanS, 2);
  }
  r.fill(ellipse(56 + sway, 38, 3.6, 2.8, 0, Math.PI * 2, 10), c.swan);
  r.fill([[48 + sway, 38], [52 + sway, 37], [52 + sway, 40]], c.beak);
  r.line(53 + sway, 34, 56 + sway, 33, c.crown);
  r.dot(54 + sway, 37, c.n0);
  r.line(56, 82, 96, 82, c.gleam);
  r.line(60, 85, 90, 85, c.swanS);
}

// ---------------------------------------------------------------------------
// 84. Slavonic Dance No. 2: a village green in Bohemia, a fiddler and dancing couples
// ---------------------------------------------------------------------------

const slavonicC = palette({
  sky0: "#f0d8a8",
  sky1: "#e8b080",
  sky2: "#d88a6c",
  hill0: "#6a7a3a",
  hill1: "#8a9a4a",
  grass0: "#4a6a30",
  grass1: "#6e8a3c",
  church: "#f0e6d0",
  roof: "#9c3a2a",
  roofD: "#6a2418",
  linden: "#365a28",
  lindenL: "#58803a",
  trunk: "#4a3020",
  skin: "#e8b890",
  red: "#c83a3a",
  blue: "#2a4a8a",
  white: "#f6f0e4",
  black: "#1a1410",
  gold: "#e0b040",
  fiddle: "#8a4a22",
});
const slavonicSkyC = fracture(830, [[slavonicC.c.sky0, slavonicC.c.sky1], [slavonicC.c.sky1, slavonicC.c.sky2], [slavonicC.c.sky0, slavonicC.c.sky2]], 4, [-8, -8, 168, 52]);
const slavonicGroundC = fracture(831, [[slavonicC.c.hill0, slavonicC.c.hill1], [slavonicC.c.grass0, slavonicC.c.grass1], [slavonicC.c.grass1, slavonicC.c.hill1]], 4, [-8, 52, 168, 108]);

function dancerS(r: Raster, f: Frame, x: number, y: number, skirt: number, bodice: number, phase: number) {
  const { c } = slavonicC;
  const turn = wave(f, 2.4, phase) * 3;
  r.fill([[x - 2, y], [x + 2, y], [x + 7 + turn, y + 12], [x - 7 + turn, y + 12]], skirt, c.white, 2);
  r.fill(rect(x - 2, y - 8, 4, 8), bodice);
  r.fill(ellipse(x, y - 11, 2.4, 2.6, 0, Math.PI * 2, 8), c.skin);
  r.line(x - 2, y - 7, x - 6, y - 12, c.skin);
  r.line(x + 2, y - 7, x + 6, y - 12, c.skin);
  r.line(x - 2 + turn * 0.4, y + 12, x - 2, y + 17, c.black);
  r.line(x + 2 + turn * 0.4, y + 12, x + 3, y + 17, c.black);
}

function renderSlavonicC(r: Raster, f: Frame) {
  const { c } = slavonicC;
  paintPlanes(r, slavonicSkyC, f);
  paintPlanes(r, slavonicGroundC, f);
  r.fill(ellipse(60, 30, 9, 9, 0, Math.PI * 2, 18), c.gold);

  // The village: a white church with a red roof and a spire, and small houses.
  r.fill(rect(112, 38, 22, 20), c.church);
  r.fill([[110, 38], [123, 28], [136, 38]], c.roof, c.roofD, 2);
  r.fill(rect(120, 20, 6, 14), c.church);
  r.fill([[119, 20], [123, 8], [127, 20]], c.roofD);
  r.dot(123, 7, c.gold);
  r.fill(ellipse(123, 52, 2.4, 4, Math.PI, Math.PI * 2, 8), c.black);
  r.fill(rect(140, 44, 16, 14), c.church);
  r.fill([[138, 44], [148, 36], [158, 44]], c.roof, c.roofD, 2);
  r.fill(rect(96, 46, 12, 12), c.church);
  r.fill([[94, 46], [102, 40], [110, 46]], c.roof);

  // A linden tree on the green, a swing of leaves in the breeze.
  r.fill(rect(16, 40, 4, 22), c.trunk);
  for (const [lx, ly, lr] of [[12, 34, 9], [24, 33, 9], [18, 25, 9]] as [number, number, number][])
    r.fill(ellipse(lx + wave(f, 0.6, lx) * 0.8, ly, lr, lr * 0.8, 0, Math.PI * 2, 14), c.linden, c.lindenL, 3);

  // A fiddler on a barrel, bow sawing back and forth.
  r.fill(rect(30, 66, 10, 12), c.trunk);
  r.fill(rect(32, 54, 6, 12), c.blue);
  r.fill(ellipse(35, 51, 2.6, 2.8, 0, Math.PI * 2, 8), c.skin);
  r.fill(rect(32, 46, 6, 3), c.black);
  r.fill(ellipse(40, 58, 3, 2.2, 0, Math.PI * 2, 8), c.fiddle);
  r.line(37, 56, 43, 55, c.fiddle);
  const bow = wave(f, 5) * 3;
  r.line(38 + bow, 52, 48 + bow, 63, c.white);
  r.line(33, 58, 40, 58, c.skin);

  // Two couples whirling on the green, red and blue skirts spinning.
  dancerS(r, f, 64, 70, c.red, c.white, 0);
  dancerS(r, f, 76, 69, c.blue, c.red, 0.8);
  dancerS(r, f, 90, 76, c.red, c.blue, 1.7);
  dancerS(r, f, 102, 75, c.gold, c.white, 2.5);
}

// ---------------------------------------------------------------------------
// 85. Nimrod: a hunter on the Malvern ridge at dawn, a score on a desk, a wreath of poppies
// ---------------------------------------------------------------------------

const nimrodC = palette({
  sky0: "#e8c8a0",
  sky1: "#d8a088",
  sky2: "#a88aa0",
  hill0: "#4a5a58",
  hill1: "#627268",
  hill2: "#788a6c",
  green0: "#3a5a34",
  green1: "#547448",
  sun: "#f8e098",
  hunter: "#161820",
  bow: "#5a3a22",
  paper: "#efe6cc",
  paperS: "#b8a684",
  ink: "#2a1e16",
  wood: "#5a3420",
  woodL: "#7e4c2c",
  quill: "#e8e0d0",
  poppy: "#c82a22",
  poppyD: "#8a1814",
  leaf: "#2e5a2e",
  flame: "#f8d070",
  wax: "#f0e8d8",
});
const nimrodSkyC = fracture(840, [[nimrodC.c.sky0, nimrodC.c.sky1], [nimrodC.c.sky1, nimrodC.c.sky2], [nimrodC.c.sky0, nimrodC.c.sky2]], 4, [-8, -8, 168, 50]);
const nimrodHillsC = fracture(841, [[nimrodC.c.hill0, nimrodC.c.hill1], [nimrodC.c.hill1, nimrodC.c.hill2], [nimrodC.c.green0, nimrodC.c.green1]], 4, [-8, 40, 168, 108]);

function renderNimrodC(r: Raster, f: Frame) {
  const { c } = nimrodC;
  paintPlanes(r, nimrodSkyC, f);
  paintPlanes(r, nimrodHillsC, f);
  r.fill(ellipse(60, 30, 8, 8, 0, Math.PI * 2, 16), c.sun, c.sky0, 2);

  // The ridge of the Malvern Hills, and a hunter against the dawn: a bow, a quiver, a hound.
  r.fill([[40, 56], [70, 36], [96, 34], [120, 40], [150, 50], [160, 56]], c.hill0, c.hill1, 3);
  const hx = 104;
  const hy = 34;
  r.fill([[hx - 2, hy], [hx + 2, hy], [hx + 3, hy - 10], [hx - 3, hy - 10]], c.hunter);
  r.fill(ellipse(hx, hy - 13, 2.4, 2.6, 0, Math.PI * 2, 8), c.hunter);
  r.line(hx - 2, hy, hx - 3, hy + 6, c.hunter);
  r.line(hx + 2, hy, hx + 3, hy + 6, c.hunter);
  r.line(hx + 3, hy - 9, hx + 9, hy - 14, c.bow);
  r.line(hx + 9, hy - 18, hx + 9, hy - 6, c.bow);
  r.line(hx + 8, hy - 17, hx + 8, hy - 7, c.paperS);
  r.line(hx - 3, hy - 9, hx - 5, hy - 15, c.bow);
  r.fill(ellipse(hx - 12 + wave(f, 0.5), hy + 3, 4, 2, 0, Math.PI * 2, 8), c.hunter);
  r.fill(rect(hx - 15, hy + 3, 2, 4), c.hunter);

  // A desk with the score open, a quill, a candle.
  r.fill(rect(4, 66, 66, 8), c.wood, c.woodL, 2);
  r.fill(rect(8, 74, 4, 20), c.wood);
  r.fill(rect(62, 74, 4, 20), c.wood);
  r.fill([[12, 66], [58, 66], [54, 50], [16, 50]], c.paper, c.paperS, 2);
  for (let k = 0; k < 4; k++) r.line(18, 55 + k * 3, 52, 55 + k * 3, c.paperS);
  // The slow, rising opening, a note on each stave line in turn.
  for (let n = 0; n < 8; n++) r.dot(20 + n * 4, 64 - n - (f.still ? 0 : Math.floor(f.t * 2) % 2) * (n % 3 === 0 ? 1 : 0), c.ink);
  r.line(58, 66, 70, 48, c.quill);
  r.line(70, 48, 72, 45, c.ink);
  r.fill(rect(2, 58, 3, 8), c.wax);
  const flick = wave(f, 3.1) * 0.6;
  r.fill([[2 + flick, 57], [3.5, 52 + flick], [5 - flick, 57]], c.flame);

  // A wreath of poppies for the Cenotaph.
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    const px = 128 + Math.cos(a) * 14;
    const py = 78 + Math.sin(a) * 12;
    r.fill(ellipse(px, py, 3, 2.6, 0, Math.PI * 2, 8), k % 2 ? c.poppy : c.poppyD);
    r.dot(Math.round(px), Math.round(py), c.ink);
    if (k % 3 === 0) r.fill(ellipse(px + Math.cos(a + 0.4) * 4, py + Math.sin(a + 0.4) * 4, 2, 1.2, 0, Math.PI * 2, 6), c.leaf);
  }
  r.line(128, 90, 128, 96, c.leaf);
  r.fill([[124, 96], [132, 96], [131, 91], [125, 91]], c.poppyD);
}

// ---------------------------------------------------------------------------
// 86. Scheherazade: a palace balcony at night, a young prince and princess, the Sultan, a violin
// ---------------------------------------------------------------------------

const scheherazadeC = palette({
  n0: "#14123a",
  n1: "#241e58",
  n2: "#3a3078",
  star: "#fff0c0",
  moon: "#f2e4a8",
  wall0: "#8a5a3a",
  wall1: "#aa7a4a",
  tile: "#2a6a8a",
  tileL: "#58a8c0",
  gold: "#e8b840",
  goldD: "#a87820",
  prince: "#2a3a8a",
  princess: "#c0346a",
  veil: "#f0c8dc",
  skin: "#d8a078",
  sultan: "#6a1818",
  turban: "#f0e8d0",
  black: "#18100c",
  violin: "#a8541e",
  violinL: "#d88a3a",
  rug: "#8a1a2a",
  rugL: "#c8584a",
  lamp: "#f8d870",
});
const scheherazadeSkyC = fracture(850, [[scheherazadeC.c.n0, scheherazadeC.c.n1], [scheherazadeC.c.n1, scheherazadeC.c.n2], [scheherazadeC.c.n1, scheherazadeC.c.n0]], 4, [-8, -8, 168, 70]);
const scheherazadeFloorC = fracture(851, [[scheherazadeC.c.rug, scheherazadeC.c.rugL], [scheherazadeC.c.wall0, scheherazadeC.c.wall1], [scheherazadeC.c.rugL, scheherazadeC.c.rug]], 3, [-8, 70, 168, 108]);

function renderScheherazadeC(r: Raster, f: Frame) {
  const { c } = scheherazadeC;
  paintPlanes(r, scheherazadeSkyC, f);
  paintPlanes(r, scheherazadeFloorC, f);
  for (let k = 0; k < 16; k++) if (f.still || wave(f, 1.2, k) > -0.5) r.dot(4 + ((k * 41) % 152), 3 + ((k * 17) % 34), c.star);
  r.fill(ellipse(18, 18, 8, 8, 0, Math.PI * 2, 18), c.moon);
  r.fill(ellipse(22, 16, 7, 7, 0, Math.PI * 2, 18), c.n1);

  // Domes and minarets of the palace against the night.
  r.fill(ellipse(96, 50, 22, 24, Math.PI, Math.PI * 2, 20), c.tile, c.tileL, 3);
  r.line(96, 26, 96, 18, c.gold);
  r.dot(96, 17, c.gold);
  r.fill(rect(74, 50, 44, 20), c.wall1, c.wall0, 2);
  for (const ax of [82, 96, 110]) r.fill(ellipse(ax, 62, 4, 7, Math.PI, Math.PI * 2, 8), c.n0);
  for (const mx of [64, 128]) {
    r.fill(rect(mx - 2, 30, 4, 40), c.wall1);
    r.fill([[mx - 3, 30], [mx, 20], [mx + 3, 30]], c.tile);
    r.dot(mx, 19, c.gold);
  }

  // The young prince and young princess on the balcony, side by side.
  const sway = wave(f, 0.9) * 1.2;
  r.fill([[26, 86], [44, 86], [42, 58], [28, 58]], c.prince, c.tile, 2);
  r.fill(ellipse(35, 52, 4.2, 4.6, 0, Math.PI * 2, 10), c.skin);
  r.fill(ellipse(35, 48, 5, 3, Math.PI, Math.PI * 2, 10), c.turban);
  r.dot(35, 45, c.gold);
  r.fill([[46, 86], [62, 86], [60, 60], [48, 60]], c.princess, c.veil, 2);
  r.fill(ellipse(54 + sway * 0.3, 54, 4, 4.4, 0, Math.PI * 2, 10), c.skin);
  r.fill([[48, 52], [54, 46], [60, 52], [61, 66 + sway], [47, 66]], c.veil, c.princess, 2);
  r.line(44, 70, 47, 70, c.skin);

  // The Sultan, watching from the shadows with a lamp at his side.
  r.fill([[132, 86], [152, 86], [148, 56], [136, 56]], c.sultan, c.goldD, 2);
  r.fill(ellipse(142, 50, 4.4, 4.6, 0, Math.PI * 2, 10), c.skin);
  r.fill(ellipse(142, 45, 6, 4, Math.PI, Math.PI * 2, 10), c.turban);
  r.line(139, 52, 145, 52, c.black);
  r.fill(ellipse(124, 80, 3, 2, 0, Math.PI * 2, 8), c.lamp);
  r.dot(124 + wave(f, 3) * 0.6, 77, c.lamp);

  // A violin lying on a cushion between them, the voice of Scheherazade.
  r.fill(ellipse(88, 82, 8, 5, 0, Math.PI * 2, 14), c.violin, c.violinL, 2);
  r.fill(ellipse(97, 82, 6, 4, 0, Math.PI * 2, 12), c.violin, c.violinL, 2);
  r.line(102, 82, 112, 82, c.black);
  r.line(84, 80, 100, 84, c.turban);
  r.fill(rect(78, 88, 40, 3), c.goldD);
}

// ---------------------------------------------------------------------------
// 92. Ave Maria: Ellen's prayer in the Goblin's cave, a lit castle across the loch
// ---------------------------------------------------------------------------

const aveC = palette({
  s0: "#1a2640",
  s1: "#344668",
  s2: "#7a7098",
  moon: "#f0e8c8",
  moonG: "#b8b4b8",
  hill: "#141c2c",
  hillL: "#24304a",
  rock: "#2c2830",
  rockL: "#4a4048",
  cave: "#0c0a10",
  w0: "#1c2e50",
  w1: "#32507a",
  wL: "#6a88b0",
  glow: "#f6c860",
  glowD: "#c88c34",
  robe: "#c4d0e6",
  robeS: "#8c9cc0",
  skin: "#e4c8a8",
  hair: "#48301e",
  stone: "#2a2432",
  stoneL: "#443c50",
  win: "#f8d070",
});
const aveSkyC = fracture(810, [[aveC.c.s0, aveC.c.s1], [aveC.c.s1, aveC.c.s2], [aveC.c.s0, aveC.c.s0]], 4, [-8, -8, 168, 52]);
const aveWaterC = fracture(811, [[aveC.c.w0, aveC.c.w1], [aveC.c.w1, aveC.c.wL], [aveC.c.w0, aveC.c.w0]], 3, [-8, 52, 168, 108]);

function renderAveC(r: Raster, f: Frame) {
  const { c } = aveC;
  paintPlanes(r, aveSkyC, f);
  paintPlanes(r, aveWaterC, f);

  // A moon over the far hills, its path laid across the loch.
  r.fill(ellipse(104, 16, 11, 11, 0, Math.PI * 2, 20), c.s2, c.s1, 6);
  r.fill(ellipse(104, 16, 6, 6, 0, Math.PI * 2, 16), c.moon, c.moonG, 3);
  r.fill([[-8, 52], [10, 40], [30, 46], [60, 34], [90, 44], [120, 36], [150, 44], [168, 40], [168, 54], [-8, 54]], c.hill, c.hillL, 4);
  for (let k = 0; k < 5; k++) r.line(98 + k * 2, 54 + k * 8, 110 - k * 2, 54 + k * 8, f.still || wave(f, 0.9, k) > -0.2 ? c.wL : c.w1);

  // The castle on the far shore, its windows lit.
  r.fill(rect(122, 34, 30, 20), c.stone, c.stoneL, 3);
  r.fill(rect(120, 28, 8, 26), c.stone, c.stoneL, 3);
  r.fill(rect(146, 30, 8, 24), c.stone, c.stoneL, 3);
  r.fill([[119, 28], [124, 22], [129, 28]], c.stone);
  r.fill([[145, 30], [150, 24], [155, 30]], c.stone);
  for (const [wx, wy] of [[123, 36], [133, 40], [141, 40], [149, 38], [123, 44], [137, 46]]) r.fill(rect(wx, wy, 2, 3), c.win);
  r.fill(rect(112, 54, 56, 2), c.stone);

  // The Goblin's cave: a rock mouth on the left shore, a hollow of dark inside.
  r.fill([[-8, 24], [30, 20], [52, 36], [58, 56], [52, 76], [-8, 76]], c.rock, c.rockL, 4);
  r.fill([[6, 76], [8, 44], [20, 34], [38, 38], [46, 52], [48, 76]], c.cave);
  r.fill(ellipse(28, 62, 15, 12, 0, Math.PI * 2, 20), c.glowD, c.cave, 10);

  // Ellen kneels with her hands raised, a small light before her.
  const sway = f.still ? 0 : Math.sin(f.t * 0.7) * 0.4;
  r.fill([[20, 76], [36, 76], [34, 66], [30, 56], [26, 56], [22, 66]], c.robe, c.robeS, 5);
  r.fill(ellipse(28, 52 + sway, 3.2, 3.6, 0, Math.PI * 2, 12), c.skin);
  r.fill([[24, 51], [32, 51], [33, 60], [23, 60]], c.hair);
  r.fill(ellipse(28, 52 + sway, 2.4, 2.8, 0, Math.PI * 2, 10), c.skin);
  r.line(25, 60, 27, 54, c.skin);
  r.line(31, 60, 29, 54, c.skin);
  const flick = wave(f, 3.3) * 0.6;
  r.fill([[39 + flick, 74], [40.5, 68 + flick], [42 - flick, 74]], c.glow);
  r.fill(rect(39, 74, 3, 3), c.moon);
  for (let k = 0; k < 4; k++) r.dot(30 + k * 5, f.still ? 40 : 40 + ((f.t * 3 + k * 7) % 14), c.glow);
}

// ---------------------------------------------------------------------------
// 93. Hungarian Dance No. 5: a Hungarian tavern, a fiddler, a csárdás and Nikisch's reproducing piano
// ---------------------------------------------------------------------------

const hdFiveC = palette({
  w0: "#4a2a24",
  w1: "#6a3c2c",
  w2: "#8a5236",
  fl0: "#2a1a14",
  fl1: "#4a3022",
  lamp: "#f8d070",
  lampD: "#d89a34",
  coat: "#1e1a2a",
  coatL: "#3a3250",
  skin: "#dcb48c",
  violin: "#a8541c",
  bow: "#e8dcc0",
  red: "#c4282c",
  redL: "#e85a48",
  white: "#f0e8d8",
  boot: "#120c0a",
  piano: "#3a2218",
  pianoL: "#5e3a26",
  roll: "#eadfc2",
  hole: "#2a1c14",
  gold: "#c89a3a",
  vest: "#2a5a3a",
});
const hdFiveWallC = fracture(820, [[hdFiveC.c.w0, hdFiveC.c.w1], [hdFiveC.c.w1, hdFiveC.c.w2], [hdFiveC.c.w0, hdFiveC.c.w0]], 4, [-8, -8, 168, 64]);
const hdFiveFloorC = fracture(821, [[hdFiveC.c.fl0, hdFiveC.c.fl1], [hdFiveC.c.fl1, hdFiveC.c.fl0]], 3, [-8, 64, 168, 108]);

function renderHdFiveC(r: Raster, f: Frame) {
  const { c } = hdFiveC;
  paintPlanes(r, hdFiveWallC, f);
  paintPlanes(r, hdFiveFloorC, f);

  // Lanterns across the beams.
  r.line(0, 8, 160, 12, c.fl1);
  for (const lx of [24, 62, 100, 138]) {
    const sw = f.still ? 0 : Math.sin(f.t * 1.1 + lx) * 1.2;
    r.line(lx, 10, lx + sw, 15, c.fl1);
    r.fill(ellipse(lx + sw, 18, 3.4, 4, 0, Math.PI * 2, 12), c.lamp, c.lampD, 6);
  }

  // The fiddler: tilted head, the violin under his chin, the bow sawing fast.
  const sawing = f.still ? 0 : Math.sin(f.t * 7) * 4;
  r.fill([[14, 90], [38, 90], [34, 56], [28, 48], [22, 48], [18, 56]], c.coat, c.coatL, 4);
  r.fill(rect(23, 58, 6, 14), c.vest);
  r.fill(ellipse(26, 41, 4, 4.6, 0, Math.PI * 2, 12), c.skin);
  r.fill([[22, 37], [30, 37], [31, 33], [21, 33]], c.coat);
  r.fill(ellipse(33, 50, 4.5, 2.6, 0, Math.PI * 2, 12), c.violin);
  r.line(30, 49, 40, 44, c.violin);
  r.line(26 - sawing * 0.2, 60, 46 + sawing, 54 - sawing * 0.3, c.bow);
  r.line(34, 58, 28, 66, c.skin);

  // Two dancers in a csárdás: his boots stamping, her red skirt flaring as they turn.
  const turn = f.still ? 0 : f.t * 1.6;
  const flare = 11 + Math.sin(turn * 2) * 2;
  r.fill([[66, 86], [78, 86], [76, 52], [70, 52]], c.coat, c.coatL, 3);
  r.fill(ellipse(72, 46, 4, 4.6, 0, Math.PI * 2, 12), c.skin);
  r.fill([[67, 43], [77, 43], [76, 38], [68, 38]], c.coat);
  r.fill(rect(66, 86, 5, 3), c.boot);
  r.fill(rect(74 + (f.still ? 0 : Math.max(0, Math.sin(f.t * 5))), 86, 5, 3), c.boot);
  r.fill([[96, 90], [108 + flare * 0.3, 90], [104 + flare, 78], [100 - flare * 0.3, 60], [92 - flare * 0.4, 78]], c.red, c.redL, 5);
  r.fill([[97, 62], [103, 62], [102, 52], [98, 52]], c.white);
  r.fill(ellipse(100, 46, 4, 4.6, 0, Math.PI * 2, 12), c.skin);
  r.fill([[96, 44], [104, 44], [104, 38], [96, 38]], c.hole);
  r.line(78, 54, 98, 54, c.skin);

  // A reproducing piano at the right, its paper roll unwinding past the tracker bar, hole by hole.
  r.fill([[116, 90], [158, 90], [158, 40], [116, 40]], c.piano, c.pianoL, 3);
  r.fill(rect(118, 42, 38, 20), c.hole);
  r.fill(rect(122, 46, 30, 10), c.roll);
  for (let k = 0; k < 9; k++) {
    const hy = 47 + ((k * 5 + (f.still ? 0 : Math.floor(f.t * 6))) % 9);
    r.fill(rect(124 + ((k * 7) % 26), hy, 2, 1), c.hole);
  }
  r.fill(rect(118, 64, 38, 4), c.white);
  for (let x = 120; x < 156; x += 3) r.fill(rect(x, 64, 1, 3), c.hole);
}

// ---------------------------------------------------------------------------
// 94. Lullaby: a moonlit nursery, a rocking cradle, roses and the piano that played the tune
// ---------------------------------------------------------------------------

const lullC = palette({
  w0: "#2a3050",
  w1: "#3e4670",
  w2: "#566090",
  fl0: "#2e2230",
  fl1: "#4a3a48",
  sky: "#0e1430",
  skyL: "#1c2650",
  moon: "#f4ecd0",
  star: "#fff4c8",
  frame: "#c8b894",
  wood: "#6a4428",
  woodL: "#8e6238",
  quilt: "#8ab0d0",
  quiltL: "#c8dcec",
  sheet: "#f0eadc",
  baby: "#e8c8a8",
  rose: "#d03a56",
  roseL: "#f07890",
  leaf: "#3a6a40",
  vase: "#c8b8a0",
  piano: "#1e1620",
  pianoL: "#3a2c3a",
  ivory: "#ece2c8",
  ebony: "#1a1210",
  paper: "#efe6cc",
  ink: "#2a1e16",
});
const lullWallC = fracture(830, [[lullC.c.w0, lullC.c.w1], [lullC.c.w1, lullC.c.w2], [lullC.c.w0, lullC.c.w0]], 4, [-8, -8, 168, 70]);
const lullFloorC = fracture(831, [[lullC.c.fl0, lullC.c.fl1], [lullC.c.fl1, lullC.c.fl0]], 3, [-8, 70, 168, 108]);
const lullStars: Pt[] = [[22, 14], [34, 24], [44, 12], [30, 36], [48, 30], [18, 30]];

function renderLullC(r: Raster, f: Frame) {
  const { c } = lullC;
  paintPlanes(r, lullWallC, f);
  paintPlanes(r, lullFloorC, f);

  // The window: a night sky, a moon, a handful of stars winking.
  r.fill(rect(10, 4, 46, 46), c.frame);
  r.fill(rect(12, 6, 42, 42), c.sky, c.skyL, 5);
  r.fill(ellipse(42, 18, 5, 5, 0, Math.PI * 2, 16), c.moon);
  lullStars.forEach(([sx, sy], i) => {
    if (f.still || wave(f, 1.3, i * 1.7) > -0.5) r.dot(sx, sy, c.star);
  });
  r.fill(rect(32, 6, 2, 42), c.frame);
  r.fill(rect(12, 26, 42, 2), c.frame);

  // The cradle on its rockers, a sleeper under a pale quilt.
  const rock = f.still ? 0 : Math.sin(f.t * 1.4) * 2.2;
  r.fill([[28 + rock, 80], [74 + rock, 80], [70, 90], [32, 90]], c.wood, c.woodL, 3);
  r.fill([[30 + rock, 80], [72 + rock, 80], [76 + rock, 62], [26 + rock, 62]], c.wood, c.woodL, 3);
  r.fill([[33 + rock, 78], [69 + rock, 78], [72 + rock, 64], [30 + rock, 64]], c.sheet);
  r.fill(ellipse(40 + rock, 68, 4.4, 4, 0, Math.PI * 2, 12), c.baby);
  r.fill([[36 + rock, 70], [70 + rock, 70], [69 + rock, 78], [34 + rock, 78]], c.quilt, c.quiltL, 4);
  r.line(26 + rock, 62, 26 + rock, 52, c.wood);
  r.line(76 + rock, 62, 76 + rock, 52, c.wood);

  // A vase of roses on the sill, for the woman the tune is dedicated to.
  r.fill([[84, 62], [94, 62], [92, 50], [86, 50]], c.vase);
  for (const [rx, ry] of [[85, 44], [90, 40], [94, 45]] as Pt[]) {
    r.fill(ellipse(rx, ry, 3, 3, 0, Math.PI * 2, 10), c.rose);
    r.dot(rx, ry - 1, c.roseL);
  }
  r.line(87, 50, 85, 46, c.leaf);
  r.line(90, 50, 90, 43, c.leaf);
  r.line(92, 50, 94, 47, c.leaf);

  // An upright piano with the song open on its desk.
  r.fill(rect(106, 40, 50, 50), c.piano, c.pianoL, 3);
  r.fill(rect(112, 44, 38, 16), c.paper);
  for (let k = 0; k < 4; k++) r.line(114, 48 + k * 3, 148, 48 + k * 3, c.ink);
  for (let n = 0; n < 7; n++) r.dot(116 + n * 5, 47 + ((n * 2 + (f.still ? 0 : Math.floor(f.t * 1.5))) % 7), c.ink);
  r.fill(rect(108, 64, 46, 5), c.ivory);
  for (let x = 110; x < 152; x += 3) if (x % 12 !== 2) r.fill(rect(x, 64, 1, 3), c.ebony);
}

// ---------------------------------------------------------------------------
// 95. Pavane: a hall of the Spanish court, a little infanta in her hooped gown, a horn for the melody
// ---------------------------------------------------------------------------

const pavC = palette({
  w0: "#2a1c1c",
  w1: "#42282a",
  w2: "#5e3a32",
  fl0: "#d8ccb0",
  fl1: "#2a2224",
  mirror: "#7a8a94",
  mirrorL: "#c4d0d4",
  frame: "#c89a3a",
  frameD: "#8a6424",
  gown: "#b8a4c8",
  gownS: "#7a6a98",
  gownL: "#e8dcf0",
  skin: "#ecd0b4",
  hair: "#5a3a22",
  ribbon: "#c4282c",
  lace: "#f4eedc",
  horn: "#d8a838",
  hornD: "#8a6424",
  shade: "#120c0e",
  flame: "#f8d070",
  curtain: "#6a1c28",
  curtainL: "#8e2c3a",
});
const pavWallC = fracture(860, [[pavC.c.w0, pavC.c.w1], [pavC.c.w1, pavC.c.w2], [pavC.c.w0, pavC.c.w0]], 4, [-8, -8, 168, 62]);

function renderPavaneC(r: Raster, f: Frame) {
  const { c } = pavC;
  paintPlanes(r, pavWallC, f);

  // A chequered floor running back into the hall.
  r.fill(rect(-8, 62, 176, 46), c.fl1);
  for (let row = 0; row < 7; row++) {
    const y0 = 62 + row * row * 0.9 + row * 3;
    const y1 = 62 + (row + 1) * (row + 1) * 0.9 + (row + 1) * 3;
    const w = 12 + row * 5;
    for (let x = -80; x < 240; x += w) if (((x / w) | 0) + row & 1) r.fill([[x, y0], [x + w, y0], [x + w, y1], [x, y1]], c.fl0, c.fl1, 5);
  }

  // A gilt-framed mirror at the back and a velvet curtain, as in a Velázquez court.
  r.fill(rect(44, 8, 44, 40), c.frame, c.frameD, 4);
  r.fill(rect(47, 11, 38, 34), c.mirror, c.mirrorL, 4);
  r.fill(rect(60, 20, 12, 18), c.shade, c.mirror, 4);
  r.fill([[104, 0], [124, 0], [118, 30], [106, 60], [100, 60], [102, 26]], c.curtain, c.curtainL, 4);
  r.fill([[-8, 0], [26, 0], [22, 24], [8, 62], [-8, 62]], c.curtain, c.curtainL, 4);

  // The infanta: a wide stiff gown, a small pale face, a red ribbon, a slow curtsey.
  const sway = f.still ? 0 : Math.sin(f.t * 0.8) * 1.2;
  r.fill([[80 + sway * 0.3, 40], [87, 44], [100, 82], [118, 90], [42, 90], [60, 82], [73, 44]], c.gown, c.gownS, 5);
  r.fill([[62, 82], [98, 82], [102, 86], [58, 86]], c.gownL);
  r.fill([[75, 40], [85, 40], [87, 50], [73, 50]], c.lace);
  r.fill(ellipse(80 + sway * 0.3, 32, 5, 5.6, 0, Math.PI * 2, 14), c.skin);
  r.fill([[74, 31], [86, 31], [87, 24], [80, 20], [73, 24]], c.hair);
  r.fill(rect(83, 22, 4, 3), c.ribbon);
  r.dot(78, 33, c.shade);
  r.dot(82, 33, c.shade);

  // A horn on a stand at the right, which Ravel gave the lead melody in 1910.
  r.fill(ellipse(140, 66, 11, 11, 0, Math.PI * 2, 24), c.horn, c.hornD, 4);
  r.fill(ellipse(140, 66, 8, 8, 0, Math.PI * 2, 24), c.w0);
  r.fill([[148, 62], [156, 50], [158, 56], [150, 70]], c.horn, c.hornD, 3);
  r.line(140, 77, 140, 92, c.hornD);
  const flick = wave(f, 3.1) * 0.6;
  r.fill(rect(24, 78, 3, 7), c.lace);
  r.fill([[24 + flick, 77], [25.5, 72 + flick], [27 - flick, 77]], c.flame);
}

// ---------------------------------------------------------------------------
// 96. Jupiter: the banded planet and its moons, a ring of dancers below, a church for the hymn
// ---------------------------------------------------------------------------

const jupC = palette({
  s0: "#0a0c24",
  s1: "#161a44",
  s2: "#2a2a6a",
  star: "#fff4c8",
  j0: "#e8c898",
  j1: "#c88c58",
  j2: "#f4e4c0",
  j3: "#a05c3c",
  spot: "#c84a30",
  moon: "#e8e0d0",
  moonD: "#9a9488",
  hill: "#141a34",
  hillL: "#222c52",
  grass: "#1c3430",
  grassL: "#2e5240",
  dance: "#f6c860",
  danceB: "#e86a50",
  danceC: "#78b8e0",
  skin: "#e4c8a8",
  church: "#1a1830",
  churchL: "#34305a",
  win: "#f8d070",
});
const jupSkyC = fracture(850, [[jupC.c.s0, jupC.c.s1], [jupC.c.s1, jupC.c.s2], [jupC.c.s0, jupC.c.s0]], 4, [-8, -8, 168, 74]);
const jupStars: Pt[] = [[8, 10], [20, 30], [34, 8], [50, 22], [62, 6], [14, 50], [44, 44], [70, 36], [152, 8], [148, 56]];

function renderJupiterC(r: Raster, f: Frame) {
  const { c } = jupC;
  paintPlanes(r, jupSkyC, f);
  jupStars.forEach(([sx, sy], i) => {
    if (f.still || wave(f, 1.2, i * 2.1) > -0.4) r.dot(sx, sy, c.star);
  });

  // Jupiter: a disc cut into pale and rust bands, with the Great Red Spot.
  const disc = ellipse(112, 30, 26, 26, 0, Math.PI * 2, 40);
  r.fill(disc, c.j0, c.j2, 4);
  const bands: [number, number, number][] = [[10, 6, c.j1], [20, 5, c.j3], [32, 6, c.j1], [42, 5, c.j3], [50, 5, c.j1]];
  for (const [by, bh, bc] of bands) {
    const wob = f.still ? 0 : Math.sin(f.t * 0.5 + by) * 1.2;
    r.fill(clipConvex(rect(80, 4 + by + wob, 64, bh), disc), bc, c.j0, 5);
  }
  r.fill(ellipse(120, 38, 6, 3.4, 0, Math.PI * 2, 12), c.spot, c.j3, 3);
  r.tint(clipConvex(rect(122, 4, 24, 52), disc), { [c.j0]: c.j1, [c.j1]: c.j3, [c.j2]: c.j1 }, 8);

  // Four moons on slow orbits, as Galileo first saw them.
  for (let k = 0; k < 4; k++) {
    const ang = f.still ? k * 1.7 : f.t * (0.5 - k * 0.1) + k * 1.7;
    const mx = 112 + Math.cos(ang) * (34 + k * 6);
    const my = 30 + Math.sin(ang) * (5 + k * 1.6);
    r.fill(ellipse(mx, my, 1.8 - k * 0.15, 1.8 - k * 0.15, 0, Math.PI * 2, 8), c.moon, c.moonD, 6);
  }

  // Hills, a ring of dancers on the green, and a church with its windows lit.
  r.fill([[-8, 100], [-8, 70], [30, 64], [70, 72], [110, 66], [168, 70], [168, 100]], c.hill, c.hillL, 4);
  r.fill([[-8, 100], [-8, 80], [60, 78], [120, 80], [168, 78], [168, 100]], c.grass, c.grassL, 4);
  r.fill(rect(128, 66, 16, 18), c.church, c.churchL, 3);
  r.fill([[126, 66], [136, 52], [146, 66]], c.church);
  r.fill(rect(134, 40, 4, 12), c.church);
  r.fill([[133, 40], [136, 34], [139, 40]], c.church);
  r.fill(rect(134, 70, 2, 4), c.win);
  r.fill(rect(139, 70, 2, 4), c.win);
  const spin = f.still ? 0 : f.t * 0.9;
  for (let k = 0; k < 8; k++) {
    const a = spin + (k / 8) * Math.PI * 2;
    const dx = 52 + Math.cos(a) * 24;
    const dy = 88 + Math.sin(a) * 4;
    const lift = f.still ? 0 : Math.max(0, Math.sin(f.t * 4 + k * 1.3)) * 2;
    const col = [c.dance, c.danceB, c.danceC][k % 3];
    r.fill([[dx - 2, dy - lift], [dx + 2, dy - lift], [dx + 1, dy - 8 - lift], [dx - 1, dy - 8 - lift]], col);
    r.dot(dx, dy - 10 - lift, c.skin);
    r.line(dx - 3, dy - 12 - lift, dx - 1, dy - 8 - lift, col);
    r.line(dx + 3, dy - 12 - lift, dx + 1, dy - 8 - lift, col);
  }
}

// ---------------------------------------------------------------------------
// 87. Fantaisie-Impromptu: a storm of sixteenth notes over triplets, a manuscript, a rainbow
// ---------------------------------------------------------------------------

const fantaisieC = palette({
  w0: "#1c1830",
  w1: "#2c2650",
  w2: "#43396c",
  fl0: "#16121e",
  fl1: "#2a2034",
  piano: "#0e0c14",
  pianoL: "#2c2838",
  ivory: "#e8e2d2",
  ebony: "#0c0a10",
  sky: "#3a4a78",
  skyL: "#5d6e9c",
  cloud: "#242a4a",
  bolt: "#f2f0b8",
  red: "#d6504e",
  amber: "#e8a64c",
  green: "#6cb27a",
  blue: "#5a8ad2",
  violet: "#8c6ac0",
  frame: "#8a7a62",
  paper: "#eadfc2",
  paperS: "#b3a483",
  ink: "#241a14",
  note: "#f4e6a8",
  triplet: "#e08a6c",
});
const fantaisieWallC = fracture(810, [[fantaisieC.c.w0, fantaisieC.c.w1], [fantaisieC.c.w1, fantaisieC.c.w2], [fantaisieC.c.w1, fantaisieC.c.w0]], 4, [-8, -8, 168, 72]);
const fantaisieFloorC = fracture(811, [[fantaisieC.c.fl0, fantaisieC.c.fl1], [fantaisieC.c.fl1, fantaisieC.c.fl0]], 3, [-8, 72, 168, 108]);

/** A curved band between two radii, from one angle to another, as one polygon. */
function arcBand(cx: number, cy: number, r0: number, r1: number, from: number, to: number, n = 24): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const a = from + ((to - from) * i) / n;
    out.push([cx + Math.cos(a) * r1, cy + Math.sin(a) * r1]);
  }
  for (let i = n; i >= 0; i--) {
    const a = from + ((to - from) * i) / n;
    out.push([cx + Math.cos(a) * r0, cy + Math.sin(a) * r0]);
  }
  return out;
}

/** A row of piano keys: ivory, with the black ones in the usual groups of two and three. */
function keyboard(r: Raster, x: number, y: number, w: number, ivory: number, ebony: number) {
  r.fill(rect(x, y, w, 6), ivory);
  for (let k = x + 3; k < x + w - 2; k += 3) r.dot(k, y + 5, ebony);
  for (let k = x + 2, i = 0; k < x + w - 3; k += 3, i++) if (i % 7 !== 2 && i % 7 !== 6) r.fill(rect(k, y, 2, 3), ebony);
}

function renderFantaisieC(r: Raster, f: Frame) {
  const { c } = fantaisieC;
  paintPlanes(r, fantaisieWallC, f);
  paintPlanes(r, fantaisieFloorC, f);

  // A window onto a storm that is clearing: dark cloud, a last bolt, a rainbow.
  r.fill(rect(92, 4, 52, 54), c.frame);
  r.fill(rect(94, 6, 48, 50), c.sky, c.skyL, 6);
  r.fill([[94, 6], [142, 6], [142, 20], [128, 17], [116, 22], [104, 16], [94, 21]].map((p) => drift(p as Pt, f, 0.5)), c.cloud, c.sky, 3);
  const bolt = f.still || wave(f, 1.3) > 0.55;
  if (bolt) r.line(112, 21, 108, 28, c.bolt);
  if (bolt) r.line(108, 28, 111, 28, c.bolt);
  const bands = [c.red, c.amber, c.green, c.blue, c.violet];
  bands.forEach((col, i) => {
    r.fill(arcBand(120, 62, 26 - i * 2.4, 28.4 - i * 2.4, Math.PI * 1.08, Math.PI * 1.92), col);
  });
  r.fill(rect(116, 6, 2, 50), c.frame);
  r.fill(rect(94, 30, 48, 2), c.frame);

  // The manuscript on the desk: an album leaf, dedication at the head.
  r.fill([[10, 52], [36, 52], [34, 28], [12, 28]], c.paper, c.paperS, 2);
  r.line(15, 32, 30, 32, c.ink);
  for (let k = 0; k < 4; k++) r.line(14, 37 + k * 4, 32, 37 + k * 4, c.paperS);
  for (let n = 0; n < 7; n++) r.dot(15 + n * 2.4, 36 + (n % 3) * 4 - 1, c.ink);

  // Sixteenth notes in the right hand run in a stream; the left hand's triplets roll beneath at another pace.
  for (let n = 0; n < 16; n++) {
    const x = (n * 6 + (f.still ? 0 : f.t * 18)) % 96;
    r.fill(ellipse(24 + x, 62 - Math.sin(x * 0.12) * 5 - 6, 1.6, 1.2, 0, Math.PI * 2, 8), c.note);
    r.line(25.6 + x, 62 - Math.sin(x * 0.12) * 5 - 6, 25.6 + x, 55 - Math.sin(x * 0.12) * 5, c.note);
  }
  for (let n = 0; n < 12; n++) {
    const x = (n * 8 + (f.still ? 0 : f.t * 13.5)) % 96;
    r.fill(ellipse(24 + x, 72 + Math.sin(x * 0.1 + 1) * 2, 2, 1.5, 0, Math.PI * 2, 8), c.triplet);
  }

  // The piano.
  r.fill(rect(10, 78, 110, 12), c.piano, c.pianoL, 3);
  keyboard(r, 16, 76, 96, c.ivory, c.ebony);
  for (const x of [14, 62, 114]) r.fill(rect(x, 90, 3, 10), c.piano);
}

// ---------------------------------------------------------------------------
// 88. Raindrop Prelude: a monastery cell in Valldemossa, rain on the glass, one note repeating
// ---------------------------------------------------------------------------

const raindropC = palette({
  w0: "#2c3230",
  w1: "#3e4642",
  w2: "#566058",
  fl0: "#1c1c1a",
  fl1: "#2e2c28",
  frame: "#6a6a5c",
  sky: "#5c7078",
  skyL: "#8aa0a4",
  cloud: "#3c4c54",
  drop: "#c8dcdc",
  piano: "#3a2418",
  pianoL: "#5e3c24",
  ivory: "#e6e0cc",
  ebony: "#14100c",
  paper: "#e4d8b8",
  paperS: "#a8987a",
  ink: "#1c140e",
  lit: "#f2c85a",
  lamp: "#9a7a3a",
  flame: "#f8d878",
  glow: "#7a6a44",
});
const raindropWallC = fracture(820, [[raindropC.c.w0, raindropC.c.w1], [raindropC.c.w1, raindropC.c.w2], [raindropC.c.w1, raindropC.c.w0]], 4, [-8, -8, 168, 72]);
const raindropFloorC = fracture(821, [[raindropC.c.fl0, raindropC.c.fl1], [raindropC.c.fl1, raindropC.c.fl0]], 3, [-8, 72, 168, 108]);

function renderRaindropC(r: Raster, f: Frame) {
  const { c } = raindropC;
  paintPlanes(r, raindropWallC, f);
  paintPlanes(r, raindropFloorC, f);

  // A deep arched window in the stone cell, a storm over Mallorca behind it.
  const arch = [...ellipse(122, 28, 18, 20, Math.PI, Math.PI * 2, 14), [140, 64], [104, 64]] as Pt[];
  r.fill(arch.map((p) => [p[0] + (p[0] > 122 ? 3 : -3) * 0, p[1]] as Pt), c.frame);
  const glass = [...ellipse(122, 29, 15, 17, Math.PI, Math.PI * 2, 14), [137, 62], [107, 62]] as Pt[];
  r.fill(glass, c.sky, c.skyL, 5);
  r.fill([[107, 14], [137, 14], [137, 26], [124, 23], [114, 28], [107, 24]].map((p) => drift(p as Pt, f, 0.5)), c.cloud, c.sky, 4);
  // Rain falls outside; drops run down the glass.
  for (let k = 0; k < 14; k++) {
    const fall = f.still ? k * 5 : (f.t * 28 + k * 17) % 60;
    const x = 108 + ((k * 7) % 28);
    const y = 12 + fall;
    if (y < 60) r.line(x, y, x - 1, y + 3, c.drop);
  }
  for (let k = 0; k < 5; k++) {
    const run = f.still ? k * 6 : (f.t * 3 + k * 11) % 44;
    r.dot(111 + k * 6, 16 + run, c.drop);
  }
  r.line(122, 12, 122, 62, c.frame);
  r.line(107, 38, 137, 38, c.frame);

  // An upright piano with its score; the repeated note lit one beat at a time.
  r.fill(rect(10, 22, 52, 56), c.piano, c.pianoL, 3);
  r.fill(rect(16, 26, 40, 22), c.paper, c.paperS, 2);
  r.line(18, 30, 54, 30, c.paperS);
  r.line(18, 34, 54, 34, c.paperS);
  r.line(18, 38, 54, 38, c.paperS);
  const beat = f.still ? 2 : Math.floor(f.t * 3) % 8;
  for (let n = 0; n < 8; n++) r.fill(rect(19 + n * 4.4, 33, 2, 2), n === beat ? c.lit : c.ink);
  r.fill(rect(8, 56, 56, 6), c.piano, c.pianoL, 2);
  keyboard(r, 12, 54, 48, c.ivory, c.ebony);
  for (const x of [12, 58]) r.fill(rect(x, 62, 3, 24), c.piano);

  // A lamp on the stone sill, the only warm light in the cell.
  r.tint([[70, 78], [100, 78], [96, 100], [74, 100]], { [c.fl0]: c.fl1, [c.fl1]: c.glow }, 5);
  r.fill(rect(82, 66, 6, 12), c.lamp);
  r.fill(rect(79, 76, 12, 3), c.lamp);
  const flick = wave(f, 3.4) * 0.6;
  r.fill([[83 + flick, 65], [85, 59 + flick], [87 - flick, 65]], c.flame);
}

// ---------------------------------------------------------------------------
// 89. Liebestraum No. 3: a moonlit window, the open poem and a rose, a piano
// ---------------------------------------------------------------------------

const liebestraumC = palette({
  w0: "#1c2040",
  w1: "#2c3260",
  w2: "#44508a",
  fl0: "#14142a",
  fl1: "#24223e",
  sky: "#0e1430",
  skyL: "#1c2850",
  moon: "#f4ecc8",
  moonS: "#c8c08c",
  frame: "#b0a078",
  curtain: "#7c2c4c",
  curtainL: "#a8446a",
  piano: "#1a1018",
  pianoL: "#3c2a34",
  ivory: "#ece4d2",
  ebony: "#0c080c",
  paper: "#eee2c4",
  paperS: "#b8a888",
  ink: "#2a1c1c",
  rose: "#d8445e",
  roseL: "#f08a96",
  stem: "#3a6a4a",
  vase: "#8ab0c8",
  star: "#e8e4c0",
});
const liebestraumWallC = fracture(830, [[liebestraumC.c.w0, liebestraumC.c.w1], [liebestraumC.c.w1, liebestraumC.c.w2], [liebestraumC.c.w1, liebestraumC.c.w0]], 4, [-8, -8, 168, 72]);
const liebestraumFloorC = fracture(831, [[liebestraumC.c.fl0, liebestraumC.c.fl1], [liebestraumC.c.fl1, liebestraumC.c.fl0]], 3, [-8, 72, 168, 108]);

function renderLiebestraumC(r: Raster, f: Frame) {
  const { c } = liebestraumC;
  paintPlanes(r, liebestraumWallC, f);
  paintPlanes(r, liebestraumFloorC, f);

  // A tall window: night sky, stars, a large moon, curtains drawn back.
  r.fill(rect(14, 4, 54, 66), c.frame);
  r.fill(rect(16, 6, 50, 62), c.sky, c.skyL, 6);
  [[22, 14], [30, 30], [58, 12], [48, 40], [24, 50], [60, 34]].forEach(([sx, sy], i) => {
    if (f.still || wave(f, 0.6, i * 1.7) > -0.5) r.dot(sx, sy, c.star);
  });
  r.fill(ellipse(40, 26, 11, 11, 0, Math.PI * 2, 24), c.moon, c.moonS, 3);
  r.fill(ellipse(36, 23, 3, 3, 0, Math.PI * 2, 8), c.moonS);
  r.fill([[16, 6], [26, 6], [22, 36], [28, 68], [16, 68]].map((p) => drift(p as Pt, f, 0.4)), c.curtain, c.curtainL, 3);
  r.fill([[66, 6], [56, 6], [60, 36], [54, 68], [66, 68]].map((p) => drift(p as Pt, f, 0.4)), c.curtain, c.curtainL, 3);
  r.fill(rect(39, 6, 2, 62), c.frame);
  r.fill(rect(16, 36, 50, 2), c.frame);

  // The piano, and on its desk the poem, open beside a rose.
  r.fill(rect(82, 40, 62, 40), c.piano, c.pianoL, 3);
  r.fill([[94, 46], [130, 46], [128, 66], [96, 66]], c.paper, c.paperS, 2);
  r.line(112, 46, 112, 66, c.paperS);
  for (let k = 0; k < 5; k++) {
    r.line(98, 50 + k * 3, 109, 50 + k * 3, c.paperS);
    r.line(115, 50 + k * 3, 126, 50 + k * 3, c.paperS);
  }
  r.fill(rect(78, 72, 72, 6), c.piano, c.pianoL, 2);
  keyboard(r, 82, 70, 62, c.ivory, c.ebony);
  for (const x of [80, 146]) r.fill(rect(x, 78, 3, 22), c.piano);
  r.fill(rect(134, 32, 5, 8), c.vase);
  r.line(136, 32, 136, 20, c.stem);
  const sway = wave(f, 0.5) * 0.6;
  r.fill(ellipse(136 + sway, 17, 4, 4, 0, Math.PI * 2, 10), c.rose);
  r.fill(ellipse(135 + sway, 16, 1.8, 1.8, 0, Math.PI * 2, 8), c.roseL);
  r.tint([[70, 80], [100, 80], [94, 100], [60, 100]], { [c.fl0]: c.fl1, [c.fl1]: c.w2 }, 5);
}

// ---------------------------------------------------------------------------
// 90. Prelude in C-sharp minor: Kremlin bell tower at dusk, a great bell, the forty rubles
// ---------------------------------------------------------------------------

const moscowC = palette({
  s0: "#241838",
  s1: "#4a2a54",
  s2: "#8a4a5c",
  s3: "#d08a62",
  snow0: "#c8c4d8",
  snow1: "#e8e4ee",
  tower: "#5a2e2e",
  towerL: "#8a4640",
  towerD: "#2e1818",
  gold: "#e0b448",
  goldD: "#98702a",
  win: "#f4c866",
  bell: "#c08a36",
  bellL: "#e8b85a",
  bellD: "#7a5420",
  beam: "#2a1c14",
  rope: "#d8c8a0",
  coin: "#a8a8b8",
  coinD: "#5c5c70",
  star: "#e8504a",
});
const moscowSkyC = fracture(840, [[moscowC.c.s0, moscowC.c.s1], [moscowC.c.s1, moscowC.c.s2], [moscowC.c.s2, moscowC.c.s3], [moscowC.c.s1, moscowC.c.s0]], 4, [-8, -8, 168, 74]);

function renderMoscowC(r: Raster, f: Frame) {
  const { c } = moscowC;
  paintPlanes(r, moscowSkyC, f);
  r.fill(rect(-4, 74, 168, 30), c.snow0, c.snow1, 6);
  for (let k = 0; k < 10; k++) {
    const fall = f.still ? k * 7 : (f.t * 4 + k * 13) % 80;
    r.dot(6 + k * 16 + Math.sin(f.t * 0.6 + k) * 3, fall, c.snow1);
  }

  // The tower: brick stages, a clock face, a gold onion dome and a red star.
  r.fill(rect(34, 36, 28, 40), c.tower, c.towerL, 3);
  r.fill(rect(32, 32, 32, 6), c.towerD);
  r.fill(rect(38, 18, 20, 16), c.tower, c.towerL, 3);
  r.fill([[36, 18], [60, 18], [48, 6]], c.towerD);
  r.fill(ellipse(48, 10, 4, 5, 0, Math.PI * 2, 12), c.gold, c.goldD, 4);
  r.line(48, 4, 48, 0, c.gold);
  r.dot(48, 2, c.star);
  r.fill(ellipse(48, 46, 7, 7, 0, Math.PI * 2, 14), c.win);
  r.line(48, 46, 48, 41, c.towerD);
  r.line(48, 46, 52, 47, c.towerD);
  for (const x of [41, 52]) r.fill(rect(x, 22, 3, 8), c.win);
  for (const [dx, dh] of [[10, 12], [20, 8]] as [number, number][]) {
    r.fill(rect(dx, 76 - dh * 2, 8, dh * 2), c.towerD, c.tower, 2);
    r.fill(ellipse(dx + 4, 76 - dh * 2, 5, 6, 0, Math.PI * 2, 12), c.gold, c.goldD, 4);
  }

  // A great bell hung in a timber frame, swinging as it tolls.
  r.fill(rect(98, 22, 52, 5), c.beam);
  for (const x of [98, 146]) r.fill(rect(x, 22, 4, 56), c.beam);
  const swing = f.still ? 0 : Math.sin(f.t * 1.4) * 0.12;
  const bell: Pt[] = [[-5, -8], [5, -8], [6, -4], [9, 6], [12, 14], [-12, 14], [-9, 6], [-6, -4]];
  r.fill(place(bell, 124, 38, swing).map((p) => p), c.bell, c.bellL, 5);
  r.fill(place([[-12, 14], [12, 14], [12, 16], [-12, 16]], 124, 38, swing), c.bellD);
  r.line(124, 27, 124 + Math.sin(swing) * 8, 31, c.rope);
  r.fill(ellipse(124 + Math.sin(swing) * 14, 38 + 17, 2.4, 2.4, 0, Math.PI * 2, 8), c.bellD);

  // Forty rubles: a small stack of coins on the snow.
  for (let k = 0; k < 5; k++) r.fill(ellipse(22, 90 - k * 2, 7, 2, 0, Math.PI * 2, 12), c.coin, c.coinD, 4);
  r.fill(ellipse(34, 92, 6, 1.8, 0, Math.PI * 2, 12), c.coin, c.coinD, 4);
}

// ---------------------------------------------------------------------------
// 91. Arabesque No. 1: whiplash vines round an Art Nouveau window, a piano below
// ---------------------------------------------------------------------------

const arabesqueC = palette({
  w0: "#cfd8b8",
  w1: "#dde4c6",
  w2: "#e8e8d0",
  fl0: "#8a7a5a",
  fl1: "#a28e68",
  vine: "#4c7a52",
  vineL: "#74a470",
  vineD: "#2c5038",
  bud: "#e8a0a8",
  budL: "#f6d0d0",
  sky: "#b4d4dc",
  skyL: "#dceae6",
  frame: "#7a6a44",
  gold: "#d4a840",
  piano: "#2a2018",
  pianoL: "#4e3c2c",
  ivory: "#f0ead8",
  ebony: "#14100c",
  star: "#fff6c8",
});
const arabesqueWallC = fracture(850, [[arabesqueC.c.w0, arabesqueC.c.w1], [arabesqueC.c.w1, arabesqueC.c.w2], [arabesqueC.c.w1, arabesqueC.c.w0]], 4, [-8, -8, 168, 72]);
const arabesqueFloorC = fracture(851, [[arabesqueC.c.fl0, arabesqueC.c.fl1], [arabesqueC.c.fl1, arabesqueC.c.fl0]], 3, [-8, 72, 168, 108]);

/** One whiplash curve of vine from (x, y) climbing up and over, with leaves along it. */
function whiplash(r: Raster, f: Frame, x: number, y: number, dir: 1 | -1, len: number, phase: number, c: Record<string, number>) {
  let px = x;
  let py = y;
  for (let k = 1; k <= len; k++) {
    const t = k / len;
    const ang = -Math.PI / 2 + dir * t * t * 4.2 + wave(f, 0.4, phase) * 0.04;
    const nx = px + Math.cos(ang) * 1.6;
    const ny = py + Math.sin(ang) * 1.6;
    r.line(px, py, nx, ny, c.vine);
    r.line(px + 1, py, nx + 1, ny, c.vineD);
    if (k % 6 === 0 && k < len - 4) r.fill(ellipse(nx + dir * 2.5, ny, 2.6, 1.3, dir * 0.6, Math.PI * 2 + dir * 0.6, 8), c.vineL);
    px = nx;
    py = ny;
  }
  r.fill(ellipse(px, py, 2.2, 2.2, 0, Math.PI * 2, 8), c.bud);
  r.dot(px, py, c.budL);
}

function renderArabesqueC(r: Raster, f: Frame) {
  const { c } = arabesqueC;
  paintPlanes(r, arabesqueWallC, f);
  paintPlanes(r, arabesqueFloorC, f);

  // An arched window: pale morning, one star still showing.
  const arch = [...ellipse(104, 34, 26, 28, Math.PI, Math.PI * 2, 18), [130, 68], [78, 68]] as Pt[];
  r.fill(arch, c.frame);
  const glass = [...ellipse(104, 35, 23, 25, Math.PI, Math.PI * 2, 18), [127, 66], [81, 66]] as Pt[];
  r.fill(glass, c.sky, c.skyL, 6);
  if (f.still || wave(f, 0.8) > -0.4) r.dot(94, 22, c.star);

  // Whiplash vines grow in from both sides and curl around the window.
  whiplash(r, f, 8, 70, 1, 62, 0, c);
  whiplash(r, f, 24, 70, 1, 40, 1.4, c);
  whiplash(r, f, 152, 70, -1, 62, 2.2, c);
  whiplash(r, f, 138, 70, -1, 40, 3.1, c);
  for (let k = 0; k < 4; k++) r.fill(ellipse(40 + k * 26, 60 + (k % 2) * 3, 3, 1.5, 0, Math.PI * 2, 8), c.vineL);

  // The piano below, its lid a long curve.
  r.fill(rect(30, 74, 100, 12), c.piano, c.pianoL, 2);
  r.line(30, 74, 129, 74, c.gold);
  keyboard(r, 36, 72, 88, c.ivory, c.ebony);
  for (const x of [34, 80, 124]) r.fill(rect(x, 86, 3, 14), c.piano);
}

// ---------------------------------------------------------------------------
// 97. Flute Concertino: a flautist in a Paris hall in 1902, Chaminade at the piano, the tune a ribbon of gold
// ---------------------------------------------------------------------------

const concertinoC = palette({
  w0: "#16323c",
  w1: "#21474f",
  w2: "#2f5f62",
  fl0: "#6a4428",
  fl1: "#8a5e36",
  fl2: "#a87a48",
  gilt: "#c89c48",
  giltD: "#8a6428",
  sky: "#e8a888",
  skyL: "#f6d2a4",
  roof: "#4a4c64",
  piano: "#1a1214",
  pianoL: "#48302c",
  ivory: "#f0e8d4",
  gown: "#eab8b4",
  gownS: "#c88a90",
  gownL: "#fae2d8",
  lace: "#fff4e6",
  skin: "#f2cfb0",
  skinS: "#cc9880",
  hair: "#6e3a20",
  hairL: "#9c5c30",
  silver: "#f4f8fc",
  silverD: "#8494a4",
  plum: "#5a2c50",
  plumL: "#844a72",
  dark: "#2c1c1c",
  gold: "#f6cc60",
  goldL: "#fff0b0",
  lamp: "#fff2c8",
  paper: "#f8f0dc",
  ink: "#4a3a34",
});
const concertinoWallC = fracture(970, [[concertinoC.c.w0, concertinoC.c.w1], [concertinoC.c.w1, concertinoC.c.w2], [concertinoC.c.w1, concertinoC.c.w0]], 4, [-8, -8, 168, 74]);
const concertinoFloorC = fracture(971, [[concertinoC.c.fl0, concertinoC.c.fl1], [concertinoC.c.fl1, concertinoC.c.fl2], [concertinoC.c.fl0, concertinoC.c.fl0]], 3, [-8, 74, 168, 108]);

// The melody's path: out of the end of the flute, once round the lamp, and away over her head.
const concertinoPath: Pt[] = [[62, 33], [50, 31], [38, 29], [25, 25], [19, 15], [24, 5.5], [36, 3], [50, 7], [63, 14], [76, 13.5], [88, 6]];

/** The point `u` (0 to 1) of the way along the melody, on a smooth curve through its path. */
function concertinoTune(u: number, f: Frame): Pt {
  const last = concertinoPath.length - 1;
  const i = Math.min(last - 1, Math.floor(u * last));
  const t = u * last - i;
  const at = (k: number) => concertinoPath[Math.max(0, Math.min(last, k))];
  const mix = (d: 0 | 1) => {
    const [p, q, s, e] = [at(i - 1)[d], at(i)[d], at(i + 1)[d], at(i + 2)[d]];
    return q + 0.5 * t * (s - p + t * (2 * p - 5 * q + 4 * s - e + t * (3 * (q - s) + e - p)));
  };
  return [mix(0), mix(1) + wave(f, 0.7, u * 7) * 1.1 * u];
}

function renderConcertinoC(r: Raster, f: Frame) {
  const { c } = concertinoC;
  paintPlanes(r, concertinoWallC, f);
  paintPlanes(r, concertinoFloorC, f);
  r.fill(rect(-8, 71, 176, 3), c.giltD);
  r.line(0, 71, 159, 71, c.gilt);

  // A tall window onto a July evening over the roofs of Paris.
  r.fill([...ellipse(140, 24, 17, 18, Math.PI, Math.PI * 2, 18), [157, 71], [123, 71]], c.gilt, c.giltD, 4);
  r.fill([...ellipse(140, 24, 15, 16, Math.PI, Math.PI * 2, 18), [155, 69], [125, 69]], c.skyL, c.sky, 6);
  r.fill([[125, 69], [125, 54], [129, 51], [133, 54], [133, 50], [135, 50], [135, 55], [141, 50], [147, 54], [147, 47], [149, 47], [149, 52], [155, 50], [155, 69]], c.roof);
  r.fill(rect(139, 8, 1.6, 61), c.gilt);
  r.fill(rect(125, 34, 30, 1.6), c.gilt);

  // A round lamp on a gilt bracket, high on the wall.
  r.line(33, 0, 33, 8, c.gilt);
  r.fill(ellipse(33.5, 14, 6, 6), c.lamp);

  // The piano, its long side towards us, and the composer at the keys.
  r.fill([[33, 58], [84, 54], [92, 58], [92, 66], [33, 69]], c.piano, c.pianoL, 2);
  r.fill([[33, 57], [84, 53], [93, 57], [38, 60]], c.pianoL);
  r.fill([[42, 57], [54, 56], [51, 44], [40, 45]], c.paper);
  for (let k = 0; k < 3; k++) r.line(42, 48 + k * 3, 50 + k * 0.6, 47.4 + k * 3, c.ink);
  r.fill(rect(27, 62, 12, 2), c.ivory);
  r.fill(rect(27, 64, 12, 4), c.piano);
  for (const x of [38, 86]) r.fill([[x, 66], [x + 4, 66], [x + 2.6, 92], [x + 1.4, 92]], c.piano);
  const lean = wave(f, 0.6) * 0.8;
  r.fill([[8, 74], [22, 74], [28, 80], [30, 94], [2, 94], [4, 84]], c.plum, c.plumL, 4);
  r.fill([[10, 76], [9 + lean, 58], [12 + lean, 50], [18 + lean, 49], [21 + lean, 56], [20, 76]], c.plum, c.plumL, 6);
  r.fill([[14 + lean, 52], [19 + lean, 53], [22, 60], [30, 59.5], [30, 62.5], [20, 64]], c.plumL);
  r.fill(ellipse(31, 61, 2, 1.3), c.skin);
  r.fill(rect(13.6 + lean, 46, 3.4, 4), c.lace);
  r.fill(ellipse(16.5 + lean, 42, 3.8, 4.6), c.skin);
  r.fill([[20 + lean, 41], [21.2 + lean, 43], [19.6 + lean, 43.6]], c.skin);
  r.fill(ellipse(14.4 + lean, 39.4, 4.8, 4.2), c.dark);
  r.fill(ellipse(11.6 + lean, 37, 2.6, 2.4), c.dark);

  // The melody: a ribbon of gold that swells as it leaves the flute and thins away, notes riding on it.
  const over: Pt[] = [];
  const under: Pt[] = [];
  for (let k = 0; k <= 60; k++) {
    const u = k / 60;
    const [x, y] = concertinoTune(u, f);
    const [px, py] = concertinoTune(Math.max(0, u - 0.01), f);
    const [qx, qy] = concertinoTune(Math.min(1, u + 0.01), f);
    const d = Math.hypot(qx - px, qy - py) || 1;
    const w = 0.35 + Math.sin(Math.PI * Math.min(1, u * 1.02)) * 1.25;
    over.push([x + ((qy - py) / d) * w, y - ((qx - px) / d) * w]);
    under.unshift([x - ((qy - py) / d) * w, y + ((qx - px) / d) * w]);
  }
  r.fill([...over, ...under], c.gold);
  [0.09, 0.2, 0.31, 0.71, 0.81, 0.91].forEach((u, i) => {
    const [x, y] = concertinoTune(u, f);
    const bob = wave(f, 1.1, i * 1.3) * 0.5;
    r.fill(ellipse(x, y - 2.6 + bob, 1.9, 1.4), c.goldL);
    r.fill(rect(x + 1.1, y - 9 + bob, 0.8, 6.4), c.goldL);
  });

  // The music stand, with the part open on it.
  r.fill(rect(134, 60, 1.6, 32), c.dark);
  r.fill([[127, 95], [134, 88], [136, 88], [143, 95], [141, 95], [135, 90], [129, 95]], c.dark);
  r.fill([[122, 46], [135, 49], [148, 46], [148, 62], [135, 65], [122, 62]], c.dark);
  r.fill([[123.5, 44], [135, 47.5], [135, 62.5], [123.5, 59.5]], c.paper);
  r.fill([[135, 47.5], [146.5, 44], [146.5, 59.5], [135, 62.5]], c.lace);
  for (let k = 0; k < 4; k++) {
    r.line(125, 47.6 + k * 3, 133, 50 + k * 3, c.ink);
    r.line(136, 50 + k * 3, 144, 47.6 + k * 3, c.ink);
  }

  // The flautist: a rose gown of 1902 with a train, hair piled high, the silver flute at her lips.
  const b = wave(f, 0.9) * 0.5;
  r.fill([[97, 58], [107, 58], [110, 70], [115, 82], [128, 93], [126, 96], [84, 96], [89, 82], [94, 68]], c.gown, c.gownS, 4);
  r.fill([[99, 60], [102, 60], [101, 78], [96, 95], [89, 95], [95, 78]], c.gownL);
  r.fill([[106, 62], [110, 76], [122, 95], [113, 95], [107, 78]], c.gownS);
  r.fill([[84, 94], [127, 93], [130, 97], [82, 97]], c.lace);
  r.fill([[93, 39 + b], [111, 39 + b], [111, 46 + b], [107, 58], [97, 58], [93, 47 + b]], c.gown, c.gownL, 5);
  r.fill(rect(97, 57, 10, 2.4), c.plum);
  r.fill([[98, 34 + b], [106, 34 + b], [108, 41 + b], [102, 45 + b], [96, 41 + b]], c.lace);
  // Her left arm reaches across to the near keys, her right arm out to the far ones.
  r.fill([[111, 46 + b], [107, 51 + b], [102, 51 + b], [88.6, 37 + b], [92, 34.6 + b], [104, 43 + b]], c.gownS);
  r.fill(ellipse(108.4, 43.4 + b, 4.4, 5), c.gown, c.gownL, 4);
  r.fill([[97, 39 + b], [93, 38 + b], [84, 46 + b], [81, 51 + b], [84, 54 + b], [88, 52 + b], [97, 46 + b]], c.gownL, c.gown, 5);
  r.fill([[81, 51 + b], [85, 52 + b], [80, 36 + b], [76, 36 + b]], c.gown, c.gownS, 3);
  r.fill(rect(98.6, 32 + b, 5.4, 6), c.skinS);
  r.fill(ellipse(100.6, 27.6 + b, 5, 6.2), c.skin);
  r.fill(ellipse(102.6, 21.6 + b, 7.4, 4.8), c.hair, c.hairL, 5);
  r.fill(ellipse(106, 26 + b, 2.8, 5), c.hair);
  r.fill(ellipse(104, 17 + b, 3.6, 2.8), c.hair, c.hairL, 5);
  r.fill([[96.4, 26.6 + b], [97.4, 27.3 + b], [98.6, 26.8 + b], [97.4, 27.9 + b]], c.hair);
  r.fill([[100.4, 26.8 + b], [101.8, 27.3 + b], [103, 26.4 + b], [101.8, 28 + b]], c.hair);
  r.fill(ellipse(102.6, 29.4 + b, 1.1, 0.8), c.gown);
  // The flute, and her fingers on it.
  r.fill([[101.4, 30 + b], [101.4, 32 + b], [62, 34.4 + b], [62, 32.2 + b]], c.silver);
  r.line(63, 34.4 + b, 101, 32 + b, c.silverD);
  for (let k = 0; k < 7; k++) r.fill(ellipse(69 + k * 3.2, 32.2 - k * 0.2 + b, 0.9, 0.9, 0, Math.PI * 2, 8), c.silverD);
  r.fill(ellipse(78, 35 + b, 3, 1.8), c.skin);
  r.fill(ellipse(90.6, 34.6 + b, 2.8, 1.8), c.skin);
}

// ---------------------------------------------------------------------------
// 98. Thaïs: Méditation: a room in Alexandria at dawn, Thaïs thinking, her mirror set aside, the monk waiting
// ---------------------------------------------------------------------------

const thaisC = palette({
  w0: "#2a1830",
  w1: "#3c2240",
  w2: "#52304e",
  fl0: "#4a2a34",
  fl1: "#643a40",
  fl2: "#7e4c48",
  skyT: "#4c4a80",
  skyM: "#b0648a",
  skyB: "#f0a070",
  dawn: "#ffdc9c",
  sea: "#3a5a86",
  seaL: "#7888a8",
  glint: "#ffd8a0",
  stone: "#c89878",
  stoneL: "#ecc8a0",
  stoneS: "#8a5c5c",
  tower: "#4c3462",
  towerL: "#8c5c80",
  fire: "#fff0b8",
  blue: "#3c7c94",
  gold: "#e8b450",
  goldL: "#ffe49c",
  wood: "#5c3020",
  woodL: "#8c5430",
  cushion: "#a83c48",
  cushionL: "#cc6058",
  robe: "#f2e6d4",
  robeL: "#fffaf0",
  robeS: "#c4a4a4",
  skin: "#d89c70",
  skinS: "#ac6c50",
  hair: "#1c1220",
  veil: "#7c5688",
  veilL: "#a47ca8",
  cat: "#8c8c9c",
  catL: "#bcbcc8",
  catS: "#5c5a6c",
  habit: "#3c2430",
  habitL: "#6c4038",
});
const thaisWallC = fracture(980, [[thaisC.c.w0, thaisC.c.w1], [thaisC.c.w1, thaisC.c.w2], [thaisC.c.w1, thaisC.c.w0]], 4, [-8, -8, 168, 78]);
const thaisFloorC = fracture(981, [[thaisC.c.fl0, thaisC.c.fl1], [thaisC.c.fl1, thaisC.c.fl2], [thaisC.c.fl1, thaisC.c.fl0]], 3, [-8, 77, 168, 108]);

/** A papyrus column: a banded shaft, lit on the side towards the dawn, under an opening flower. */
function thaisColumn(r: Raster, x: number, lit: 1 | -1) {
  const { c } = thaisC;
  r.fill([[x - 4.5, 24], [x + 4.5, 24], [x + 5.5, 80], [x - 5.5, 80]], c.stone);
  r.fill([[x + lit * 1.5, 24], [x + lit * 4.5, 24], [x + lit * 5.5, 80], [x + lit * 2, 80]], c.stoneL);
  r.fill([[x - lit * 4.5, 24], [x - lit * 2.4, 24], [x - lit * 2.8, 80], [x - lit * 5.5, 80]], c.stoneS);
  r.fill([[x - 4, 25], [x - 8.5, 13], [x + 8.5, 13], [x + 4, 25]], c.stone, c.stoneL, 5);
  for (const k of [-5, 0, 5]) r.fill([[x + k * 0.5 - 0.8, 24.5], [x + k * 1.1 - 2.2, 14], [x + k * 1.1 + 2.2, 14], [x + k * 0.5 + 0.8, 24.5]], k ? c.blue : c.cushion);
  r.fill(rect(x - 4.8, 24.5, 9.6, 2), c.gold);
  r.fill(rect(x - 5, 28, 10, 1.4), c.blue);
  r.fill(rect(x - 7, 77, 14, 4), c.stone, c.stoneL, 6);
}

function renderThaisC(r: Raster, f: Frame) {
  const { c } = thaisC;
  paintPlanes(r, thaisWallC, f);

  // Dawn over the harbour, seen between the columns.
  const sky: [number, number, number][] = [[c.skyT, c.skyT, 0], [c.skyT, c.skyM, 4], [c.skyT, c.skyM, 8], [c.skyM, c.skyT, 3], [c.skyM, c.skyB, 3], [c.skyM, c.skyB, 8], [c.skyB, c.skyM, 3], [c.skyB, c.dawn, 3], [c.skyB, c.dawn, 8], [c.dawn, c.skyB, 4]];
  sky.forEach(([lo, hi, level], k) => r.fill(rect(76, 13 + k * 3.8, 84, 5), lo, hi, level));
  r.fill(ellipse(104, 51, 15, 9), c.dawn, c.skyB, 4);
  r.fill(ellipse(104, 51, 7, 5.5), c.fire);
  for (const [x, y, w] of [[120, 22, 17], [96, 30, 12], [134, 33, 13]]) {
    const s = x + wave(f, 0.11, x) * 1.6;
    r.fill([[s - w, y + 0.6], [s - w * 0.3, y - 1.1], [s + w, y], [s + w * 0.2, y + 1.5]], c.skyB);
  }
  r.fill(rect(76, 51, 84, 18), c.sea, c.seaL, 5);
  for (let k = 0; k < 7; k++) {
    const w = 7 - k * 0.6 + wave(f, 0.9, k * 1.9) * 1.6;
    r.fill(rect(104 - w + wave(f, 0.5, k) * 0.8, 52.4 + k * 2, w * 2, 0.9), c.glint);
  }

  // The great lighthouse: three storeys on its island, the fire still burning.
  r.fill([[112, 53], [117, 50.5], [137, 50.5], [142, 53]], c.tower);
  r.fill([[121.5, 51], [123, 35], [131, 35], [132.5, 51]], c.tower);
  r.fill([[121.5, 51], [123, 35], [125.4, 35], [124.6, 51]], c.towerL);
  r.fill(rect(122, 34, 10, 1.6), c.towerL);
  r.fill([[124.4, 34], [125, 26.5], [129, 26.5], [129.6, 34]], c.tower);
  r.fill([[124.4, 34], [125, 26.5], [126.4, 26.5], [126, 34]], c.towerL);
  r.fill(rect(125.6, 22, 2.8, 4.5), c.towerL);
  const lick = wave(f, 3.1) * 0.5;
  r.fill([[125, 22], [126 + lick, 19.4], [127 + lick, 17], [128.4, 19.6], [129, 22]], c.fire);

  // The terrace wall.
  r.fill(rect(76, 65, 84, 13), c.stoneS);
  r.fill(rect(76, 64, 84, 2.6), c.stoneL);
  for (let x = 82; x < 160; x += 9) r.fill([[x, 69], [x + 2.6, 69], [x + 3.8, 76], [x - 1.2, 76]], c.stone);

  // Athanaël the monk, hooded, with his staff, waiting with his back half turned.
  const m = wave(f, 0.4, 2) * 0.3;
  r.fill([[138, 50 + m], [146, 50 + m], [149.5, 60], [151, 80], [134, 80], [135.5, 60]], c.habit);
  r.fill([[138, 50 + m], [141, 51 + m], [139.4, 64], [138.6, 80], [134, 80], [135.5, 60]], c.habitL);
  r.fill([[137.6, 51 + m], [138, 44.5 + m], [141.4, 41 + m], [145.4, 43 + m], [147, 51 + m], [142, 53.4 + m]], c.habit);
  r.fill([[137.6, 50 + m], [137.4, 45.4 + m], [140.6, 42 + m], [139.6, 47 + m], [140.4, 51.4 + m]], c.skinS);
  r.fill([[138.4, 49 + m], [140.6, 49 + m], [139.4, 55 + m], [137.8, 53.4 + m]], c.catL);
  r.fill(rect(131.6, 42, 1.3, 38), c.woodL);
  r.fill([[139.6, 57 + m], [133, 57.5 + m], [131, 59.8 + m], [133, 61 + m], [140, 62 + m]], c.habitL);
  r.fill(ellipse(132.3, 59 + m, 1.7, 1.6), c.skin);

  // The room: floor, a pool of dawn on it, the painted beam and the columns.
  paintPlanes(r, thaisFloorC, f);
  r.tint([[84, 80], [128, 80], [112, 100], [44, 100]], { [c.fl0]: c.fl1, [c.fl1]: c.fl2, [c.fl2]: c.stone }, 9);
  r.fill(rect(-8, 0, 176, 13), c.stoneS);
  r.fill(rect(-8, 1.6, 176, 9), c.stone);
  for (let x = 3; x < 164; x += 10) {
    r.fill([[x, 9.6], [x - 3.6, 3.2], [x - 1.2, 5], [x, 2.4], [x + 1.2, 5], [x + 3.6, 3.2]], c.blue);
    r.fill(ellipse(x + 5, 7.4, 1.3, 1.3), c.cushion);
  }
  r.fill(rect(-8, 11, 176, 2), c.gold);
  thaisColumn(r, 82, 1);
  thaisColumn(r, 154, -1);

  // A thin curtain breathing in the sea air.
  const s = (k: number) => wave(f, 0.5, k) * 1.6;
  r.fill([[0, 13], [25, 13], [22 + s(0) * 0.4, 36], [14 + s(0.6), 60], [17 + s(1.2), 84], [0, 86]], c.veil, c.veilL, 5);
  for (const k of [3, 9, 15]) r.fill([[k + 2, 13], [k + 4.6, 13], [k * 0.8 + 3 + s(k * 0.1) * 0.5, 50], [k + 2.4 + s(1.2), 84], [k + s(1.2), 84], [k * 0.8 + 1 + s(k * 0.1) * 0.5, 50]], c.veilL);

  // The couch, on lion's legs.
  for (const x of [25, 72]) r.fill([[x, 77], [x + 5, 77], [x + 3.4, 85], [x + 5.4, 92], [x - 0.4, 92], [x + 1, 85]], c.wood, c.woodL, 5);
  r.fill([[22, 48], [26, 47], [29, 60], [30, 77], [24, 77]], c.woodL);
  r.fill(ellipse(23.4, 48.4, 2.8, 2.8), c.gold);
  r.fill(rect(23, 73, 56, 5), c.wood, c.woodL, 6);
  r.fill(rect(24, 74.6, 54, 1.2), c.gold);
  r.fill([[27, 67.4], [76, 67.4], [79, 70.4], [78, 73.6], [26, 73.6]], c.cushion, c.cushionL, 5);

  // Massenet's grey Angora, asleep in a curl.
  const purr = wave(f, 1.1) * 0.35;
  r.fill([[31, 68], [32, 61 - purr], [36, 56.6 - purr], [42, 55.4 - purr], [47, 58 - purr], [49.6, 63], [49.6, 68]], c.cat);
  r.fill([[38, 56.8 - purr], [42, 55.4 - purr], [47, 58 - purr], [48.4, 61], [43, 58.8 - purr]], c.catL);
  for (const k of [0, 1, 2]) r.fill([[39 + k * 3, 60 + k * 0.6], [40 + k * 3, 60 + k * 0.6], [41.6 + k * 3, 64.4], [40.8 + k * 3, 64.6]], c.catS);
  // Its plumed tail comes round to its nose.
  r.fill([[50.4, 62], [51, 66.4], [47, 69], [39, 69.2], [36.4, 67.6], [40, 66.4], [46, 65.8], [48.6, 62.6]], c.catL);
  r.fill([[28.4, 60.4], [28.6, 53.6], [32.4, 57.4]], c.catS);
  r.fill([[33.6, 57.4], [37.6, 54], [37.4, 60.8]], c.catS);
  r.fill(ellipse(33, 62, 5.6, 4.9), c.cat);
  r.fill([[28, 63.6], [31.6, 63], [33, 61.8], [34.4, 63], [38.2, 63.6], [36.4, 67], [33, 68], [29.6, 67]], c.catL);
  r.fill([[29.4, 61.4], [30.4, 62.4], [31.8, 61.6], [30.6, 63.2]], c.hair);
  r.fill([[34.4, 61.6], [35.8, 62.4], [36.8, 61.4], [35.8, 63.2]], c.hair);
  r.fill([[32.2, 63.8], [33.9, 63.8], [33, 65]], c.cushionL);

  // Thaïs, chin on her hand, looking out at the light.
  const b = wave(f, 0.8) * 0.45;
  // Skirt over her lap, falling to her feet.
  r.fill([[50, 61], [60, 58], [76, 59], [81, 63], [82, 72], [86, 90], [68, 91], [67, 74], [50, 73]], c.robe, c.robeL, 5);
  r.fill([[67, 74], [71, 69], [74, 80], [75, 91], [68, 91]], c.robeS);
  r.fill([[76, 66], [78, 66], [81.6, 90], [78.6, 90]], c.robeS);
  r.fill([[52, 68], [66, 66], [70, 68], [66, 71], [51, 73]], c.robeS);
  r.fill([[79, 89.4], [87, 90], [90.6, 92.4], [79, 92.4]], c.skin);
  r.fill(rect(79, 92, 12, 1.1), c.gold);
  // Body, leaning a little forward.
  r.fill([[51, 44 + b], [57, 41 + b], [64, 42 + b], [67, 48 + b], [64.6, 54], [65, 62], [50, 63], [49.6, 52]], c.robeL, c.robe, 6);
  r.fill([[51, 44 + b], [54, 43 + b], [54, 54], [55, 63], [50, 63], [49.4, 52]], c.robeS);
  r.fill([[49.8, 57], [65, 55.6], [65.2, 58.2], [49.8, 59.8]], c.gold);
  // Neck, head in profile, the hair in a braided fall.
  r.fill([[57, 34 + b], [63, 35 + b], [63.4, 43 + b], [56, 43 + b]], c.skinS);
  r.fill([[57.4, 23.6 + b], [64.6, 23.4 + b], [66.6, 26.6 + b], [66.7, 28.8 + b], [68.6, 31.4 + b], [67, 32.2 + b], [67.5, 33.6 + b], [66.8, 35 + b], [66.4, 37 + b], [62.6, 38 + b], [58, 35 + b]], c.skin);
  r.fill([[65.8, 24.4 + b], [62, 19.6 + b], [55.6, 19.8 + b], [51.4, 24.4 + b], [50.4, 33 + b], [49.4, 46 + b], [57.4, 47 + b], [59.4, 37 + b], [60.8, 32 + b], [61, 27.6 + b]], c.hair);
  r.fill([[51.6, 25.6 + b], [66, 24.2 + b], [66.5, 26 + b], [51, 27.8 + b]], c.gold);
  for (const k of [0, 1, 2]) r.fill([[50 + k * 2.7, 43.4 + b], [51.8 + k * 2.7, 43.5 + b], [51.6 + k * 2.7, 45 + b], [49.8 + k * 2.7, 44.9 + b]], c.gold);
  r.fill([[62.8, 29.3 + b], [66, 28.9 + b], [66, 29.7 + b], [63.8, 30.1 + b], [61.6, 29.9 + b]], c.hair);
  r.fill([[62.6, 27.4 + b], [66, 27.1 + b], [66, 27.6 + b], [62.6, 28 + b]], c.hair);
  r.fill([[66, 33.6 + b], [67.5, 33.3 + b], [66.8, 34.4 + b], [65.6, 34.2 + b]], c.cushion);
  r.fill(ellipse(60.9, 34.4 + b, 0.9, 1.6), c.goldL);
  r.fill([[56, 41 + b], [64, 41 + b], [66, 45 + b], [60, 47 + b], [54.4, 45 + b]], c.gold, c.goldL, 5);
  r.fill([[55, 43.6 + b], [60, 45.4 + b], [65.2, 43.6 + b], [65.5, 44.6 + b], [60, 46.4 + b], [54.6, 44.6 + b]], c.blue);
  // The arm that props her chin: elbow on her knee, and the other laid across her lap.
  r.fill([[54, 47 + b], [58.4, 45.6 + b], [61, 50 + b], [73, 59.4], [72, 63], [68, 63.4], [56, 55 + b]], c.skin);
  r.fill([[69, 62.6], [73.6, 60], [69.4, 40 + b], [66, 39.6 + b]], c.skin);
  r.fill([[54, 48 + b], [56.6, 52 + b], [69, 61.8], [68, 63.4], [56, 55 + b]], c.skinS);
  r.fill([[64.2, 37.4 + b], [68.6, 36.6 + b], [70, 39 + b], [69.4, 42 + b], [66, 42 + b]], c.skin);
  r.fill([[66, 43 + b], [69.8, 42.4 + b], [70.2, 44.2 + b], [66.5, 44.8 + b]], c.gold);

  // A little table, and the bronze mirror she has put down.
  r.fill([[97, 78], [99, 78], [96.4, 95], [94.4, 95]], c.wood);
  r.fill([[113, 78], [115, 78], [117.6, 95], [115.6, 95]], c.wood);
  r.fill(rect(105, 78, 2, 15), c.wood);
  r.fill(ellipse(106, 77.6, 13.6, 2.8), c.wood);
  r.fill(ellipse(106, 76.8, 13.6, 2.6), c.woodL);
  r.fill([[104.8, 71], [107.2, 71], [107.8, 77.4], [104.2, 77.4]], c.blue);
  r.fill(ellipse(106, 64.6, 7.4, 7), c.gold);
  r.fill(ellipse(106, 64.6, 5.9, 5.5), c.goldL, c.dawn, 6);
  r.fill([[102, 67.6], [107.6, 60], [109.4, 61], [103.8, 69]], c.robeL);
}

// ---------------------------------------------------------------------------
// 99. Telemann's Viola Concerto: his garden outside Hamburg, the viola on a chair among the flowers
// ---------------------------------------------------------------------------

const teleC = palette({
  sky0: "#7fb4d4",
  sky1: "#a4cde0",
  sky2: "#bcdcdf",
  peach: "#f4d9ae",
  sun: "#ffe070",
  cloud: "#f8f0dc",
  city: "#7a86a4",
  cityL: "#a9adbd",
  copper: "#4c6c8c",
  riv: "#4f8fb0",
  rivL: "#8fc0d0",
  hull: "#5a3a30",
  hedge: "#2f6440",
  hedgeL: "#4a8650",
  g0: "#4f8c48",
  g1: "#6ba554",
  g2: "#8abb62",
  path: "#dcc598",
  pathL: "#ecdcb4",
  soil: "#6a4632",
  leaf: "#2f7440",
  leafL: "#66a84e",
  red: "#d2383c",
  redL: "#f0705c",
  yel: "#f2c03c",
  yelL: "#ffe48a",
  blu: "#4c58b8",
  bluL: "#8a92e0",
  pink: "#e07ca4",
  pinkL: "#f8b8cc",
  chair: "#e6e4d8",
  chairL: "#fffdf2",
  chairS: "#9aa2ac",
  vio: "#b85c24",
  vioL: "#e08c3c",
  vioS: "#74341a",
  ebony: "#241818",
  coat: "#6c3468",
  coatL: "#965490",
  coatS: "#482048",
  skin: "#e8b48c",
  skinS: "#c08464",
  wig: "#f2eee4",
  wigS: "#c0c0c8",
  tin: "#8c9cac",
  tinL: "#ccd8e0",
  crate: "#b07c48",
  crateL: "#d4a468",
  crateS: "#7c5030",
});
const teleSkyC = fracture(990, [[teleC.c.sky0, teleC.c.sky1], [teleC.c.sky1, teleC.c.sky2], [teleC.c.sky1, teleC.c.sky0], [teleC.c.sky2, teleC.c.sky1]], 4, [-8, -8, 168, 40]);
const teleLawnC = fracture(991, [[teleC.c.g0, teleC.c.g1], [teleC.c.g1, teleC.c.g2], [teleC.c.g1, teleC.c.g0]], 4, [-8, 54, 168, 108]);

/** Half of a viola's outline, scroll end first: [distance along the body, half width]. */
const VIOLA_SIDE: Pt[] = [[-12, 1.4], [-11.8, 3.2], [-10.9, 5.2], [-9.2, 6.4], [-7.2, 6.6], [-5.4, 6.1], [-4, 6.3], [-3.4, 5.4], [-2, 4.5], [0, 4.2], [1.8, 4.7], [3, 5.8], [3.5, 7], [4.8, 7.2], [7, 8], [9.2, 7.6], [11, 6.2], [12, 3.8], [12.3, 1]];

function teleViola(r: Raster, x: number, y: number, angle: number, scale: number) {
  const { c } = teleC;
  const at = (pts: Pt[]) => place(pts, x, y, angle, scale);
  const body = (k: number): Pt[] => [...VIOLA_SIDE.map(([a, w]): Pt => [w * k, a * k]), ...[...VIOLA_SIDE].reverse().map(([a, w]): Pt => [-w * k, a * k])];
  r.fill(at(body(1.07)), c.vioS);
  r.fill(at(body(0.96)), c.vio);
  // The arched top catches the sun down its middle and on the left.
  r.fill(at([[-5, -9], [-1, -11], [1.6, -8], [1.4, 0], [2.6, 7], [0, 11], [-5, 10], [-6.4, 6], [-3.6, 2], [-3.4, -2], [-5.2, -5]]), c.vioL, c.vio, 5);
  for (const s of [-1, 1]) {
    r.fill(at([[s * 2.6, -1.6], [s * 3.3, -1.6], [s * 3.3, 1.4], [s * 4.1, 3.8], [s * 3.4, 4], [s * 2.6, 1.6]]), c.ebony);
    r.fill(at(ellipse(s * 2.7, -1.6, 0.7, 0.7)), c.ebony);
    r.fill(at(ellipse(s * 3.9, 4, 0.75, 0.75)), c.ebony);
  }
  // Neck, scroll and pegs.
  r.fill(at([[-1.2, -11], [1.2, -11], [1, -25], [-1, -25]]), c.vioS);
  r.fill(at([[-1.3, -24.5], [1.3, -24.5], [1.1, -30], [-1.1, -30]]), c.vio);
  r.fill(at(ellipse(0, -31, 2, 1.9)), c.vio);
  r.fill(at(ellipse(0, -31, 0.9, 0.85)), c.vioS);
  for (const [s, k] of [[-1, -26], [1, -27.2], [-1, -28.4], [1, -29.4]]) r.fill(at([[0, k - 0.4], [s * 3.2, k - 0.6], [s * 3.2, k + 0.6], [0, k + 0.4]]), c.ebony);
  // Fingerboard, tailpiece, bridge and strings.
  r.fill(at([[-1, -25], [1, -25], [1.5, -2.4], [-1.5, -2.4]]), c.ebony);
  r.fill(at([[-1.5, 4.8], [1.5, 4.8], [0.8, 11], [-0.8, 11]]), c.ebony);
  r.fill(at([[-2.3, 1.7], [2.3, 1.7], [2, 2.8], [-2, 2.8]]), c.crateL);
  for (const s of [-0.75, 0.75]) r.fill(at([[s * 0.7 - 0.14, -25], [s * 0.7 + 0.14, -25], [s * 1.3 + 0.16, 5], [s * 1.3 - 0.16, 5]]), c.chairL);
}

function teleTulip(r: Raster, f: Frame, x: number, y: number, h: number, a: number, b: number) {
  const { c } = teleC;
  const s = wave(f, 0.7, x * 0.3) * 0.7;
  r.fill([[x - 0.5, y], [x + 0.5, y], [x + s + 0.5, y - h], [x + s - 0.5, y - h]], c.leafL);
  r.fill([[x + 0.8, y], [x - 1.4, y], [x - 2.2, y - h * 0.3], [x - 3, y - h * 0.66], [x - 0.6, y - h * 0.36]], c.leaf);
  r.fill([[x - 0.6, y], [x + 1.4, y], [x + 2.2, y - h * 0.26], [x + 3, y - h * 0.58], [x + 0.6, y - h * 0.3]], c.leafL);
  const t = y - h;
  r.fill([[x + s - 1.2, t + 0.6], [x + s - 2.2, t - 1.6], [x + s - 1.9, t - 4.6], [x + s - 0.8, t - 3], [x + s, t - 5], [x + s + 0.8, t - 3], [x + s + 1.9, t - 4.6], [x + s + 2.2, t - 1.6], [x + s + 1.2, t + 0.6]], a);
  r.fill([[x + s - 1.2, t], [x + s - 1.7, t - 1.6], [x + s - 1.5, t - 3.4], [x + s - 0.4, t - 2], [x + s - 0.2, t]], b);
}

function teleHyacinth(r: Raster, f: Frame, x: number, y: number, h: number, a: number, b: number) {
  const { c } = teleC;
  const s = wave(f, 0.6, x * 0.3 + 1) * 0.4;
  for (const [dx, k] of [[-3, 0.6], [3, 0.56], [-1.4, 0.75], [1.6, 0.7]]) r.fill([[x - 0.7, y], [x + dx, y - h * k], [x + 0.7, y]], dx < 0 ? c.leaf : c.leafL);
  r.fill([[x - 1.8, y - h * 0.36], [x + s - 2.2, y - h * 0.65], [x + s - 1, y - h - 0.6], [x + s + 1, y - h - 0.6], [x + s + 2.2, y - h * 0.65], [x + 1.8, y - h * 0.36]], a);
  for (let k = 0; k < 4; k++) for (const d of [-1.2, 0.7]) r.fill(ellipse(x + s + d + (k % 2) * 0.6, y - h * 0.44 - k * h * 0.155, 0.75, 0.7), b);
}

function renderTelemannC(r: Raster, f: Frame) {
  const { c } = teleC;
  paintPlanes(r, teleSkyC, f);
  r.fill(rect(-8, 28, 176, 12), c.sky1, c.peach, 4);
  r.fill(ellipse(20, 14, 6, 6), c.sun);
  for (const [x, y, w] of [[58, 11, 13], [134, 9, 16], [150, 21, 10]]) {
    const s = x + wave(f, 0.08, x) * 2;
    r.fill([[s - w, y + 1.6], [s - w * 0.6, y - 1], [s - w * 0.2, y - 1.4], [s, y - 3.4], [s + w * 0.4, y - 2.4], [s + w * 0.6, y - 0.4], [s + w, y + 1.6]], c.cloud);
  }

  // Hamburg across the water: roofs, and the five main churches.
  r.fill([[46, 40], [46, 35.4], [51, 33.6], [55, 35.4], [60, 34.4], [66, 35.6], [72, 34], [80, 35.4], [88, 34], [98, 35.6], [106, 34.2], [114, 35.6], [122, 34.6], [127, 37], [127, 40]], c.city, c.cityL, 4);
  for (const [x, top, w] of [[56, 13, 2.8], [67, 8, 3.2], [79, 14, 2.8], [112, 10, 3.2], [123, 15, 2.7]]) {
    r.fill(rect(x - w, 27, w * 2, 12), c.city);
    r.fill(rect(x - w, 27, w * 0.8, 12), c.cityL);
    // A copper dome, an open lantern, then the needle and its gilt ball.
    r.fill([[x - w - 0.6, 27.6], [x - w, 25.6], [x - w * 0.5, 24], [x + w * 0.5, 24], [x + w, 25.6], [x + w + 0.6, 27.6]], c.copper);
    r.fill(rect(x - w * 0.45, 21.6, w * 0.9, 2.6), c.cityL);
    r.fill([[x - w * 0.8, 21.8], [x - 0.35, top + 1], [x + 0.35, top + 1], [x + w * 0.8, 21.8]], c.copper);
    r.fill(ellipse(x, top + 0.6, 0.8, 0.8), c.yel);
    r.fill(rect(x - 0.5, 29.6, 1, 2.4), c.copper);
    r.fill([[x + w * 0.2, 36], [x + w * 1.4, 34.4], [x + w * 3.4, 34.4], [x + w * 3.8, 36], [x + w * 3.8, 39], [x + w * 0.2, 39]], c.cityL);
  }

  r.fill(rect(-8, 38, 176, 16), c.riv, c.rivL, 5);
  for (let k = 0; k < 13; k++) {
    const x = ((k * 37) % 164) + wave(f, 0.4, k) * 2;
    r.fill(rect(x - 5, 40 + (k % 5) * 2, 10 - (k % 3) * 2, 0.7), k % 4 ? c.rivL : c.cloud);
  }
  // A merchant ship, bound for the harbour.
  const sx = 141 + wave(f, 0.12) * 2;
  const sy = wave(f, 0.6) * 0.4;
  r.fill([[sx - 11, 41 + sy], [sx + 12, 40 + sy], [sx + 9.5, 45.4 + sy], [sx - 8.5, 45.4 + sy]], c.hull);
  for (const [dx, t] of [[-5, 24], [3.4, 21.6]]) {
    r.fill(rect(sx + dx - 0.4, t + sy, 0.8, 18), c.hull);
    r.fill([[sx + dx - 3, t + 2 + sy], [sx + dx + 3, t + 2 + sy], [sx + dx + 4, t + 7 + sy], [sx + dx - 3, t + 7 + sy]], c.cloud);
    r.fill([[sx + dx - 3.6, t + 8 + sy], [sx + dx + 3.4, t + 8 + sy], [sx + dx + 4.6, t + 15.4 + sy], [sx + dx - 3.6, t + 15.4 + sy]], c.chairL, c.peach, 4);
  }
  r.fill([[sx + 3.8, 21.6 + sy], [sx + 9 + wave(f, 2) * 0.5, 22.6 + sy], [sx + 3.8, 24 + sy]], c.red);

  // The clipped hedge, the lawn and the path.
  paintPlanes(r, teleLawnC, f);
  r.fill(rect(-8, 50, 176, 8), c.hedge, c.hedgeL, 5);
  r.fill(rect(-8, 49, 176, 2), c.hedgeL);
  for (const x of [8, 72, 120, 156]) {
    r.fill(ellipse(x, 46, 5, 5.4), c.hedge, c.hedgeL, 5);
    r.fill(ellipse(x - 1.4, 44.4, 2.8, 2.8), c.hedgeL);
  }
  r.fill([[20, 58], [34, 58], [58, 78], [128, 80], [168, 88], [168, 95], [52, 92], [6, 76]], c.path, c.pathL, 6);

  // A far bed of tulips along the hedge.
  r.fill([[108, 65], [168, 64], [168, 69], [106, 70]], c.soil);
  for (const k of [0, 1, 2, 7, 8]) teleTulip(r, f, 111 + k * 6, 68 + (k % 2), 7, k % 3 === 1 ? c.yel : c.red, k % 3 === 1 ? c.yelL : c.redL);
  r.fill([[-8, 66], [22, 67], [18, 74], [-8, 74]], c.soil);
  for (let k = 0; k < 4; k++) teleTulip(r, f, 1 + k * 5.6, 73 - (k % 2), 8, k % 2 ? c.pink : c.yel, k % 2 ? c.pinkL : c.yelL);

  // Telemann, in a white wig and a plum coat, watering his hyacinths.
  const b = wave(f, 0.8) * 0.35;
  r.fill([[36, 72], [41, 72], [40.6, 85], [36.6, 85]], c.wig);
  r.fill([[43, 72], [47.6, 72], [48, 85], [44.2, 85]], c.wigS);
  r.fill([[35.8, 84.4], [40.8, 84.4], [44, 87.4], [35.8, 87.4]], c.ebony);
  r.fill([[43.4, 84.4], [48.4, 84.4], [51.6, 87.4], [43.4, 87.4]], c.ebony);
  r.fill([[36.6, 42 + b], [46, 41.6 + b], [49, 47 + b], [49, 58], [54, 76], [43, 78], [30, 76.6], [34, 58], [33.4, 47 + b]], c.coat, c.coatL, 4);
  r.fill([[36.6, 42 + b], [39, 42 + b], [37.6, 58], [35.6, 77], [30, 76.6], [34, 58], [33.4, 47 + b]], c.coatS);
  r.fill([[43.6, 44 + b], [47.6, 44 + b], [48.4, 57], [50.4, 68], [45, 68], [44, 57]], c.yel, c.yelL, 5);
  for (const k of [0, 1, 2, 3]) r.fill(ellipse(46.4 + k * 0.3, 50 + k * 4, 0.6, 0.6), c.vioS);
  r.fill([[43, 40 + b], [47.4, 40 + b], [48.6, 47 + b], [45.8, 48.6 + b], [43.8, 46 + b]], c.chairL);
  // Head in profile, looking down at the flowers.
  r.fill([[41, 27 + b], [47, 26.6 + b], [49.2, 29.6 + b], [49.4, 32 + b], [51.6, 34.8 + b], [50, 35.6 + b], [50, 38 + b], [48, 40.4 + b], [42, 40 + b]], c.skin);
  r.fill([[42, 36 + b], [45, 39 + b], [48, 40.4 + b], [44, 42 + b], [41.6, 40 + b]], c.skinS);
  r.fill([[47.4, 31.4 + b], [49, 31.4 + b], [49, 32.4 + b], [47.2, 32.4 + b]], c.ebony);
  r.fill([[48.4, 37 + b], [50.2, 36.7 + b], [50, 37.6 + b]], c.red);
  r.fill([[48.8, 29 + b], [48, 25 + b], [43.6, 22.8 + b], [38.6, 24 + b], [36, 28 + b], [35.6, 34 + b], [34, 38 + b], [35, 43.6 + b], [38.6, 45 + b], [42.4, 43 + b], [43, 38 + b], [44.6, 34 + b], [45, 30.4 + b]], c.wig);
  for (const k of [0, 1, 2, 3]) r.fill([[36 - (k > 1 ? 0.8 : 0), 30 + k * 3.6 + b], [39, 31.4 + k * 3.6 + b], [43 - k * 0.3, 30.4 + k * 3.6 + b], [39, 32.6 + k * 3.6 + b]], c.wigS);
  // The watering can, its rose raining on the bed.
  r.fill([[56, 57], [64, 57], [65, 66], [55, 66]], c.tin);
  r.fill([[56, 57], [58.4, 57], [58, 66], [55, 66]], c.tinL);
  r.fill([[64, 63], [71.4, 58.4], [70.6, 57], [64, 60]], c.tin);
  r.fill([[70, 55.6], [73.6, 59.4], [72.6, 60.4], [69.4, 57]], c.tinL);
  r.stroke([[56.4, 57], [57, 53], [61, 52.4], [63.4, 57]], c.tin, false);
  r.fill([[36, 45 + b], [41, 44 + b], [47, 53 + b], [56, 51.6], [57, 55.6], [46, 59 + b], [38, 52 + b]], c.coatL);
  r.fill([[36, 48 + b], [46, 57 + b], [57, 54.6], [57, 55.6], [46, 59 + b], [38, 52 + b]], c.coatS);
  r.fill([[55, 51], [57.4, 50.8], [58, 55.8], [55.6, 56.2]], c.chairL);
  r.fill(ellipse(59, 53, 2, 1.8), c.skin);
  for (let k = 0; k < 15; k++) {
    const u = f.still ? (k * 0.37) % 1 : (f.t * 0.7 + k * 0.37) % 1;
    const dx = 72.6 + (k % 5) * 0.5 + u * (1 + (k % 5) * 1.5);
    const dy = 59 + (k % 5) * -0.5 + u * (6 + u * 14);
    r.fill([[dx, dy], [dx + 0.7, dy], [dx + 1.1, dy + 2.2], [dx + 0.4, dy + 2.2]], c.chairL);
  }

  // The garden chair, and the viola resting on it.
  r.fill(ellipse(98, 92, 17, 2.6), c.g0);
  for (const x of [87, 107]) r.fill([[x, 36], [x + 2.4, 36], [x + 2.4, 92], [x, 92]], c.chairS);
  r.fill([[85.6, 38], [88, 33.6], [94, 33], [98.2, 30.6], [102.4, 33], [108.6, 33.6], [111, 38]], c.chair);
  r.fill([[88, 34.6], [94, 34], [98.2, 31.6], [102.4, 34], [108.6, 34.6], [109, 35.6], [87.4, 35.6]], c.chairL);
  for (const x of [87, 107]) r.fill(rect(x, 37, 1.4, 37), c.chairL);
  for (const x of [91.4, 95.6, 100, 104]) r.fill(rect(x, 38, 1.4, 34), c.chair);
  r.fill([[85, 74], [111.6, 74], [115, 79.6], [81.6, 79.6]], c.chairL, c.chair, 4);
  r.fill([[81.6, 79.6], [115, 79.6], [115, 82], [81.6, 82]], c.chair);
  r.fill(rect(83, 82, 2.8, 14), c.chairL);
  r.fill(rect(111, 82, 2.8, 14), c.chair);
  r.fill([[93, 75], [106, 75], [108, 77.6], [95, 77.6]], c.chairS);
  teleViola(r, 97.4, 59.6, 0.16, 1.24);
  // The bow, leaning on the seat.
  r.fill([[111.4, 76.4], [112.6, 76.4], [117.4, 34], [116.6, 33.8]], c.vioS);
  r.fill([[113.6, 76], [114.2, 76], [118.6, 36], [118.1, 36]], c.chairL);
  r.fill([[111.2, 73], [114.4, 73.2], [114, 76.6], [111, 76.4]], c.ebony);

  // Handel's case of plants: straw, a spiky aloe and an exotic bloom.
  for (const [dx, h] of [[-10, 11], [10, 10], [-7, 17], [7, 15], [-3, 21], [3, 20]]) {
    const s = wave(f, 0.5, dx) * 0.4;
    r.fill([[129.4 + dx * 0.2, 78], [129.8 + dx * 0.7, 78 - h * 0.55], [131 + dx + s, 78 - h], [132.4 + dx * 0.7, 78 - h * 0.5], [133 + dx * 0.2, 78]], c.leaf);
    r.fill([[131 + dx * 0.2, 78], [131.2 + dx * 0.7, 78 - h * 0.55], [131 + dx + s, 78 - h], [132.4 + dx * 0.7, 78 - h * 0.5], [133 + dx * 0.2, 78]], c.leafL);
  }
  const bs = wave(f, 0.5, 2) * 0.6;
  r.fill([[143.4, 78], [144.4, 78], [145.4 + bs, 60], [144.6 + bs, 60]], c.leaf);
  r.fill([[144, 74], [150, 66], [145, 69]], c.leafL);
  r.fill([[144, 73], [138.8, 68], [144, 69]], c.leaf);
  for (let k = 0; k < 6; k++) r.fill(place([[0, 0], [1.7, -2.6], [0, -5.4], [-1.7, -2.6]], 145 + bs, 59.4, (k * Math.PI) / 3), k % 2 ? c.pink : c.pinkL);
  r.fill(ellipse(145 + bs, 59.4, 1.4, 1.4), c.yel);
  r.fill([[123, 78], [125, 75.6], [129, 77], [134, 75], [139, 77], [146, 75.4], [151, 78]], c.yel, c.yelL, 6);
  r.fill(rect(122, 77.4, 30, 14), c.crate);
  for (const y of [77.4, 82.2, 87]) r.fill(rect(122, y, 30, 1.2), c.crateL);
  for (const y of [81.4, 86.2]) r.fill(rect(122, y, 30, 0.8), c.crateS);
  for (const x of [122, 149]) r.fill(rect(x, 77.4, 3, 14), c.crateL);
  r.fill(rect(151, 77.4, 1, 14), c.crateS);
  r.fill([[131, 80.6], [143, 80], [143.2, 86.4], [131.2, 87]], c.chairL);
  for (const y of [82, 83.8]) r.fill([[132.6, y + 0.2], [141.4, y - 0.2], [141.4, y + 0.4], [132.6, y + 0.8]], c.ebony);

  // The front beds.
  r.fill([[-8, 93], [40, 92], [86, 94], [126, 93], [168, 94], [168, 108], [-8, 108]], c.soil);
  const hy: [number, number][] = [[c.blu, c.bluL], [c.pink, c.pinkL], [c.wigS, c.chairL]];
  for (let k = 0; k < 9; k++) teleHyacinth(r, f, 54 + k * 5.2, 95 + (k % 2) * 1.4, 13 - (k > 6 ? 3 : 0), ...hy[k % 3]);
  for (let k = 0; k < 8; k++) teleTulip(r, f, 3 + k * 6.2, 99 + (k % 2), 12 + (k % 3), k % 3 === 2 ? c.yel : c.red, k % 3 === 2 ? c.yelL : c.redL);
  for (let k = 0; k < 9; k++) teleTulip(r, f, 104 + k * 6.4, 102 + (k % 2), 8 + (k % 3), k % 3 === 0 ? c.pink : c.yel, k % 3 === 0 ? c.pinkL : c.yelL);
}

// ---------------------------------------------------------------------------
// 100. Recuerdos de la Alhambra: the Court of the Lions at sunset, Tárrega playing beside the fountain
// ---------------------------------------------------------------------------

const alhC = palette({
  sky0: "#4a3c78",
  sky1: "#8a4c84",
  sky2: "#d8707c",
  sky3: "#f4a468",
  sky4: "#ffd890",
  cyp: "#26402e",
  cypL: "#48643a",
  roof: "#a84c34",
  roofL: "#d87848",
  dome: "#2c7c74",
  domeL: "#58b098",
  domeY: "#e0a840",
  stucco: "#e8b880",
  stuccoL: "#ffe0ac",
  stuccoS: "#b47858",
  shade: "#5c2c40",
  shadeL: "#8c4444",
  lamp: "#ffe08c",
  marble: "#f4e8d8",
  marbleS: "#b89ca4",
  marbleD: "#80687c",
  floor0: "#b87454",
  floor1: "#cc8c60",
  floor2: "#e0a870",
  water: "#4c88a8",
  waterL: "#a8dce4",
  spray: "#f4ffff",
  frame0: "#2c1a30",
  frame1: "#40263c",
  frameL: "#744048",
  rim: "#eca058",
  tileB: "#2c5c98",
  tileG: "#3c8c6c",
  tileY: "#e4b04c",
  suit: "#1e1c2a",
  suitL: "#3c3a50",
  shirt: "#fff4e4",
  skin: "#e0a47c",
  skinS: "#b07454",
  hair: "#2c2024",
  beard: "#54443e",
  beardL: "#8c7868",
  gtr: "#d8843c",
  gtrL: "#f8b45c",
  gtrS: "#7c3c20",
  ebony: "#1c1216",
  rose: "#cc2c40",
  roseL: "#f0605c",
});
const alhFloorC = fracture(1000, [[alhC.c.floor0, alhC.c.floor1], [alhC.c.floor1, alhC.c.floor2], [alhC.c.floor1, alhC.c.floor0]], 4, [-8, 60, 168, 108]);

/** The scalloped arch we look through, `grow` art pixels wider than its opening. */
function alhArch(grow: number): Pt[] {
  const pts: Pt[] = [[9 - grow, 108], [9 - grow, 44]];
  for (let i = 0; i <= 156; i++) {
    const a = Math.PI + (i / 156) * Math.PI;
    const lobe = 0.93 + 0.07 * Math.abs(Math.sin(((i / 156) * Math.PI * 13)));
    pts.push([80 + Math.cos(a) * (71 + grow) * lobe, 44 + Math.sin(a) * (40 + grow) * lobe]);
  }
  pts.push([151 + grow, 44], [151 + grow, 108]);
  return pts;
}

/** One bay of the arcade: a pointed, stilted arch on slim white columns, a lamp glowing inside. */
function alhBay(r: Raster, f: Frame, x: number, w: number, top: number, foot: number, lamp: boolean) {
  const { c } = alhC;
  const spring = top + w * 0.62;
  const arch: Pt[] = [[x - w / 2 + 1, foot]];
  for (let i = 0; i <= 12; i++) {
    const u = -1 + i / 6;
    arch.push([x + u * (w / 2 - 1), spring - (spring - top) * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 1.7))]);
  }
  arch.push([x + w / 2 - 1, foot]);
  r.fill(arch, c.shade, c.shadeL, 5);
  if (lamp) {
    const g = wave(f, 0.9, x) * 0.2;
    r.fill(ellipse(x, spring + 4.4, 2.5 + g, 2.9 + g), c.roofL);
    r.fill([[x, spring + 2], [x + 1.3, spring + 4.2], [x, spring + 6.6], [x - 1.3, spring + 4.2]], c.lamp);
  }
}

function alhColumn(r: Raster, x: number, top: number, foot: number) {
  const { c } = alhC;
  r.fill(rect(x - 0.7, top, 1.4, foot - top), c.marble);
  r.fill([[x - 1.7, top - 1.6], [x + 1.7, top - 1.6], [x + 0.9, top + 1], [x - 0.9, top + 1]], c.stuccoL);
  r.fill(rect(x - 1.3, foot - 1, 2.6, 1.3), c.marbleS);
}

/** A stone lion seen from the front, squat and square-headed like the real ones. */
function alhLionFront(r: Raster, x: number, y: number, k: number) {
  const { c } = alhC;
  const at = (pts: Pt[]) => place(pts, x, y, 0, k);
  r.fill(at([[-4, -9], [4, -9], [4.4, -1], [-4.4, -1]]), c.marbleS);
  for (const s of [-1, 1]) {
    r.fill(at([[s * 1.3, -7], [s * 4, -7], [s * 3.9, 0], [s * 4.3, 1.4], [s * 1, 1.4], [s * 1.5, 0]]), c.marble);
    r.fill(at(ellipse(s * 3.7, -14, 1.5, 1.6)), c.marble);
  }
  r.fill(at(ellipse(0, -10.2, 5.2, 5.1)), c.marbleD);
  r.fill(at([[-2.9, -14], [2.9, -14], [3.4, -10.6], [2.2, -6.8], [-2.2, -6.8], [-3.4, -10.6]]), c.marble);
  for (const s of [-1, 1]) r.fill(at(ellipse(s * 1.8, -11.4, 0.75, 0.75)), c.marbleD);
  r.fill(at([[-1, -10.4], [1, -10.4], [0.6, -9.2], [-0.6, -9.2]]), c.marbleD);
  r.fill(at(ellipse(0, -7.9, 1, 0.75)), c.marbleD);
}

/** A stone lion in profile, facing `d`. */
function alhLionSide(r: Raster, x: number, y: number, k: number, d: 1 | -1) {
  const { c } = alhC;
  const at = (pts: Pt[]) => pts.map(([a, b]): Pt => [x + a * d * k, y + b * k]);
  r.fill(at([[-8, -9], [-5, -10.4], [2, -10], [3, -4], [-7.4, -3.6]]), c.marbleS);
  r.fill(at([[-8, -8], [-4.6, -8], [-4.4, -3], [-5.4, 0], [-4, 1.4], [-8, 1.4], [-7.6, -3]]), c.marbleS);
  r.fill(at([[0, -9], [3.8, -9], [3.4, 0], [5, 1.4], [0.8, 1.4], [1, -3]]), c.marble);
  r.fill(at([[-7, -9.6], [-4, -10.4], [1, -10.2], [0, -8.4], [-6, -8]]), c.marble);
  r.fill(at(ellipse(2, -10.4, 4, 4.9)), c.marbleD);
  r.fill(at([[2.2, -14.4], [5.6, -14], [6.4, -11.6], [8, -10.6], [8, -8.4], [5.4, -7.2], [2.8, -8]]), c.marble);
  r.fill(at(ellipse(2.4, -14.8, 1.3, 1.5)), c.marble);
  r.fill(at(ellipse(5.3, -11.8, 0.65, 0.65)), c.marbleD);
  r.fill(at([[6, -9.4], [8, -9.5], [8, -8.9], [6, -8.7]]), c.marbleD);
}

function alhGuitar(r: Raster, f: Frame, x: number, y: number, angle: number, k: number) {
  const { c } = alhC;
  const at = (pts: Pt[]) => place(pts, x, y, angle, k);
  // Along +x runs the neck. Half outline of the body: [along, half width].
  const side: Pt[] = [[-13, 0.6], [-12.7, 3.6], [-11.3, 6.5], [-8.8, 8.2], [-6, 8.5], [-3.4, 7.5], [-1.4, 6], [0.6, 5.4], [2.6, 5.7], [4.6, 6.5], [6.8, 6.5], [8.5, 5.2], [9.5, 3], [9.8, 0.6]];
  const body = (s: number): Pt[] => [...side.map(([a, w]): Pt => [-1 + (a + 1) * s, w * s]), ...[...side].reverse().map(([a, w]): Pt => [-1 + (a + 1) * s, -w * s])];
  r.fill(at(body(1.07)), c.gtrS);
  r.fill(at(body(0.94)), c.gtr);
  r.fill(at([[-11, -4], [-7.4, -7], [-3, -5.6], [1, -4.4], [6, -5.2], [7.6, -2], [1, -1.6], [-8, 1]]), c.gtrL, c.gtr, 4);
  r.fill(at(ellipse(3, 0, 2.9, 2.9)), c.gtrS);
  r.fill(at(ellipse(3, 0, 2.1, 2.1)), c.ebony);
  r.fill(at([[-7.4, -3.4], [-6, -3.4], [-6, 3.4], [-7.4, 3.4]]), c.gtrS);
  r.fill(at([[3.8, -1.3], [26, -1], [26, 1], [3.8, 1.3]]), c.ebony);
  for (let i = 0; i < 6; i++) r.fill(at([[11 + i * 2.6, -1.1], [11.4 + i * 2.6, -1.1], [11.4 + i * 2.6, 1.1], [11 + i * 2.6, 1.1]]), c.beardL);
  r.fill(at([[25.8, -1.3], [32, -1.9], [32.4, 0], [32, 1.9], [25.8, 1.3]]), c.gtrS);
  for (const a of [27.6, 29.4, 31.2]) for (const s of [-1, 1]) r.fill(at([[a - 0.4, s * 1.5], [a + 0.4, s * 1.5], [a + 0.4, s * 2.9], [a - 0.4, s * 2.9]]), c.stuccoL);
  // The strings; the treble ones shiver with the tremolo.
  const q = wave(f, 9) * 0.12;
  for (const s of [-0.7, 0, 0.7]) r.fill(at([[-6.6, s * 1.6 - 0.13 + q], [26, s - 0.1], [26, s + 0.1], [-6.6, s * 1.6 + 0.13 + q]]), c.stuccoL);
}

function renderAlhambraC(r: Raster, f: Frame) {
  const { c } = alhC;
  // Sunset, deepening upwards.
  r.fill(rect(-8, -8, 176, 50), c.sky0);
  const bands: [number, number, number][] = [[c.sky0, c.sky1, 4], [c.sky0, c.sky1, 9], [c.sky1, c.sky2, 4], [c.sky1, c.sky2, 9], [c.sky2, c.sky3, 4], [c.sky2, c.sky3, 9], [c.sky3, c.sky4, 4], [c.sky3, c.sky4, 9]];
  bands.forEach(([a, b, l], i) => r.fill([[-8, 4 + i * 3.7], [168, 2.4 + i * 3.7], [168, 8 + i * 3.7], [-8, 8 + i * 3.7]], a, b, l));
  r.fill(ellipse(104, 32, 20, 13), c.sky4, c.sky3, 5);
  for (const [x, y, w] of [[38, 15, 15], [108, 11, 17], [128, 20, 12]]) {
    const s = x + wave(f, 0.1, x) * 1.8;
    r.fill([[s - w, y + 0.8], [s - w * 0.3, y - 1.2], [s + w * 0.5, y - 0.6], [s + w, y + 0.4], [s + w * 0.2, y + 1.6]], y > 12 ? c.sky3 : c.sky2);
  }
  // Cypresses over the roofs.
  for (const [x, top, w] of [[24, 15, 3.6], [31, 20, 3], [97, 17, 3.3], [134, 14, 3.8], [127, 21, 3]]) {
    const s = wave(f, 0.5, x) * 0.5;
    r.fill([[x - w * 0.8, 34], [x - w, 28], [x - w * 0.5 + s * 0.4, top + 6], [x + s, top], [x + w * 0.5 + s * 0.4, top + 6], [x + w, 28], [x + w * 0.8, 34]], c.cyp);
    r.fill([[x + w * 0.1, 34], [x + s * 0.5, top + 5], [x + w * 0.5 + s * 0.4, top + 7], [x + w * 0.9, 28], [x + w * 0.7, 34]], c.cypL);
  }

  // The gallery round the court.
  r.fill([[-8, 35], [0, 30], [160, 30], [168, 35]], c.roof);
  for (let x = 1; x < 160; x += 4) r.fill([[x, 30.4], [x + 1.6, 30.4], [x + 1.8, 35], [x - 0.4, 35]], c.roofL);
  r.fill(rect(-8, 34.6, 176, 1.2), c.frameL);
  r.fill(rect(-8, 35.6, 176, 27), c.stucco, c.stuccoL, 4);
  for (let x = 2; x < 160; x += 5) r.fill([[x, 36.6], [x + 1.7, 38.3], [x, 40], [x - 1.7, 38.3]], c.stuccoS);
  const bays = [15, 25, 35, 93, 103, 113, 123, 133, 143];
  bays.forEach((x, i) => alhBay(r, f, x, 10, 42, 63, i % 2 === 1));
  for (const x of [10, 20, 30, 40, 88, 98, 108, 118, 128, 138, 148]) alhColumn(r, x, 48.4, 62.6);

  // The pavilion stepping out, under the tiled dome it wore in Tárrega's day.
  const dome: Pt[] = [[49, 25]];
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI + (i / 20) * Math.PI;
    dome.push([64 + Math.cos(a) * 14.6, 24 + Math.sin(a) * 13]);
  }
  dome.push([79, 25]);
  r.fill(dome, c.dome, c.domeL, 3);
  r.fill([[64, 11.4], [70, 12.6], [75, 16.6], [77.8, 24], [71, 24], [69, 16]], c.domeL);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 7 - j; i++) {
    const x = 64 + (i - (6 - j) / 2) * 4;
    const y = 22.4 - j * 3;
    r.fill([[x, y - 1.2], [x + 1.1, y], [x, y + 1.2], [x - 1.1, y]], c.domeY);
  }
  r.fill(rect(63.5, 7, 1, 5), c.domeY);
  r.fill(ellipse(64, 8.4, 1.2, 1.2), c.domeY);
  r.fill([[46, 28], [49, 24.4], [79, 24.4], [82, 28]], c.roof);
  for (let x = 50; x < 79; x += 3.6) r.fill([[x, 24.6], [x + 1.4, 24.6], [x + 1.4, 28], [x - 0.3, 28]], c.roofL);
  r.fill(rect(45, 27.8, 38, 1.4), c.frameL);
  r.fill(rect(47, 29, 34, 35), c.stuccoL, c.stucco, 4);
  r.fill(rect(47, 29, 3, 35), c.stuccoS);
  for (let y = 31; y < 38; y += 3) for (let x = 52 + (y % 2) * 1.6; x < 80; x += 3.6) r.fill([[x, y - 1.1], [x + 1.3, y], [x, y + 1.1], [x - 1.3, y]], c.stuccoS);
  alhBay(r, f, 64, 14, 38.4, 64, true);
  alhBay(r, f, 52.6, 8.4, 41.6, 64, false);
  alhBay(r, f, 75.4, 8.4, 41.6, 64, false);
  for (const x of [48.4, 56.4, 57.8, 70.2, 71.6, 79.6]) alhColumn(r, x, 47.6, 64);

  // The court floor, with its channel of water running towards us.
  paintPlanes(r, alhFloorC, f);
  r.fill(rect(-8, 62.4, 176, 1.6), c.marbleS);
  r.tint([[88, 64], [140, 64], [120, 108], [10, 108]], { [c.floor0]: c.floor1, [c.floor1]: c.floor2, [c.floor2]: c.stucco }, 8);
  r.fill([[60, 90], [68, 90], [74, 108], [54, 108]], c.marble);
  r.fill([[61.6, 90], [66.4, 90], [70.6, 108], [57.4, 108]], c.water, c.waterL, 5);
  for (let k = 0; k < 4; k++) {
    const u = f.still ? k / 4 : (f.t * 0.12 + k / 4) % 1;
    const w = 1 + u * 4;
    r.fill(rect(64 - w / 2, 91 + u * 15, w, 0.7), c.spray);
  }

  // The fountain on its lions: a dark hollow under the bowl, so the pale stone stands out.
  r.fill(ellipse(64, 86.4, 33, 5), c.floor0);
  r.fill([[44, 64], [84, 64], [87, 78], [84, 86], [44, 86], [41, 78]], c.shade, c.marbleD, 4);
  r.fill([[59.6, 66], [68.4, 66], [70, 87], [58, 87]], c.marbleD);
  for (const [x, d] of [[43, -1], [85, 1]] as [number, 1 | -1][]) alhLionSide(r, x, 86, 1.12, d);
  for (const x of [55.6, 72.4]) alhLionFront(r, x, 88.4, 1.14);
  // The great twelve-sided bowl, its rim carved with a poem.
  r.fill([[36, 62], [92, 62], [89, 67], [80, 70.6], [48, 70.6], [39, 67]], c.marbleS);
  r.fill([[36, 61], [43, 65], [54, 67.2], [74, 67.2], [85, 65], [92, 61], [91.4, 64.6], [84, 68.2], [74, 70], [54, 70], [44, 68.2], [36.6, 64.6]], c.marble);
  for (let i = 0; i < 11; i++) {
    const x = 42 + i * 4.4;
    const y = 68.2 - ((x - 64) / 28) ** 2 * 3.2;
    r.fill([[x - 1.2, y - 0.5], [x + 1, y - 0.7], [x + 1.4, y + 0.3], [x - 0.8, y + 0.5]], c.marbleD);
  }
  r.fill(ellipse(64, 61, 28, 5), c.marble);
  r.fill(ellipse(64, 61, 25.6, 3.9), c.water, c.waterL, 6);
  for (const k of [0, 1]) {
    const u = f.still ? 0.4 + k * 0.4 : (f.t * 0.35 + k * 0.5) % 1;
    r.stroke(ellipse(64, 61, 5 + u * 18, 0.8 + u * 2.6), c.spray);
  }
  // The jet, and the drops falling back.
  const h = 46 + wave(f, 1.3) * 0.8;
  r.fill([[63, 61], [63.3, h], [64, h - 2], [64.7, h], [65, 61]], c.spray);
  for (let k = 0; k < 26; k++) {
    const u = f.still ? (k * 0.383) % 1 : (f.t * 0.75 + k * 0.383) % 1;
    const s = (k % 2 ? 1 : -1) * (0.45 + ((k * 7) % 10) / 13);
    const x = 64 + s * u * 11;
    const y = h - 1 + (u * u * 1.35 - u * 0.35) * (61 - h);
    r.fill([[x, y - 1.3], [x + 0.6, y], [x, y + 1], [x - 0.6, y]], k % 3 ? c.spray : c.waterL);
  }
  // Lions spout too.
  for (const [x, d] of [[34, -1], [94, 1]]) {
    for (let k = 0; k < 6; k++) {
      const u = f.still ? k / 6 : (f.t * 0.9 + k / 6) % 1;
      r.fill(ellipse(x + d * u * 4, 75.6 + u * u * 11, 0.6, 0.9), c.spray);
    }
  }

  // The gift: the manuscript and a rose on a tiled bench.
  r.fill([[13, 84], [41, 84], [44, 89], [12, 89]], c.marble);
  r.fill(rect(12, 89, 32, 12), c.marbleS);
  for (let i = 0; i < 8; i++) {
    const x = 12 + i * 4;
    r.fill(rect(x, 90.4, 4, 4.4), i % 2 ? c.tileB : c.tileG);
    r.fill(rect(x, 94.8, 4, 4.4), i % 2 ? c.tileG : c.tileB);
    for (const y of [92.6, 97]) r.fill([[x + 2, y - 1.5], [x + 3.3, y], [x + 2, y + 1.5], [x + 0.7, y]], i % 2 ? c.tileY : c.shirt);
  }
  r.fill([[15.4, 76], [32.6, 73.6], [36, 86.4], [18, 88]], c.marbleD);
  r.fill([[14.8, 75], [32, 72.6], [35.4, 85.4], [17.4, 87]], c.shirt);
  for (let j = 0; j < 3; j++) {
    const y = 77 + j * 3.3;
    const x = 17.2 + j * 0.8;
    for (const d of [0, 0.9]) r.fill([[x, y + d], [x + 15, y - 2 + d], [x + 15, y - 1.65 + d], [x, y + 0.35 + d]], c.beardL);
    for (let i = 0; i < 6; i++) r.fill(ellipse(x + 1.8 + i * 2.3, y + 0.5 - i * 0.3 - ((i + j) % 3) * 0.5, 0.62, 0.5), c.ebony);
  }
  r.fill([[35, 85.6], [41.6, 80.4], [42, 81], [35.6, 86.4]], c.cypL);
  r.fill([[37.4, 84], [37, 80.8], [39.4, 82.2]], c.cypL);
  r.fill(ellipse(42.6, 79.4, 2.7, 2.6), c.rose);
  r.fill([[40.6, 78.6], [42.6, 77.2], [44.6, 78.6], [43.4, 79.8], [41.8, 79.6]], c.roseL);

  // Tárrega, on a low stool, the guitar on his raised left knee.
  const b = wave(f, 0.7) * 0.3;
  r.fill(ellipse(120, 97.6, 25, 3), c.floor0);
  for (const x of [108, 127]) r.fill([[x, 80], [x + 2.4, 80], [x + 2, 97], [x + 0.4, 97]], c.gtrS);
  r.fill([[104, 77], [134, 77], [134, 81], [104, 81]], c.gtrS);
  // Footstool.
  r.fill([[131, 91], [145, 91], [146, 93], [130, 93]], c.roof);
  for (const x of [132, 142.4]) r.fill(rect(x, 93, 1.8, 5), c.gtrS);
  // Legs.
  r.fill([[106, 72], [118, 71], [117, 80], [112, 96], [105, 96], [106, 82]], c.suit);
  r.fill([[108, 77], [111, 77], [108.4, 96], [105.6, 96]], c.suitL);
  r.fill([[116, 71], [132, 67], [140, 69.4], [142, 90], [135, 90], [133, 78], [118, 81]], c.suit);
  r.fill([[133.4, 69], [138.6, 70], [140.6, 89], [138.4, 89], [136.4, 74]], c.suitL);
  r.fill([[104.6, 95], [112, 95], [112, 98.6], [99.6, 98.6], [100.4, 96.8]], c.ebony);
  r.fill([[135, 88.6], [142, 88.6], [147.6, 90.4], [147.6, 91.8], [134.8, 91.8]], c.ebony);
  // Coat, shirt and tie.
  r.fill([[111, 43 + b], [127, 43 + b], [133.4, 47 + b], [134, 60], [131, 78], [107, 78], [105, 60], [105.4, 47 + b]], c.suit);
  r.fill([[111, 43 + b], [106, 47 + b], [105.4, 58], [107.6, 76], [110.4, 76], [109.4, 56]], c.suitL);
  r.fill([[114.6, 42 + b], [123.4, 42 + b], [121, 62 + b], [117, 62 + b]], c.shirt);
  r.fill([[113.4, 43 + b], [115.6, 43 + b], [118, 62 + b], [114, 54 + b]], c.suitL);

  // Head: swept-back hair, round spectacles and the famous long beard.
  r.fill(ellipse(119, 30.4 + b, 7.7, 8.6), c.hair);
  r.fill([[112.6, 29 + b], [114, 26.4 + b], [119, 25 + b], [124, 26.4 + b], [125.4, 29 + b], [125, 37 + b], [121.6, 41 + b], [116.4, 41 + b], [113, 37 + b]], c.skin);
  r.fill([[121, 26 + b], [124, 26.4 + b], [125.4, 29 + b], [125, 37 + b], [122.4, 39 + b], [122.6, 31 + b]], c.skinS);
  r.fill([[111.4, 30 + b], [112.4, 24.4 + b], [117, 21.4 + b], [123, 22 + b], [126.6, 26 + b], [126.4, 31 + b], [124.6, 28.4 + b], [120, 26.4 + b], [115, 27 + b], [113.2, 30.4 + b]], c.hair);
  r.fill([[113.6, 25.4 + b], [117, 22.6 + b], [121, 22.8 + b], [117, 24.4 + b], [114.4, 27 + b]], c.beard);
  r.fill([[112.2, 33.4 + b], [114.6, 36 + b], [119, 35 + b], [123.4, 36 + b], [125.8, 33.4 + b], [126, 40 + b], [123.6, 47 + b], [119.4, 52.6 + b], [114.6, 47 + b], [112, 40 + b]], c.beard);
  r.fill([[113.4, 38 + b], [115.6, 38.8 + b], [117.4, 48 + b], [115, 45 + b]], c.beardL);
  r.fill([[118.2, 40.6 + b], [120, 40.6 + b], [120, 50 + b], [118.8, 49.4 + b]], c.beardL);
  r.fill([[114.4, 36.6 + b], [119, 35.2 + b], [123.6, 36.6 + b], [122.4, 38 + b], [119, 37 + b], [115.6, 38 + b]], c.beardL);
  r.fill([[117.4, 38 + b], [120.6, 38 + b], [119.8, 39 + b], [118.2, 39 + b]], c.skinS);
  r.fill([[118.4, 30.6 + b], [119.8, 30.6 + b], [120.4, 34.4 + b], [117.8, 34.4 + b]], c.skinS);
  for (const x of [115.9, 122.1]) {
    r.fill([[x - 1.8, x < 119 ? 29.3 + b : 28.3 + b], [x, 28 + b], [x + 1.8, x < 119 ? 28.3 + b : 29.3 + b], [x + 1.6, x < 119 ? 28.9 + b : 29.9 + b], [x, 28.7 + b], [x - 1.6, x < 119 ? 29.9 + b : 28.9 + b]], c.hair);
    r.fill(ellipse(x, 31.8 + b, 2.15, 2.05), c.domeY);
    r.fill(ellipse(x, 31.8 + b, 1.6, 1.5), c.skin);
    // His eyes are on the strings.
    r.fill([[x - 1.3, 31.7 + b], [x, 32.1 + b], [x + 1.3, 31.7 + b], [x + 0.8, 32.7 + b], [x, 33 + b], [x - 0.8, 32.7 + b]], c.ebony);
  }
  r.fill(rect(117.9, 31.3 + b, 2.2, 0.6), c.domeY);

  // The guitar, neck raised; then the arms that hold it.
  alhGuitar(r, f, 117, 67 + b * 0.5, -0.47, 1.07);
  r.fill([[105.4, 47 + b], [110, 46 + b], [109, 54 + b], [105.6, 58 + b], [112.4, 61.6 + b], [111, 65.4 + b], [101.6, 62.4 + b], [100.4, 58 + b]], c.suit);
  r.fill([[105.4, 47 + b], [107, 47 + b], [103.6, 58.4 + b], [110.4, 62.8 + b], [109.6, 64.8 + b], [101.6, 62.4 + b], [100.4, 58 + b]], c.suitL);
  r.fill([[111.4, 61.2 + b], [113.4, 62 + b], [112.2, 65.8 + b], [110.2, 65.2 + b]], c.shirt);
  r.fill([[113, 61.8 + b], [115.6, 62 + b], [117, 63.8 + b], [116.4, 66.2 + b], [114, 66.8 + b], [112, 65.8 + b]], c.skin);
  for (let i = 0; i < 3; i++) {
    // Ring, middle and index fingers taking turns: the tremolo itself.
    const q = wave(f, 7, -i * 2.1) * 0.5;
    r.fill([[113.8 + i * 1.1, 64.6 - i * 0.7 + b], [115.2 + i * 1.1, 64 - i * 0.7 + b], [116.6 + i * 1.1 + q, 68 - i * 0.6 + b], [115.6 + i * 1.1 + q, 68.4 - i * 0.6 + b]], i % 2 ? c.skinS : c.skin);
  }
  r.fill([[129, 46 + b], [133.4, 47 + b], [140.6, 58 + b], [139.6, 62 + b], [136, 62 + b], [135, 58.4 + b], [129, 54 + b]], c.suit);
  r.fill([[131.4, 47 + b], [133.4, 47 + b], [140.6, 58 + b], [139.8, 61 + b], [137.6, 57.6 + b]], c.suitL);
  r.fill([[135.6, 59.4 + b], [140.4, 60 + b], [140, 56.8 + b], [136.4, 56 + b]], c.shirt);
  r.fill([[135.6, 57 + b], [140.2, 57.4 + b], [140, 53.6 + b], [137.6, 52 + b], [134.8, 53.8 + b]], c.skin);
  for (let i = 0; i < 4; i++) r.fill([[134 + i * 1.5, 54.8 - i * 0.8 + b], [135.2 + i * 1.5, 54.2 - i * 0.8 + b], [136.2 + i * 1.5, 57 - i * 0.8 + b], [135 + i * 1.5, 57.6 - i * 0.8 + b]], i % 2 ? c.skinS : c.skin);

  // The arch in front of it all, dark against the light, its edge catching the sun.
  const hole = alhArch(0).reverse();
  r.fill([[-8, 108], [-8, -8], [168, -8], [168, 108], ...alhArch(2.6).reverse()], c.frame0, c.frame1, 6);
  r.fill([...alhArch(2.6), ...hole], c.rim, c.stucco, 4);
  // Carved stars in the spandrels and a dado of tiles.
  for (let y = 4; y < 40; y += 6) for (let x = 4; x < 160; x += 6) {
    const dx = (x - 80) / 77;
    const dy = (y - 44) / 46;
    if (dx * dx + dy * dy < 1.02) continue;
    r.fill([[x, y - 2], [x + 0.7, y - 0.7], [x + 2, y], [x + 0.7, y + 0.7], [x, y + 2], [x - 0.7, y + 0.7], [x - 2, y], [x - 0.7, y - 0.7]], c.frameL);
  }
  for (const x0 of [-2, 154.4]) for (let y = 62; y < 102; y += 4) for (let i = 0; i < 2; i++) {
    const x = x0 + i * 4;
    r.fill(rect(x, y, 3.7, 3.7), (i + y / 2) % 2 ? c.tileB : c.tileG);
    r.fill([[x + 1.85, y + 0.5], [x + 3.2, y + 1.85], [x + 1.85, y + 3.2], [x + 0.5, y + 1.85]], c.tileY);
  }
}

// ---------------------------------------------------------------------------

export const paintings: Painting[] = [
  {
    id: "gymnopedie",
    alt: "Black-figure dancers in profile moving round a terracotta vase frieze, with a portrait of Satie in a bowler hat beside it.",
    colors: gym.colors,
    motifs: { dancers: [60, 54, 20], frieze: [30, 24, 13], composer: [140, 52, 17] },
    render: renderGymnopedie,
    look: { light: { at: [36, -30], color: "#ffe0b0", strength: 0.8 }, subject: { colors: [gym.c.blk] } },
  },
  {
    id: "clair-de-lune",
    alt: "Moonlight over a park at night: a full moon, a fountain and two masked figures beside it.",
    colors: lune.colors,
    motifs: { moon: [124, 21, 13], fountain: [66, 58, 27] },
    render: renderClairDeLune,
    look: { light: { at: [124, 21], r: 10, color: "#eef0dc" }, subject: { colors: [lune.c.robe, lune.c.robe2, lune.c.mask] }, stars: 40 },
  },
  {
    id: "goldberg",
    alt: "A two-keyboard harpsichord with its lid raised, lit by a single candle at night.",
    colors: gold.colors,
    motifs: { harpsichord: [72, 38, 27], keyboards: [60, 56, 13], candle: [141, 44, 13] },
    render: renderGoldberg,
    look: { light: { at: [141, 40], r: 2, color: "#ffc46a", strength: 1.2 }, subject: { colors: [gold.c.wood, gold.c.woodLight, gold.c.lid] } },
  },
  {
    id: "gnossienne",
    alt: "Red, top-heavy columns with black capitals from the palace of Knossos, beside a stave of music with no bar lines.",
    colors: gno.colors,
    motifs: { columns: [48, 46, 27], stave: [128, 51, 17] },
    render: renderGnossienne,
    look: { light: { at: [150, -24], color: "#fff0d0", strength: 0.8 }, subject: { colors: [gno.c.red, gno.c.redDark] } },
  },
  {
    id: "nocturne",
    alt: "A grand piano in a dark room by a tall window, with the moon and Paris rooftops outside.",
    colors: noct.colors,
    motifs: { piano: [44, 54, 22], window: [118, 26, 17], rooftops: [118, 64, 14] },
    render: renderNocturne,
    look: { light: { at: [127, 17], r: 5, color: "#e4e8ff" }, subject: { colors: [noct.c.piano, noct.c.pianoLight] } },
  },
  {
    id: "cello-prelude",
    alt: "A cello and its bow lit by lamplight, beside an old printed score lying at a slant.",
    colors: cel.colors,
    motifs: { cello: [100, 56, 26], score: [35, 51, 22] },
    render: renderCello,
    look: { light: { at: [100, 14], color: "#ffcf80", strength: 1.1 }, subject: { colors: [cel.c.amber, cel.c.amberL, cel.c.dark] } },
  },
  {
    id: "traumerei",
    alt: "A child asleep under a patched quilt, a rocking horse, and stars and a crescent moon at the nursery window.",
    colors: tra.colors,
    motifs: { dreamer: [40, 66, 22], window: [122, 30, 22], horse: [128, 74, 16] },
    render: renderTraumerei,
    look: { light: { at: [131, 17], color: "#f0e8c0" }, subject: { colors: [tra.c.quilt, tra.c.quiltL, tra.c.pillow, tra.c.skin] } },
  },
  {
    id: "well-tempered",
    alt: "A keyboard beneath a rising and falling wave of notes, and a circle of twenty-four dots for every major and minor key.",
    colors: wtc.colors,
    motifs: { keyboard: [52, 73, 24], figure: [55, 42, 22], circle: [126, 38, 25] },
    render: renderWellTempered,
    look: { light: { at: [126, 38], color: "#f0c870", strength: 0.8 }, subject: { colors: [wtc.c.ivory] } },
  },
  {
    id: "morning-mood",
    alt: "The sun rising over desert dunes in violet and gold bands, a palm tree, and a flute in the foreground.",
    colors: mor.colors,
    motifs: { sun: [100, 56, 17], desert: [50, 82, 22], flute: [124, 88, 15] },
    render: renderMorning,
    look: { light: { at: [100, 58], r: 14, color: "#ffe6a8" }, subject: { colors: [mor.c.palm, mor.c.palmL] } },
  },
  {
    id: "mozart-salon",
    alt: "A Viennese salon: a fortepiano with music on its desk, a candelabrum, and Mozart's silhouette in a gilt oval.",
    colors: moz.colors,
    motifs: { fortepiano: [50, 64, 24], portrait: [124, 34, 20], candles: [79, 42, 10] },
    render: renderMozart,
    look: { light: { at: [79, 36], color: "#ffd27a", strength: 1.1 }, subject: { colors: [moz.c.wood, moz.c.woodL] } },
  },
  {
    id: "air",
    alt: "A violin in a shaft of light from a pointed stained-glass church window, its lowest string glowing gold.",
    colors: air.colors,
    motifs: { window: [40, 50, 26], violin: [116, 50, 24] },
    render: renderAir,
    look: { light: { at: [40, 30], color: "#f4e2b0" }, subject: { colors: [air.c.violin, air.c.violinL, air.c.violinD] } },
  },
  {
    id: "moonlight",
    alt: "A full moon over a mountain lake at night, its light broken into a path on the water, and a small boat.",
    colors: mln.colors,
    motifs: { moon: [118, 22, 13], lake: [118, 82, 18], boat: [50, 70, 12] },
    render: renderMoonlight,
    look: { light: { at: [118, 22], r: 9, color: "#eef0dc" }, water: { y: 62, ripple: [50, 72], path: true }, subject: { colors: [mln.c.boat] }, stars: 50 },
  },
  {
    id: "swan",
    alt: "A white swan gliding on a lake at dusk, ripples spreading behind it, reeds at either side.",
    colors: swn.colors,
    motifs: { swan: [76, 54, 24], reeds: [148, 66, 14] },
    render: renderSwan,
    look: { light: { at: [120, 36], color: "#f0c0c8", strength: 0.8 }, water: { y: 56, ripple: [76, 70] }, subject: { colors: [swn.c.swan, swn.c.swanS, swn.c.beak], above: 69 } },
  },
  {
    id: "gondola",
    alt: "A black gondola and its gondolier on a Venetian canal at dusk, between palazzi with arched windows.",
    colors: gon.colors,
    motifs: { gondola: [82, 72, 22], gondolier: [58, 54, 14], palazzi: [20, 38, 20] },
    render: renderGondola,
    look: { light: { at: [80, 40], color: "#ffc890", strength: 0.9 }, water: { y: 70, ripple: [82, 78], path: true }, subject: { colors: [gon.c.black], above: 80 } },
  },
  {
    id: "warsaw",
    alt: "A manuscript of music, a quill and a candle on a desk at night, with snow falling past the window.",
    colors: war.colors,
    motifs: { manuscript: [54, 76, 20], candle: [100, 56, 13], window: [129, 29, 22] },
    render: renderWarsaw,
    look: { light: { at: [100, 46], color: "#ffc46a", strength: 1.2 }, subject: { colors: [war.c.paper, war.c.quill] } },
  },
  {
    id: "new-world",
    alt: "A steamship crossing a dusky sea toward a far city on the horizon, the moon rising, with a cor anglais laid across the foreground.",
    colors: nwA.colors,
    motifs: { ship: [78, 62, 16], moon: [38, 20, 11], horn: [128, 80, 18] },
    render: renderNewWorldA,
    look: { light: { at: [38, 20], r: 7, color: "#f4e8c8" }, water: { y: 58, ripple: [78, 66], path: true }, subject: { colors: [nwA.c.hull, nwA.c.smoke], above: 66 }, stars: 48 },
  },
  {
    id: "moldau",
    alt: "A river rising from two springs in green hills and widening as it winds down past a castle on a rock.",
    colors: vltA.colors,
    motifs: { springs: [50, 32, 14], river: [70, 78, 20], castle: [132, 38, 18] },
    render: renderMoldauA,
    look: { light: { at: [20, -20], color: "#fff6e4", strength: 0.7 }, subject: { colors: [vltA.c.wall, vltA.c.roof] } },
  },
  {
    id: "moldau-hunt",
    alt: "A hunter on horseback blowing a brass horn in a dark pine forest by the river, a stag leaping away.",
    colors: vltHunt.colors,
    motifs: { hunter: [56, 72, 18], stag: [124, 72, 16] },
    render: renderMoldauHunt,
    look: { light: { at: [120, -10], color: "#e8f0c8", strength: 0.7 }, subject: { colors: [vltHunt.c.coat, vltHunt.c.brass, vltHunt.c.stag] } },
  },
  {
    id: "moldau-wedding",
    alt: "A village wedding on a riverside green: couples whirling in a polka under a garland, a fiddler on a barrel and a red-roofed cottage.",
    colors: vltWed.colors,
    motifs: { dancers: [74, 68, 26], fiddler: [24, 68, 12], cottage: [129, 38, 18] },
    render: renderMoldauWedding,
    look: { light: { at: [20, 10], color: "#ffd890", strength: 0.7 }, subject: { colors: [vltWed.c.red, vltWed.c.blue, vltWed.c.white] } },
  },
  {
    id: "moldau-nymphs",
    alt: "Night on the river: pale water nymphs dancing in a ring on silvery water under a full moon, castle ruins on the rocks.",
    colors: vltNym.colors,
    motifs: { nymphs: [70, 74, 30], moon: [118, 20, 12], ruins: [18, 30, 16] },
    render: renderMoldauNymphs,
    look: { light: { at: [118, 20], r: 8, color: "#e4e8ff" }, water: { y: 60, ripple: [70, 76], path: true }, subject: { colors: [vltNym.c.nymph, vltNym.c.veil], above: 90 }, stars: 50 },
  },
  {
    id: "moldau-rapids",
    alt: "White water crashing between dark rocks in a narrow gorge, spray flying.",
    colors: vltRap.colors,
    motifs: { rapids: [80, 76, 26] },
    render: renderMoldauRapids,
    look: { light: { at: [80, -30], color: "#e8f0f4", strength: 0.6 }, water: { y: 30, ripple: [80, 76] }, subject: { colors: [vltRap.c.rock] } },
  },
  {
    id: "moldau-vysehrad",
    alt: "The wide river at sunset flowing past Vyšehrad castle on its high rock, the spires of Prague in the haze.",
    colors: vltVys.colors,
    motifs: { castle: [132, 24, 22], river: [60, 76, 24], prague: [42, 44, 16] },
    render: renderMoldauVysehrad,
    look: { light: { at: [40, 46], color: "#ffd090" }, water: { y: 54, ripple: [60, 76], path: true }, subject: { colors: [vltVys.c.wall, vltVys.c.roof] } },
  },
  {
    id: "mountain-king",
    alt: "A troll king with a gold crown on a stone throne in a torchlit cave, trolls hopping toward him from both sides.",
    colors: mkA.colors,
    motifs: { king: [80, 46, 20], trolls: [32, 72, 18], torch: [132, 38, 12] },
    render: renderMountainKingA,
    look: { light: { at: [132, 34], color: "#ffb050", strength: 1.2 }, subject: { colors: [mkA.c.gold, mkA.c.goldD] } },
  },
  {
    id: "anitra",
    alt: "A dancer in swirling veils inside a striped desert tent by lamplight, a purse of gold coins spilling on a cushion.",
    colors: aniA.colors,
    motifs: { dancer: [82, 54, 20], lamp: [48, 20, 13], purse: [26, 80, 12] },
    render: renderAnitraA,
    look: { light: { at: [48, 20], color: "#ffc870", strength: 1.1 }, subject: { colors: [aniA.c.veil, aniA.c.veilD] } },
  },
  {
    id: "vienna-woods",
    alt: "A zither lying on a garden table at the edge of a sunlit beech wood, a bird singing on a branch above.",
    colors: vwA.colors,
    motifs: { zither: [70, 76, 22], bird: [102, 25, 12], woods: [30, 34, 22] },
    render: renderViennaWoodsA,
    look: { light: { at: [80, -20], color: "#fff0c0", strength: 0.8 }, subject: { colors: [vwA.c.zither, vwA.c.zitherD] } },
  },
  {
    id: "tchaikovsky-concerto",
    alt: "A concert grand with its lid raised on a curtained stage, four horns behind it and bursts of light rising from the keyboard.",
    colors: tcA.colors,
    motifs: { piano: [80, 60, 26], horns: [56, 30, 20], keys: [36, 56, 12] },
    render: renderTchaikovskyA,
    look: { light: { at: [80, -10], color: "#fff0c8" }, subject: { colors: [tcA.c.piano, tcA.c.pianoL] } },
  },
  {
    id: "rachmaninoff-adagio",
    alt: "A piano by an open window at dawn, birches and a still lake outside, a flute and a clarinet lying on the piano lid.",
    colors: rcA.colors,
    motifs: { window: [114, 36, 26], piano: [48, 68, 24], woodwinds: [52, 58, 14] },
    render: renderRachmaninoffA,
    look: { light: { at: [124, 48], color: "#fff2d0", strength: 0.9 }, subject: { colors: [rcA.c.piano, rcA.c.pianoL, rcA.c.silver] } },
  },
  {
    id: "great-gate",
    alt: "A great stone gate with a round arch and a dome shaped like a warrior's helmet, a bell tower beside it and a crowd passing beneath.",
    colors: ggA.colors,
    motifs: { gate: [66, 60, 26], dome: [66, 16, 14], bells: [129, 38, 12] },
    render: renderGreatGateA,
    look: { light: { at: [20, -20], color: "#fff6e4", strength: 0.7 }, subject: { colors: [ggA.c.gold, ggA.c.dome, ggA.c.domeL] } },
  },
  {
    id: "steppes",
    alt: "A caravan of laden camels crossing a wide, sunlit steppe, horsemen riding alongside.",
    colors: stpA.colors,
    motifs: { caravan: [80, 62, 24], riders: [60, 78, 18], steppe: [130, 30, 18] },
    render: renderSteppesA,
    look: { light: { at: [132, 26], r: 8, color: "#fff4d8", strength: 0.7 }, subject: { colors: [stpA.c.camel, stpA.c.camelL, stpA.c.pack] } },
  },
  {
    id: "danse-macabre",
    alt: "A hooded skeletal Death playing the fiddle in a moonlit graveyard while skeletons dance, a church clock at midnight behind.",
    colors: dmA.colors,
    motifs: { death: [74, 52, 18], skeletons: [34, 70, 18], clock: [138, 22, 12] },
    render: renderDanseMacabreA,
    look: { light: { at: [26, 18], color: "#e4e8ff" }, subject: { colors: [dmA.c.bone, dmA.c.boneS] }, stars: 40 },
  },
  {
    id: "jesu-joy",
    alt: "A church choir singing in a wooden gallery beneath silver organ pipes, a ribbon of notes flowing in threes above them, and a brass trumpet on the rail.",
    colors: jjB.colors,
    motifs: { choir: [54, 62, 22], triplets: [74, 44, 22], trumpet: [134, 84, 16] },
    render: renderJesuJoyB,
    look: { light: { at: [80, -20], color: "#ffe8c0", strength: 0.9 }, subject: { colors: [jjB.c.robe, jjB.c.robeL, jjB.c.collar] } },
  },
  {
    id: "badinerie",
    alt: "A boxwood baroque flute lying on a diagonal against blue planes, notes skipping off it, and a red jester's mask in the corner.",
    colors: badB.colors,
    motifs: { flute: [84, 62, 26], notes: [106, 26, 22], mask: [30, 26, 16] },
    render: renderBadinerieB,
    look: { none: "An abstract field of blue planes, with no room or sky for a light to sit in: it keeps the soft light from above." },
  },
  {
    id: "blacksmith",
    alt: "A dark forge: a hammer rising and falling on an anvil, a glowing hearth, and rain falling past the open door.",
    colors: bsB.colors,
    motifs: { anvil: [92, 72, 20], hearth: [136, 44, 18], rain: [24, 54, 20] },
    render: renderBlacksmithB,
    look: { light: { at: [136, 46], color: "#ff9a40", strength: 1.3 }, subject: { colors: [bsB.c.iron, bsB.c.ironL] } },
  },
  {
    id: "mandolin",
    alt: "A bowl-backed mandolin held at a tilt against a sunset over the Venice lagoon, with the bell tower of San Marco on the far shore.",
    colors: manB.colors,
    motifs: { mandolin: [106, 56, 28], venice: [28, 40, 20] },
    render: renderMandolinB,
    look: { light: { at: [40, 52], color: "#ffc070", strength: 0.9 }, water: { y: 60, ripple: [60, 80], path: true }, subject: { colors: [manB.c.body, manB.c.bodyL, manB.c.top] } },
  },
  {
    id: "spring",
    alt: "Birds wheeling over a green spring meadow with flowers, a winding stream, and a dark thundercloud with a flash of lightning.",
    colors: spgB.colors,
    motifs: { birds: [50, 24, 22], stream: [82, 80, 20], storm: [132, 26, 22] },
    render: renderSpringB,
    look: { light: { at: [10, -20], color: "#fff4d0", strength: 0.7 }, subject: { colors: [spgB.c.bird] } },
  },
  {
    id: "albinoni",
    alt: "An oboe lying on a table beside a stack of paper and a page of music, by an arched window over the Venice lagoon at dusk.",
    colors: albB.colors,
    motifs: { oboe: [98, 80, 24], paper: [38, 74, 20], window: [125, 34, 20] },
    render: renderAlbinoniB,
    look: { light: { at: [125, 40], color: "#f0b8a8" }, subject: { colors: [albB.c.oboe, albB.c.oboeL, albB.c.silver] } },
  },
  {
    id: "nachtmusik",
    alt: "Five string players in silhouette on a Viennese terrace at night, lit by a lantern, while a firework rocket climbs into the starry sky.",
    colors: nmB.colors,
    motifs: { players: [90, 66, 30], rocket: [128, 30, 18], lantern: [36, 38, 12] },
    render: renderNachtmusikB,
    look: { light: { at: [36, 38], color: "#ffcc66", strength: 1.1 }, subject: { colors: [nmB.c.sil] }, stars: 30 },
  },
  {
    id: "magic-flute",
    alt: "A theatre stage framed by red curtains, with three temples under a starry night and a crescent moon, and a golden flute floating over the boards.",
    colors: mfB.colors,
    motifs: { temples: [80, 48, 28], flute: [80, 80, 18], moon: [124, 18, 11] },
    render: renderMagicFluteB,
    look: { light: { at: [124, 18], color: "#e4e8ff" }, subject: { colors: [mfB.c.gilt, mfB.c.giltL] } },
  },
  {
    id: "pathetique",
    alt: "A boy copying music by lamplight at a library desk, a printed score propped before him and bookshelves behind.",
    colors: patB.colors,
    motifs: { copyist: [96, 54, 18], shelves: [130, 36, 26], score: [68, 54, 14] },
    render: renderPathetiqueB,
    look: { light: { at: [46, 50], r: 3, color: "#ffd27a", strength: 1.1 }, subject: { colors: [patB.c.paper, patB.c.skin] } },
  },
  {
    id: "fifth",
    alt: "A heavy wooden door with an iron knocker, four bars of short-short-short-long lighting in turn, and a yellowhammer singing on a bare branch.",
    colors: fifB.colors,
    motifs: { door: [30, 56, 24], motif: [86, 40, 22], bird: [136, 62, 13] },
    render: renderFifthB,
    look: { light: { at: [86, 40], color: "#ffb080", strength: 0.9 }, subject: { colors: [fifB.c.yellow] } },
  },
  {
    id: "pastoral",
    alt: "Green hills and a patchwork of fields under a pale sky, a brook winding down past a cottage and a tree, and birds wheeling overhead.",
    colors: pasC.colors,
    motifs: { brook: [86, 76, 16], cottage: [134, 48, 16], birds: [52, 22, 22] },
    render: renderPastoralC,
    look: { light: { at: [30, -20], color: "#fff4d8", strength: 0.6 }, subject: { colors: [pasC.c.wall, pasC.c.roof] } },
  },
  {
    id: "waltz",
    alt: "A couple turning in a dark ballroom beneath a swaying gilt chandelier, her pale gown swinging out over the parquet.",
    colors: walC.colors,
    motifs: { dancers: [84, 58, 22], chandelier: [80, 16, 17] },
    render: renderWaltzC,
    look: { light: { at: [80, 16], color: "#ffe0a0", strength: 1.1 }, subject: { colors: [walC.c.gown, walC.c.gownD] } },
  },
  {
    id: "ballade",
    alt: "A stone tower on a cliff above a stormy night sea, one window lit, lightning forking down and waves breaking on the rocks.",
    colors: balC.colors,
    motifs: { tower: [137, 40, 18], storm: [32, 28, 22], sea: [50, 82, 20] },
    render: renderBalladeC,
    look: { light: { at: [133, 40], color: "#ffc060" }, water: { y: 66, ripple: [50, 82], path: true }, subject: { colors: [balC.c.tower, balC.c.towerL] } },
  },
  {
    id: "wedding-march",
    alt: "A bride and groom beneath an arch of blossoming trees in a moonlit wood, two heralds' trumpets raised, fairies glimmering in the branches.",
    colors: wedC.colors,
    motifs: { couple: [80, 66, 16], trumpets: [80, 56, 40], fairies: [40, 28, 20] },
    render: renderWeddingC,
    look: { light: { at: [80, 14], r: 7, color: "#eef0dc" }, subject: { colors: [wedC.c.gown, wedC.c.gownS] }, stars: 30 },
  },
  {
    id: "italian",
    alt: "The Bay of Naples in bright sun: Vesuvius trailing smoke across the water, a sail, a town of terracotta roofs and dark cypresses.",
    colors: itaC.colors,
    motifs: { vesuvius: [100, 32, 22], bay: [60, 64, 18], town: [50, 88, 18] },
    render: renderItalianC,
    look: { light: { at: [28, 16], r: 8, color: "#fff4c8", strength: 0.7 }, water: { y: 48, ripple: [60, 64], path: true }, subject: { colors: [itaC.c.wall, itaC.c.wallL] } },
  },
  {
    id: "schubert-sonata",
    alt: "A lone figure in coat and hat walking away down an autumn road at dusk, a bare tree letting its last leaves fall.",
    colors: schC.colors,
    motifs: { wanderer: [112, 80, 14], tree: [30, 44, 26], sunset: [118, 58, 16] },
    render: renderSchubertC,
    look: { light: { at: [118, 64], color: "#ffb070" }, subject: { colors: [schC.c.coat, schC.c.hat] } },
  },
  {
    id: "intermezzo",
    alt: "Alpine peaks glowing in a summer evening above a river valley, and in front a sealed letter with a rose laid beside it.",
    colors: intC.colors,
    motifs: { mountains: [80, 28, 26], letter: [60, 88, 18], rose: [124, 82, 10] },
    render: renderIntermezzoC,
    look: { light: { at: [150, 10], color: "#ffc8a0", strength: 0.8 }, subject: { colors: [intC.c.paper, intC.c.rose] } },
  },
  {
    id: "foreign-lands",
    alt: "A turning globe on a brass stand beside an open picture book showing pyramids in the desert and a ship under sail.",
    colors: forC.colors,
    motifs: { globe: [123, 35, 25], book: [30, 80, 18], ship: [74, 80, 14] },
    render: renderForeignLandsC,
    look: { light: { at: [0, -10], color: "#fff0d0", strength: 0.8 }, subject: { colors: [forC.c.brass, forC.c.ocean, forC.c.oceanL] } },
  },
  {
    id: "roman-carnival",
    alt: "A carnival night in a Roman square: strings of coloured lanterns, fireworks over old stone arcades, and two dancers leaping with a tambourine.",
    colors: romC.colors,
    motifs: { dancers: [80, 62, 22], lanterns: [80, 28, 22], fireworks: [80, 10, 14] },
    render: renderRomanC,
    look: { light: { at: [80, 10], color: "#fff0c0", strength: 0.9 }, subject: { colors: [romC.c.skirt, romC.c.skirtL] } },
  },
  {
    id: "carmen",
    alt: "A sunlit bullring with whitewashed arches and a crowd, a toreador sweeping his red cape, a red rose and an open fan on the sand.",
    colors: carC.colors,
    motifs: { toreador: [60, 72, 18], rose: [122, 90, 12], bullring: [80, 46, 20] },
    render: renderCarmenC,
    look: { light: { at: [150, -20], color: "#fff4c8", strength: 0.6 }, subject: { colors: [carC.c.red, carC.c.redD] } },
  },
  {
    id: "grieg-concerto",
    alt: "A black grand piano with its lid raised on the rocky shore of a Norwegian fjord between snow-capped cliffs, a red cabin on the slope, and a timpani drum with its mallets rolling.",
    colors: griegConcertoC.colors,
    motifs: { timpani: [34, 82, 14], piano: [104, 72, 22], fjord: [80, 50, 20] },
    render: renderGriegConcertoC,
    look: { light: { at: [40, -20], color: "#f4f8ff", strength: 0.6 }, subject: { colors: [griegConcertoC.c.piano, griegConcertoC.c.pianoL] } },
  },
  {
    id: "overture-1812",
    alt: "A white cathedral under golden onion domes at night, a bell swinging in its tower, fireworks bursting overhead and a cannon firing a cloud of smoke.",
    colors: overture1812C.colors,
    motifs: { cathedral: [101, 50, 26], cannon: [30, 80, 18], bells: [140, 42, 10], fireworks: [74, 12, 16] },
    render: renderOverture1812C,
    look: { light: { at: [74, 12], color: "#ffd070", strength: 0.9 }, subject: { colors: [overture1812C.c.gold, overture1812C.c.goldD] }, stars: 30 },
  },
  {
    id: "romeo-juliet",
    alt: "Juliet in a pale gown leaning from a moonlit stone balcony hung with ivy and roses, Romeo in a cloak reaching up from the garden, and two crossed swords.",
    colors: romeoJulietC.colors,
    motifs: { balcony: [122, 44, 16], romeo: [64, 72, 16], swords: [26, 32, 16] },
    render: renderRomeoJulietC,
    look: { light: { at: [70, 16], r: 7, color: "#eef0dc" }, subject: { colors: [romeoJulietC.c.dress, romeoJulietC.c.cloak, romeoJulietC.c.cloakL] }, stars: 36 },
  },
  {
    id: "blue-danube",
    alt: "A blue river curving past green hills and a city of spires at dawn, a couple waltzing on a stone terrace, and an open fan with bars of music written on it.",
    colors: blueDanubeC.colors,
    motifs: { river: [70, 66, 20], dancers: [122, 76, 18], fan: [34, 88, 14] },
    render: renderBlueDanubeC,
    look: { light: { at: [124, 30], color: "#fff4d8", strength: 0.7 }, subject: { colors: [blueDanubeC.c.gown, blueDanubeC.c.gownL] } },
  },
  {
    id: "hebrides",
    alt: "The dark arch of Fingal’s Cave in cliffs of black basalt columns, waves rolling in from a grey sea, gulls wheeling and a small sailing boat on the swell.",
    colors: hebridesC.colors,
    motifs: { cave: [56, 48, 20], waves: [100, 84, 18], boat: [130, 58, 12] },
    render: renderHebridesC,
    look: { light: { at: [100, -20], color: "#eef2f4", strength: 0.6 }, water: { y: 62, ripple: [100, 84] }, subject: { colors: [hebridesC.c.boat, hebridesC.c.sail], above: 64 } },
  },
  {
    id: "orpheus",
    alt: "Four can-can dancers kicking high on a theatre stage between red velvet curtains, flames of the underworld leaping behind them, the clouds of Olympus above and a violin at the edge of the stage.",
    colors: orpheusC.colors,
    motifs: { dancers: [80, 62, 24], olympus: [80, 18, 16], violin: [24, 76, 12] },
    render: renderOrpheusC,
    look: { light: { at: [80, 80], color: "#ff9a40", strength: 1.1 }, subject: { colors: [orpheusC.c.skirt, orpheusC.c.frill] } },
  },
  {
    id: "anvil-chorus",
    alt: "A Gypsy camp in the mountains at dawn: two smiths in red headscarves swing their hammers onto anvils, sparks flying, beside a tent and a dying campfire.",
    colors: anvilC.colors,
    motifs: { anvils: [106, 74, 26], dawn: [118, 40, 14], camp: [30, 74, 18] },
    render: renderAnvilChorusC,
    look: { light: { at: [118, 44], color: "#ffd8a0", strength: 0.9 }, subject: { colors: [anvilC.c.red, anvilC.c.shirt] } },
  },
  {
    id: "libiamo",
    alt: "A red-walled salon at night under a gold chandelier: a woman in white and a man in black raise their glasses to each other above a supper table with a white camellia.",
    colors: libC.colors,
    motifs: { glasses: [79, 38, 12], chandelier: [80, 13, 14], violetta: [58, 58, 16], camellia: [132, 82, 9] },
    render: renderLibiamoC,
    look: { light: { at: [80, 13], color: "#ffe8b0" }, subject: { colors: [libC.c.gown, libC.c.gownS, libC.c.glass] } },
  },
  {
    id: "bridal-chorus",
    alt: "A torchlit stone hall: a bride in white with a long veil and a knight in silver armour with a swan on his shield walk toward a glowing arched doorway, bridesmaids following with torches.",
    colors: briC.colors,
    motifs: { bride: [72, 62, 16], chamber: [130, 52, 20], swan: [101, 62, 8], torches: [32, 60, 16] },
    render: renderBridalChorusC,
    look: { light: { at: [130, 50], color: "#ffd090", strength: 1.1 }, subject: { colors: [briC.c.white, briC.c.whiteS, briC.c.veil, briC.c.armour] } },
  },
  {
    id: "bumblebee",
    alt: "A bumblebee zigzagging over a blue sea, between an island city of golden domes, a white swan gliding on the water and a sailing ship heading home.",
    colors: bumC.colors,
    motifs: { bee: [80, 40, 16], swan: [34, 78, 12], ship: [130, 60, 18], city: [28, 42, 16] },
    render: renderBumblebeeC,
    look: { light: { at: [140, -20], color: "#fff8e0", strength: 0.6 }, water: { y: 56, ripple: [34, 80] }, subject: { colors: [bumC.c.white, bumC.c.wing, bumC.c.beak], above: 85 } },
  },
  {
    id: "surprise",
    alt: "A candlelit Georgian concert room: a man in a powdered wig dozes in a red chair beside a copper kettledrum, until the drumstick strikes and he starts awake.",
    colors: surC.colors,
    motifs: { drum: [112, 66, 20], listener: [38, 60, 16], tune: [79, 37, 10] },
    render: renderSurpriseC,
    look: { light: { at: [106, 4], color: "#ffe8b0", strength: 0.8 }, subject: { colors: [surC.c.copper, surC.c.copperL] } },
  },
  {
    id: "figaro",
    alt: "A sunny room in a Spanish palace: Figaro kneels measuring the tiled floor with a rod while Susanna, in a pale dress, tries on her wedding bonnet in a tall mirror, an orange tree outside the arched window.",
    colors: figC.colors,
    motifs: { figaro: [60, 70, 16], bonnet: [112, 34, 9], mirror: [137, 40, 16], window: [34, 34, 16] },
    render: renderFigaroC,
    look: { light: { at: [40, 20], r: 4, color: "#fff4c8", strength: 0.8 }, subject: { colors: [figC.c.dress, figC.c.bonnet] } },
  },
  {
    id: "valse-brillante",
    alt: "A moonlit stage framed by red velvet curtains: sylphs in long white tutus dance in a forest glade around a poet in a black tunic, footlights glowing below.",
    colors: valseBrillanteC.colors,
    motifs: { sylphs: [70, 70, 22], moon: [104, 20, 14], stage: [90, 92, 14] },
    render: renderValseBrillanteC,
    look: { light: { at: [104, 20], r: 8, color: "#e4e8ff" }, subject: { colors: [valseBrillanteC.c.white, valseBrillanteC.c.whiteS] } },
  },
  {
    id: "ocean-etude",
    alt: "A stormy sea of rolling waves, a great wave breaking on the left, a red-banded lighthouse on a rock, gulls, and sunlight breaking through the clouds.",
    colors: oceanEtudeC.colors,
    motifs: { waves: [36, 70, 26], lighthouse: [134, 34, 16], light: [104, 12, 14] },
    render: renderOceanEtudeC,
    look: { light: { at: [104, 8], r: 6, color: "#fff4d0", strength: 0.9 }, water: { y: 48, ripple: [80, 70], path: true }, subject: { colors: [oceanEtudeC.c.tower, oceanEtudeC.c.band], above: 60 } },
  },
  {
    id: "winter",
    alt: "A warm room on a winter night: a log fire in a stone fireplace, someone in a red armchair holding out their hands to it, and rain streaking past a snowy window.",
    colors: winterC.colors,
    motifs: { fire: [30, 64, 16], window: [126, 36, 22], chair: [72, 66, 16] },
    render: renderWinterC,
    look: { light: { at: [30, 64], color: "#ff9a40", strength: 1.2 }, subject: { colors: [winterC.c.chair, winterC.c.chairL, winterC.c.skin, winterC.c.shawl] } },
  },
  {
    id: "hungarian-dance",
    alt: "A village square at dusk under a string of lanterns: a violinist plays beside thatched cottages while a couple dances, her red skirt flaring.",
    colors: hungarianDanceC.colors,
    motifs: { violinist: [32, 70, 14], dancers: [94, 70, 20], lanterns: [80, 22, 18] },
    render: renderHungarianDanceC,
    look: { light: { at: [80, 22], color: "#ffd060" }, subject: { colors: [hungarianDanceC.c.red, hungarianDanceC.c.redD] } },
  },
  {
    id: "academic-festival",
    alt: "A university hall with a painted ceiling and tall arched windows: a diploma with a red seal on the dais, and a row of students in coloured caps raising their beer steins.",
    colors: academicFestivalC.colors,
    motifs: { students: [70, 84, 24], diploma: [137, 36, 16], hall: [40, 34, 22] },
    render: renderAcademicFestivalC,
    look: { light: { at: [40, 0], color: "#fff6e4", strength: 0.7 }, subject: { colors: [academicFestivalC.c.cap1, academicFestivalC.c.cap2, academicFestivalC.c.cap3] } },
  },
  {
    id: "italian-concerto",
    alt: "An Italian piazza under cypress hills: string players in the arches of a terracotta loggia, a lone violinist standing in the sun, and the two keyboards of a harpsichord along the front.",
    colors: italianConcertoC.colors,
    motifs: { orchestra: [44, 50, 22], soloist: [122, 60, 12], keyboards: [80, 92, 14] },
    render: renderItalianConcertoC,
    look: { light: { at: [140, -20], color: "#fff0c8", strength: 0.7 }, subject: { colors: [italianConcertoC.c.coat2] } },
  },
  {
    id: "partita-preludio",
    alt: "A wood-panelled room in Köthen: daylight through a window, a violin hanging on the wall, a manuscript of running notes on a stand, and the notes streaming off the page towards a guitar.",
    colors: partitaC.colors,
    motifs: { guitar: [42, 70, 18], violin: [54, 28, 14], manuscript: [113, 34, 18] },
    render: renderPartitaC,
    look: { light: { at: [26, 20], color: "#fff0d0", strength: 0.9 }, subject: { colors: [partitaC.c.wood, partitaC.c.woodL, partitaC.c.woodD] } },
  },
  {
    id: "schumann-concerto",
    alt: "A gilded concert hall lit by a chandelier: a woman in a green dress plays a grand piano with its lid raised, while an oboist sends four golden notes rising into the air.",
    colors: schConC.colors,
    motifs: { piano: [56, 56, 22], oboe: [116, 54, 16], hall: [80, 14, 16] },
    render: renderSchumannConcertoC,
    look: { light: { at: [80, 14], color: "#ffe8b0" }, subject: { colors: [schConC.c.dress, schConC.c.dressL] } },
  },
  {
    id: "rondo-capriccioso",
    alt: "A Paris stage between red curtains: a conductor on his podium raises his baton, a young violinist plays, and a ring of golden notes circles above them.",
    colors: rondoC.colors,
    motifs: { violinist: [102, 54, 18], conductor: [44, 52, 16], violin: [98, 46, 10] },
    render: renderRondoC,
    look: { light: { at: [80, -10], color: "#fff0c0" }, subject: { colors: [rondoC.c.violin, rondoC.c.white] } },
  },
  {
    id: "freischutz",
    alt: "The Wolf's Glen at midnight: a full moon over jagged rocks and dark pines, an owl with glowing eyes, a huntsman with a rifle, and a fire where seven glowing bullets circle.",
    colors: freiC.colors,
    motifs: { bullets: [80, 66, 18], huntsman: [36, 68, 16], forest: [20, 30, 18], moon: [126, 18, 12] },
    render: renderFreischutzC,
    look: { light: { at: [80, 74], color: "#ff9040", strength: 1.2 }, subject: { colors: [freiC.c.coat, freiC.c.skin] }, stars: 40 },
  },
  {
    id: "asturias",
    alt: "A whitewashed Andalusian courtyard at night with a Moorish horseshoe arch and blue tiles: a guitarist plays on a stool and a flamenco dancer turns in a red ruffled dress under a lantern.",
    colors: astC.colors,
    motifs: { guitar: [44, 68, 16], dancer: [116, 62, 22], arch: [80, 44, 22] },
    render: renderAsturiasC,
    look: { light: { at: [80, 26], color: "#ffd870", strength: 1.1 }, subject: { colors: [astC.c.red, astC.c.redL] } },
  },
  {
    id: "carnival-overture",
    alt: "A city of roofs and twin Gothic spires at dusk, strings of coloured lanterns over a square where dancers whirl in a ring, and a lone cloaked wanderer with a staff watching from the hill road.",
    colors: carnC.colors,
    motifs: { wanderer: [20, 68, 14], dancers: [104, 82, 22], city: [76, 30, 22] },
    render: renderCarnivalOvertureC,
    look: { light: { at: [140, 12], r: 5, color: "#f4ecd0", strength: 0.9 }, subject: { colors: [carnC.c.cloak] }, stars: 30 },
  },
  {
    id: "egmont",
    alt: "Count Egmont in armour and a white ruff, red cloak behind him, raising a white banner with the red cross of Burgundy before the stepped gables and belfry of a Flemish town at dawn.",
    colors: egmontC.colors,
    motifs: { egmont: [40, 68, 18], banner: [64, 28, 16], town: [120, 60, 24] },
    render: renderEgmontC,
    look: { light: { at: [130, 50], color: "#ffb880", strength: 0.9 }, subject: { colors: [egmontC.c.steel, egmontC.c.ruff] } },
  },
  {
    id: "bald-mountain",
    alt: "A bare black mountain at night with fires on its summit, a huge winged shadow with burning eyes rising over it, witches on broomsticks circling, and a small domed church at its foot.",
    colors: baldMountainC.colors,
    motifs: { chernobog: [66, 24, 22], witches: [26, 40, 14], church: [130, 74, 14] },
    render: renderBaldMountainC,
    look: { light: { at: [66, 42], color: "#ff7a30", strength: 1.1 }, subject: { colors: [baldMountainC.c.church, baldMountainC.c.churchS, baldMountainC.c.dome] }, stars: 30 },
  },
  {
    id: "william-tell",
    alt: "An Alpine meadow under snowy peaks, storm clouds and lightning on one side, cows grazing, a herdsman with a long alphorn, and a crossbow and an apple in the grass.",
    colors: williamTellC.colors,
    motifs: { mountains: [100, 36, 22], storm: [32, 12, 18], cows: [86, 76, 18], tell: [34, 86, 16] },
    render: renderWilliamTellC,
    look: { light: { at: [140, -20], color: "#fff8e8", strength: 0.6 }, subject: { colors: [williamTellC.c.apple] } },
  },
  {
    id: "hungarian-rhapsody",
    alt: "A lantern-lit Hungarian tavern with painted plates on the wall: a cimbalom player with flying hammers, a fiddler in an embroidered vest, and a couple whirling in a dance.",
    colors: hungarianRhapsodyC.colors,
    motifs: { cimbalom: [33, 62, 18], fiddler: [72, 64, 16], dancers: [128, 70, 18] },
    render: renderHungarianRhapsodyC,
    look: { light: { at: [80, 13], color: "#f8d27a", strength: 1.1 }, subject: { colors: [hungarianRhapsodyC.c.shirt, hungarianRhapsodyC.c.red] } },
  },
  {
    id: "te-deum",
    alt: "A domed Baroque church with columns and a gilded cross, blue banners with gold lilies, two trumpeters raising gold trumpets and a timpanist striking his drums.",
    colors: teDeumC.colors,
    motifs: { church: [80, 46, 26], trumpets: [26, 72, 18], timpani: [132, 76, 14] },
    render: renderTeDeumC,
    look: { light: { at: [20, -20], color: "#fff6e4", strength: 0.7 }, subject: { colors: [teDeumC.c.gold, teDeumC.c.goldD] } },
  },
  {
    id: "sarka",
    alt: "A warrior maiden with golden hair bound to a great oak, a hunting horn at her side, while an armoured knight rides up on a horse and spear tips glint among the rocks of a gorge.",
    colors: sarkaC.colors,
    motifs: { sarka: [52, 68, 16], ctirad: [90, 62, 20], maidens: [144, 34, 16] },
    render: renderSarkaC,
    look: { light: { at: [112, 52], color: "#f0c070", strength: 0.9 }, subject: { colors: [sarkaC.c.hair, sarkaC.c.dress, sarkaC.c.steel] } },
  },
  {
    id: "fur-elise",
    alt: "A Viennese fortepiano in a rose-walled room on an April evening, a candle and a handwritten album leaf on its music desk, a branch of blossom at the window and a woman's black silhouette in a gilt oval frame.",
    colors: furEliseC.colors,
    motifs: { piano: [38, 62, 24], leaf: [38, 43, 12], elise: [130, 32, 16] },
    render: renderFurEliseC,
    look: { light: { at: [61.5, 43], color: "#ffd070", strength: 1.1 }, subject: { colors: [furEliseC.c.paper, furEliseC.c.ivory] } },
  },
  {
    id: "toccata",
    alt: "A dark church organ loft: twelve silver pipes fanned out like a crest above the console, and beside it a handwritten copy of the score on a stand, lit by a single candle.",
    colors: toccataC.colors,
    motifs: { pipes: [60, 44, 30], manuscript: [128, 62, 18] },
    render: renderToccataC,
    look: { light: { at: [152, 65], color: "#ffd070", strength: 1.2 }, subject: { colors: [toccataC.c.pipe, toccataC.c.pipeL] } },
  },
  {
    id: "pachelbel-canon",
    alt: "A blue-grey room with a tall arched window: three violins side by side, each lit in turn, a cello for the bass, a sheet of music pinned to the wall and a gold wedding ring on a red cushion.",
    colors: canonC.colors,
    motifs: { violins: [80, 56, 26], bass: [26, 66, 18], score: [137, 29, 13], ring: [132, 78, 9] },
    render: renderCanonC,
    look: { light: { at: [26, 20], color: "#e8f0ff", strength: 0.9 }, subject: { colors: [canonC.c.vio, canonC.c.vioL, canonC.c.gold] } },
  },
  {
    id: "hallelujah",
    alt: "A concert hall in purple shadow: four rising ranks of singers, a pair of gold trumpets raised above them, an empty royal box with a crowned red seat, and a score with a quill.",
    colors: hallelujahC.colors,
    motifs: { choir: [80, 68, 32], trumpets: [80, 16, 24], throne: [21, 56, 18], score: [139, 80, 14] },
    render: renderHallelujahC,
    look: { light: { at: [80, -10], color: "#f4d878" }, subject: { colors: [hallelujahC.c.gold, hallelujahC.c.goldL] } },
  },
  {
    id: "water-music",
    alt: "The River Thames at dusk: the king's barge with a red canopy and a gold crown, and a second barge behind it carrying a row of musicians and a golden horn.",
    colors: waterMusicC.colors,
    motifs: { barge: [80, 66, 44], horn: [126, 56, 10], crown: [48, 42, 10] },
    render: renderWaterMusicC,
    look: { light: { at: [140, 46], color: "#ffb880", strength: 0.9 }, water: { y: 56, ripple: [80, 72], path: true }, subject: { colors: [waterMusicC.c.canopy, waterMusicC.c.canopyL, waterMusicC.c.gold, waterMusicC.c.hull, waterMusicC.c.hullL], above: 78 } },
  },
  {
    id: "ode-to-joy",
    alt: "A Viennese concert hall: Beethoven seen from behind on a podium, arms raised, a chorus on a gallery above, rows of applauding heads below and a blue banner ringed with twelve gold stars.",
    colors: odeC.colors,
    motifs: { composer: [80, 52, 24], choir: [80, 22, 26], score: [103, 67, 9], stars: [140, 30, 14] },
    render: renderOdeC,
    look: { light: { at: [80, -10], color: "#ffe8b0", strength: 0.9 }, subject: { colors: [odeC.c.hair] } },
  },
  {
    id: "sugar-plum",
    alt: "A Land of Sweets under a purple night sky: a celesta with glowing keys, two fountains throwing up drops of water, and the Sugar Plum Fairy in a pink tutu dancing on pointe.",
    colors: sugarPlumC.colors,
    motifs: { celesta: [24, 66, 20], fountain: [104, 62, 18], fairy: [70, 36, 16] },
    render: renderSugarPlumC,
    look: { light: { at: [70, 20], color: "#ffd8f0", strength: 0.9 }, subject: { colors: [sugarPlumC.c.tutu, sugarPlumC.c.pink] }, stars: 40 },
  },
  {
    id: "swan-lake",
    alt: "A white swan with a golden crown on a dark moonlit lake, a full moon and its glittering path behind her, and a ruined stone chapel among pines on the far shore.",
    colors: swanLakeC.colors,
    motifs: { moon: [124, 22, 14], swan: [72, 62, 26], lake: [96, 80, 22] },
    render: renderSwanLakeC,
    look: {
      light: { at: [124, 22], r: 11, color: "#ffedbe" },
      water: { y: 58, ripple: [76, 83], path: true },
      subject: { colors: [swanLakeC.c.swan, swanLakeC.c.swanS, swanLakeC.c.beak, swanLakeC.c.crown], above: 83.5 },
      stars: 56,
    },
  },
  {
    id: "slavonic-dance",
    alt: "A Bohemian village green at sunset: a white church with a red roof, a linden tree, a fiddler on a barrel and two couples in bright folk costume whirling in a dance.",
    colors: slavonicC.colors,
    motifs: { fiddle: [38, 56, 14], dancers: [82, 66, 24], village: [126, 40, 22] },
    render: renderSlavonicC,
    look: { light: { at: [60, 30], r: 9, color: "#ffe0a0", strength: 0.8 }, subject: { colors: [slavonicC.c.red, slavonicC.c.blue, slavonicC.c.white] } },
  },
  {
    id: "nimrod",
    alt: "Dawn over the Malvern Hills with the black silhouette of a hunter holding a bow and a hound beside him, a desk with an open music score and a candle, and a wreath of red poppies.",
    colors: nimrodC.colors,
    motifs: { hunter: [106, 24, 16], desk: [34, 60, 22], poppies: [128, 78, 18] },
    render: renderNimrodC,
    look: { light: { at: [60, 30], r: 8, color: "#f8e098", strength: 0.8 }, subject: { colors: [nimrodC.c.hunter] } },
  },
  {
    id: "scheherazade",
    alt: "A palace balcony under a crescent moon, with domes and minarets, a young prince and princess side by side, the Sultan watching from the shadows and a violin lying on a gold-trimmed rug.",
    colors: scheherazadeC.colors,
    motifs: { prince: [46, 62, 22], sultan: [142, 62, 18], violin: [92, 82, 14] },
    render: renderScheherazadeC,
    look: { light: { at: [18, 18], color: "#f2e4a8" }, subject: { colors: [scheherazadeC.c.prince, scheherazadeC.c.princess, scheherazadeC.c.veil] }, stars: 40 },
  },
  {
    id: "ave-maria",
    alt: "A moonlit Scottish loch: a woman in pale robes kneels in a rocky cave with a small light, and a castle with lit windows stands on the far shore.",
    colors: aveC.colors,
    motifs: { ellen: [28, 56, 14], cave: [28, 56, 22], castle: [136, 40, 18] },
    render: renderAveC,
    look: { light: { at: [104, 16], r: 6, color: "#e8e8f0" }, water: { y: 52, ripple: [80, 70], path: true }, subject: { colors: [aveC.c.robe, aveC.c.robeS] }, stars: 36 },
  },
  {
    id: "hungarian-dance-5",
    alt: "A lantern-lit Hungarian tavern: a fiddler bowing hard, a couple dancing a csárdás in a flare of red skirt, and a reproducing piano on the right with a perforated paper roll unwinding.",
    colors: hdFiveC.colors,
    motifs: { fiddler: [28, 54, 18], dancers: [86, 62, 22], roll: [136, 52, 14] },
    render: renderHdFiveC,
    look: { light: { at: [62, 18], color: "#f8d070", strength: 1.1 }, subject: { colors: [hdFiveC.c.red, hdFiveC.c.redL] } },
  },
  {
    id: "lullaby",
    alt: "A moonlit nursery: a baby asleep in a rocking wooden cradle under a pale quilt, a window of stars, a vase of red roses and an upright piano with the song open on its desk.",
    colors: lullC.colors,
    motifs: { cradle: [50, 72, 18], roses: [90, 44, 10], piano: [130, 56, 22], window: [32, 26, 20] },
    render: renderLullC,
    look: { light: { at: [42, 18], r: 5, color: "#e4e8ff" }, subject: { colors: [lullC.c.quilt, lullC.c.quiltL, lullC.c.sheet] } },
  },
  {
    id: "pavane",
    alt: "A hall of the Spanish court with a chequered floor: a little infanta in a wide lilac gown with a red ribbon in her hair stands before a gilt mirror and a velvet curtain, a brass horn on a stand at the right.",
    colors: pavC.colors,
    motifs: { infanta: [80, 56, 24], hall: [80, 84, 22], horn: [140, 66, 14] },
    render: renderPavaneC,
    look: { light: { at: [25.5, 74], color: "#ffd070" }, subject: { colors: [pavC.c.gown, pavC.c.gownL, pavC.c.lace] } },
  },
  {
    id: "jupiter",
    alt: "A starry night: the banded planet Jupiter with its red spot and four small moons, a ring of dancers on a village green and a church with lit windows.",
    colors: jupC.colors,
    motifs: { jupiter: [112, 30, 26], dancers: [52, 84, 22], church: [136, 62, 14] },
    render: renderJupiterC,
    look: { light: { at: [112, 30], r: 26, color: "#f4e4c0", strength: 0.8 }, subject: { colors: [jupC.c.dance, jupC.c.danceB, jupC.c.danceC] }, stars: 60 },
  },
  {
    id: "fantaisie-impromptu",
    alt: "A grand piano in a violet Paris salon, streams of golden sixteenth notes running over rolling triplets, a manuscript leaf on the desk and a rainbow over a clearing storm in the window.",
    colors: fantaisieC.colors,
    motifs: { score: [23, 40, 14], notes: [70, 58, 18], rainbow: [120, 38, 22], keys: [64, 80, 20] },
    render: renderFantaisieC,
    look: { light: { at: [118, 30], color: "#fff0d8", strength: 0.9 }, subject: { colors: [fantaisieC.c.note, fantaisieC.c.ivory] } },
  },
  {
    id: "raindrop",
    alt: "A stone monastery cell on Mallorca, rain running down an arched window, an upright piano with a score whose repeated notes light one by one, and a small lamp glowing on the sill.",
    colors: raindropC.colors,
    motifs: { rain: [122, 38, 22], piano: [36, 50, 22], note: [36, 34, 10], cell: [84, 70, 14] },
    render: renderRaindropC,
    look: { light: { at: [85, 62], color: "#f8d878" }, subject: { colors: [raindropC.c.paper, raindropC.c.ivory] } },
  },
  {
    id: "liebestraum",
    alt: "A tall window onto a starry night with a great pale moon and drawn curtains, a piano whose desk holds an open book of poems, and a red rose in a vase.",
    colors: liebestraumC.colors,
    motifs: { moon: [40, 26, 14], book: [112, 56, 14], piano: [112, 72, 22], rose: [136, 18, 8] },
    render: renderLiebestraumC,
    look: { light: { at: [40, 26], r: 11, color: "#f4ecc8" }, subject: { colors: [liebestraumC.c.rose, liebestraumC.c.roseL, liebestraumC.c.paper] } },
  },
  {
    id: "moscow-bells",
    alt: "A Kremlin-style brick bell tower with a clock and gold dome at snowy dusk, a great bronze bell swinging in a timber frame, and a small stack of silver coins on the snow.",
    colors: moscowC.colors,
    motifs: { tower: [48, 34, 22], bell: [124, 40, 20], coins: [26, 88, 12] },
    render: renderMoscowC,
    look: { light: { at: [150, 60], color: "#ffb080", strength: 0.9 }, subject: { colors: [moscowC.c.bell, moscowC.c.bellL, moscowC.c.gold] } },
  },
  {
    id: "arabesque",
    alt: "A pale green room with an arched window onto a morning sky, curling Art Nouveau vines growing in from both sides to frame it, and a piano below.",
    colors: arabesqueC.colors,
    motifs: { vine: [30, 40, 22], piano: [80, 78, 24], window: [104, 40, 20] },
    render: renderArabesqueC,
    look: { light: { at: [104, 40], color: "#fff8e8", strength: 0.8 }, subject: { colors: [arabesqueC.c.vine, arabesqueC.c.vineL, arabesqueC.c.bud] } },
  },
  {
    id: "concertino",
    alt: "A Paris recital hall in 1902: a young woman in a rose gown plays a silver flute, its melody curling away as a golden ribbon of notes round a glowing lamp, while the composer accompanies her at the piano and the music stands open before a window onto evening rooftops.",
    colors: concertinoC.colors,
    motifs: { flute: [84, 34, 20], melody: [38, 18, 22], piano: [36, 56, 23], score: [135, 54, 15] },
    render: renderConcertinoC,
    look: { light: { at: [33.5, 14], r: 6, color: "#ffe0a0" }, subject: { colors: [concertinoC.c.silver, concertinoC.c.gold, concertinoC.c.goldL] } },
  },
  {
    id: "thais",
    alt: "A room in ancient Alexandria at dawn: Thaïs, in a white robe, sits thinking on a couch with her chin on her hand and a grey cat asleep behind her, a bronze mirror set aside on a table, while a hooded monk waits on the terrace and the great lighthouse stands across the harbour.",
    colors: thaisC.colors,
    motifs: { thais: [64, 46, 24], mirror: [106, 68, 14], monk: [141, 60, 19], city: [126, 36, 18], cat: [40, 62, 14] },
    render: renderThaisC,
    look: { light: { at: [104, 50], color: "#ffd0a0" }, subject: { colors: [thaisC.c.robe, thaisC.c.robeL, thaisC.c.skin, thaisC.c.gold, thaisC.c.goldL] } },
  },
  {
    id: "telemann-garden",
    alt: "Telemann's garden outside Hamburg on a bright morning: a viola and its bow rest on a white garden chair among tulips and hyacinths, the composer in a white wig and plum coat waters his flowers, a case of exotic plants stands open, and a ship sails past the city's five church spires.",
    colors: teleC.colors,
    motifs: { viola: [97, 54, 25], telemann: [42, 50, 22], flowers: [62, 86, 18], crate: [137, 73, 17], city: [84, 28, 24] },
    render: renderTelemannC,
    look: { light: { at: [20, 14], r: 6, color: "#ffe6b0" }, subject: { colors: [teleC.c.vio, teleC.c.vioL, teleC.c.vioS] } },
  },
  {
    id: "alhambra",
    alt: "The Court of the Lions in the Alhambra at sunset, seen through a scalloped arch: a fountain plays above a ring of marble lions before a tile-domed pavilion and slender white columns, Francisco Tárrega, long-bearded and in spectacles, plays his guitar beside it, and a manuscript and a red rose lie on a tiled bench.",
    colors: alhC.colors,
    motifs: { guitar: [119, 65, 19], tarrega: [119, 36, 17], palace: [64, 32, 24], fountain: [64, 66, 25], gift: [29, 82, 15] },
    render: renderAlhambraC,
    look: { light: { at: [104, 27], color: "#ffcf90" }, subject: { colors: [alhC.c.gtr, alhC.c.gtrL, alhC.c.gtrS] } },
  },
];
