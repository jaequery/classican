"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { envelopeUrl, parseEnvelope, soundAt, type Envelope, type Sound } from "@/lib/envelope";
import { Painter, type Light } from "@/lib/painter";
import { ART_H, ART_W, paintings, type Frame, type PaintingId, type Spot } from "@/lib/paintings";
import { BAYER, PaintRaster, Raster } from "@/lib/raster";
import type { Beat, Fact } from "@/lib/site";

const FPS = 10;
const FADE = 2.5; // seconds for one painting to dissolve into the next
const LEAD = 8; // seconds of music before a piece's first fact
const DIM_IN = 1.4; // seconds for the light to gather on a motif, and to return
const TEXT_FROM = 1.4; // seconds into a fact's turn when its words appear…
const TEXT_TO = 13.4; // …and when they leave
const STORY_TO = 16; // story words stay a little longer
const AFTER_STORY = 6; // seconds after a story beat's words leave before facts resume
const DIM_MAX = 12; // of 16 pixels outside the pool take the darker twin: about 70% brightness
const SHADE = 0.6; // brightness of the darker twin
const FEATHER = 7; // art pixels over which the pool's edge softens
const ATTACK = 0.07; // seconds: the light never rises faster than this, so nothing flashes…
const RELEASE = 0.5; // …and falls back over about half a second
const MAX_PIXELS = 2.4e6; // drawing buffer cap for the painted canvas
const MIN_QUALITY = 0.35; // the lowest share of full resolution a slow device drops to
const SURROUND_W = 64; // the blurred surround is copied this small…
const SURROUND_H = 40;
const SURROUND_FPS = 4; // …and only a few times a second; CSS enlarges and blurs it
const SURROUND_GROW = 1.2; // how far past the window the surround reaches, so its blurred edge never shows
const PAD = 24; // space round the whole painting on wide screens, for its shadow; phones run edge to edge
// What the light rests at: with the music paused, with no envelope for the piece, and under reduced motion.
const PAUSED: Sound = { level: 0.12, bass: 0, treb: 0.08, onset: 0 };
const CALM: Sound = { level: 0.3, bass: 0.05, treb: 0.15, onset: 0 };
const STILL: Sound = { level: 0.35, bass: 0, treb: 0.2, onset: 0 };

const hexBytes = (colors: string[]) => {
  const out = new Uint8Array(colors.length * 3);
  colors.forEach((h, i) => {
    const n = parseInt(h.slice(1), 16);
    out.set([n >> 16, (n >> 8) & 255, n & 255], i * 3);
  });
  return out;
};

function toPixel(hex: string, k = 1) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round((n >> 16) * k);
  const g = Math.round(((n >> 8) & 0xff) * k);
  const b = Math.round((n & 0xff) * k);
  // ImageData is RGBA in memory; a little-endian Uint32 view reads it as ABGR.
  return (0xff << 24) | (b << 16) | (g << 8) | r;
}

type Props = {
  playing: boolean;
  /** The loaded piece's id: its envelope is fetched by it. */
  piece: string;
  painting: PaintingId;
  facts: Fact[];
  story?: Beat[];
  /** Seconds played into the piece, kept by the player. */
  clock: RefObject<number>;
  factSeconds: number;
  /** In the concert hall's gilt frame, cropped to fill it, rather than shown whole. */
  stage?: boolean;
};

/**
 * The current piece's painting, shown whole in the clear space between the update bar
 * and the player (beside an open side panel), on an enlarged, blurred and dimmed copy
 * of itself that fills the rest of the window, in brushwork and light that follow the
 * music: the loudness measured ahead of time (public/envelopes) is read at the audio
 * element's position, never from the audio itself. Without WebGL it falls back to the
 * plain pixel painting. While music plays, a fact about
 * the piece comes every `factSeconds`: the painting dims gently around the
 * thing the fact is about, the words sit beside that pool of light, then the
 * light returns. When the piece changes, its painting dissolves in. A piece
 * with a story follows it as the music plays: at each beat the painting
 * dissolves to that scene and the beat's words show, and facts wait their
 * turn around them. In the concert hall the painting is cropped to fill
 * its gilt frame instead, and pans so a lit motif stays in view. Under reduced motion
 * nothing drifts, fades or pans.
 */
export function Scene({ playing, piece: pieceName, painting, facts, story, clock, factSeconds, stage = false }: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const surroundRef = useRef<HTMLCanvasElement>(null);
  const refit = useRef<(() => void) | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  const envelope = useRef<{ piece: string; env: Envelope | null }>({ piece: "", env: null });
  const factRef = useRef<HTMLParagraphElement>(null);
  const props = useRef({ playing, painting, facts, story, factSeconds, stage });
  const [label, setLabel] = useState("");

  useEffect(() => {
    props.current = { playing, painting, facts, story, factSeconds, stage };
  }, [playing, painting, facts, story, factSeconds, stage]);

  // Only the loaded piece's envelope. A piece without one still plays, under a calm light.
  useEffect(() => {
    envelope.current = { piece: pieceName, env: null };
    const ctl = new AbortController();
    fetch(envelopeUrl(pieceName), { signal: ctl.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (envelope.current.piece === pieceName) envelope.current.env = parseEnvelope(json);
      })
      .catch(() => {});
    return () => ctl.abort();
  }, [pieceName]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const glCanvas = glRef.current;
    const factEl = factRef.current;
    const frameEl = frameRef.current;
    const surround = surroundRef.current;
    const ctx = canvas?.getContext("2d");
    const blurCtx = surround?.getContext("2d");
    if (!canvas || !glCanvas || !factEl || !frameEl || !ctx || !surround || !blurCtx) return;
    canvas.width = ART_W;
    canvas.height = ART_H;
    surround.width = SURROUND_W;
    surround.height = SURROUND_H;
    blurCtx.imageSmoothingQuality = "medium";

    const image = ctx.createImageData(ART_W, ART_H);
    const out = new Uint32Array(image.data.buffer);
    const from = new Raster(ART_W, ART_H);
    const to = new Raster(ART_W, ART_H);
    const luts = paintings.map((p) => ({
      lit: Uint32Array.from(p.colors, (h) => toPixel(h)),
      dim: Uint32Array.from(p.colors, (h) => toPixel(h, SHADE)),
    }));

    // The painted renderer, while WebGL lasts.
    let painter: Painter | null = null;
    let k = 5; // painted resolution: art pixels are drawn k×k
    let quality = 1; // share of full resolution; lowered on a device that can't keep up
    let paintFrom = new PaintRaster(ART_W, ART_H, k);
    let paintTo = new PaintRaster(ART_W, ART_H, k);
    const gpu = paintings.map((p) => {
      const subject = new Uint8Array(p.colors.length);
      for (const c of p.look?.subject?.colors ?? []) subject[c] = 128;
      return { colors: hexBytes(p.colors), subject };
    });
    const sound: Sound = { ...CALM };
    const heard: Sound = { ...PAUSED };
    let lift = 0; // eased toward `lifted`, so an onset never jumps the light
    let lifted = 0;
    let ripples: Light["ripples"] = [];
    let music = 0; // seconds into the recording, followed smoothly between the player's updates
    let frameAt = -1; // the envelope frame last read, to spot each new onset once
    let lastRipple = 0;
    let painted = -1; // scene time of the last painted raster
    let slow = 0; // seconds spent below 30 frames a second
    let quick = 0; // seconds spent comfortably above it
    let rasterMs = 0;
    const light: Light = { t: 0, level: 0, bass: 0, treb: 0, lift: 0, ripples, fade: 0, pool: null, dim: 0, view: [0, 0, 1, 1] };

    // Dissolve order: random 2×2 blocks, so the change reads as pixels, not a blur.
    const noise = new Float32Array(ART_W * ART_H);
    for (let y = 0; y < ART_H; y += 2) {
      for (let x = 0; x < ART_W; x += 2) {
        const v = Math.random();
        for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) noise[(y + dy) * ART_W + x + dx] = v;
      }
    }

    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const find = (id: PaintingId) => Math.max(0, paintings.findIndex((p) => p.id === id));
    let piece = props.current.painting; // the loaded piece's own painting
    let current = find(piece);
    let next = current;
    let arriving = false; // the dissolve under way brings in a new piece, not a scene of the same one
    let fade = -1; // seconds into a dissolve, or -1
    let sim = 30;
    let energy = props.current.playing ? 1 : 0.35;
    let fact = 0; // which of the piece's facts is next or showing
    let turn = -LEAD; // seconds into the current fact's turn; negative while waiting for the first
    let dim = 0; // 0 = full light, 1 = pool on the motif
    let beat = -1; // the story beat the music has reached, or -1
    let told = Infinity; // seconds into telling the current beat; Infinity once told
    let pool: Spot | null = null; // where the current words' light falls, if they name a motif
    let focus: Spot | null = null; // the pool while it is lit: on the stage the view pans to keep it on screen
    let words = false;
    const view = { s: 1, x: 0, y: 0, tx: 0, ty: 0 };
    let raf = 0;
    let last = 0;
    let since = 1; // seconds since the canvas was last redrawn
    let copied = -Infinity; // when the surround was last copied, in ms

    const announce = () => setLabel(`Background painting: ${paintings[current].alt}`);

    // Where the painting is shown, in the window: the whole screen, or the hall's stage.
    const box = { left: 0, top: 0, w: innerWidth, h: innerHeight };
    // In solo listening, the part of the window the whole painting is fitted into.
    const clear = { left: 0, top: 0, w: innerWidth, h: innerHeight };
    const fit = { x: 0, y: 0 };
    const bottomOf = (selector: string) => document.querySelector(selector)?.getBoundingClientRect().bottom ?? 0;
    const topOf = (selector: string) => document.querySelector(selector)?.getBoundingClientRect().top ?? innerHeight;
    /** Words stay below the update bar and the hall's programme… */
    const ceiling = () => Math.max(box.top, bottomOf(".update"), bottomOf(".hall-header"));
    /** …and above the player and the frame's lower edge, clear of the hall's crowd. */
    const floor = () => Math.min(box.top + box.h, topOf(".player"));
    /** …and left of the side panel while it is open beside the player (on narrow screens it is a bottom sheet). */
    const wall = () => {
      const panel = innerWidth > 720 ? document.querySelector(".drawer:not([hidden])")?.getBoundingClientRect() : null;
      return Math.min(box.left + box.w, panel && panel.width > 0 ? panel.left : innerWidth);
    };
    /** The clear area between the update bar, the player and an open side panel, in window pixels. */
    const measureClear = () => {
      const top = Math.max(box.top, bottomOf(".update"));
      const bottom = Math.max(top + 1, floor());
      const right = Math.max(box.left + 1, wall());
      return { left: box.left, top, w: right - box.left, h: bottom - top };
    };

    /** Pan so the lit motif sits in the clear space when the stage crops the painting; otherwise centre it. Shown whole, it stays put. */
    const aim = () => {
      if (!props.current.stage) {
        view.tx = fit.x;
        view.ty = fit.y;
        return;
      }
      const s = view.s;
      let fx = ART_W / 2;
      let fy = ART_H / 2;
      let cy = box.h / 2;
      if (focus) {
        [fx, fy] = focus;
        cy = Math.max((ceiling() + floor()) / 2 - box.top, 80);
      }
      view.tx = Math.min(0, Math.max(box.w - ART_W * s, box.w / 2 - fx * s));
      view.ty = Math.min(0, Math.max(box.h - ART_H * s, cy - fy * s));
    };

    const layout = () => {
      const r = frameEl.getBoundingClientRect();
      Object.assign(box, { left: r.left, top: r.top, w: Math.max(1, r.width), h: Math.max(1, r.height) });
      if (props.current.stage) view.s = Math.max(box.w / ART_W, box.h / ART_H);
      else {
        Object.assign(clear, measureClear());
        const pad = innerWidth > 720 ? PAD : 0;
        view.s = Math.max(0.01, Math.min((clear.w - 2 * pad) / ART_W, (clear.h - 2 * pad) / ART_H));
        fit.x = clear.left - box.left + (clear.w - ART_W * view.s) / 2;
        fit.y = clear.top - box.top + (clear.h - ART_H * view.s) / 2;
        // The surround covers the whole window, a little past it, centred.
        const g = Math.max(box.w / ART_W, box.h / ART_H) * SURROUND_GROW;
        surround.style.width = `${ART_W * g}px`;
        surround.style.height = `${ART_H * g}px`;
        surround.style.transform = `translate(${((box.w - ART_W * g) / 2).toFixed(1)}px, ${((box.h - ART_H * g) / 2).toFixed(1)}px)`;
      }
      for (const c of [canvas, glCanvas]) {
        c.style.width = `${ART_W * view.s}px`;
        c.style.height = `${ART_H * view.s}px`;
      }
      aim();
      view.x = view.tx;
      view.y = view.ty;
      place();
      sizePainter();
    };

    const place = () => {
      const t = `translate(${view.x.toFixed(1)}px, ${view.y.toFixed(1)}px)`;
      canvas.style.transform = t;
      glCanvas.style.transform = t;
    };

    /** The painted canvas at device resolution, capped, times `quality`. */
    const sizePainter = () => {
      if (!painter) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      let w = ART_W * view.s * dpr;
      let h = ART_H * view.s * dpr;
      const cap = Math.sqrt(Math.min(1, MAX_PIXELS / (w * h)));
      w *= cap * quality;
      h *= cap * quality;
      painter.resize(w, h);
    };

    const usePainter = (p: Painter | null) => {
      painter = p;
      glCanvas.hidden = !p;
      canvas.hidden = Boolean(p);
      if (p) {
        sizePainter();
        painted = -1;
      }
    };


    const show = (text: string, motif: string | undefined, eyebrow: string) => {
      pool = motif ? (paintings[current].motifs[motif] ?? null) : null;
      const words: Node[] = [document.createTextNode(text)];
      if (eyebrow) {
        const span = document.createElement("span");
        span.className = "fact-eyebrow";
        span.textContent = eyebrow;
        words.unshift(span);
      }
      factEl.replaceChildren(...words);
      factEl.classList.toggle("story", Boolean(eyebrow));
    };

    const telling = () => told <= STORY_TO + 0.5;

    /** Put up the words that are due: the story beat being told, else the next fact. */
    const showFact = () => {
      const { facts: list, story: beats } = props.current;
      const b = beats?.[beat];
      if (b && telling()) return show(b.text, b.motif, "The story");
      const f = list[fact % list.length];
      show(f?.text ?? "", f?.motif, "");
    };

    const setWords = (on: boolean) => {
      if (on === words) return;
      words = on;
      factEl.classList.toggle("on", on);
      factEl.setAttribute("aria-hidden", String(!on));
    };

    /** Beside the pool: right of it, else left, else above or below; always inside the frame's gutters, below the update bar or programme, above the player and clear of the wall label. */
    const placeFact = () => {
      const gutter = innerWidth < 600 ? 16 : 24;
      const left = Math.max(0, box.left) + gutter;
      const right = (props.current.stage ? Math.min(innerWidth, box.left + box.w) : wall()) - gutter;
      const top = ceiling() + gutter;
      const bottom = floor() - 12;
      const w = factEl.offsetWidth;
      const h = factEl.offsetHeight;
      let x = left;
      let y = top;
      if (pool) {
        const cx = box.left + view.x + pool[0] * view.s;
        const cy = box.top + view.y + pool[1] * view.s;
        const r = (pool[2] + FEATHER / 2) * view.s;
        const gap = 12;
        y = cy - h / 2;
        if (cx + r + gap + w <= right) x = cx + r + gap;
        else if (cx - r - gap - w >= left) x = cx - r - gap - w;
        else {
          x = cx - w / 2;
          y = cy - r - gap - h < top ? cy + r + gap : cy - r - gap - h;
        }
      }
      x = Math.max(left, Math.min(right - w, x));
      y = Math.max(top, Math.min(bottom - h, y));
      // Keep clear of the wall label: step below it, or beside it if there is no room below.
      const label = document.querySelector(".wall")?.getBoundingClientRect();
      if (label && x < label.right + 12 && x + w > label.left - 12 && y < label.bottom + 12 && y + h > label.top - 12) {
        if (label.bottom + 12 + h <= bottom) y = label.bottom + 12;
        else x = Math.max(gutter, label.left - 12 - w);
      }
      factEl.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    };

    /** Draw the painting(s) into the painted renderer's slots. */
    const paint = (f: Frame) => {
      if (!painter) return;
      const t0 = performance.now();
      for (const [slot, index, r] of [
        [0, current, paintFrom],
        [1, next, paintTo],
      ] as const) {
        if (slot === 1 && fade < 0) break;
        r.begin();
        paintings[index].render(r, f);
        painter.upload(slot, r, gpu[index].colors, gpu[index].subject, paintings[index].look);
      }
      rasterMs += (performance.now() - t0 - rasterMs) * 0.2;
      painted = f.t;
    };

    const glow = () => {
      if (!painter) return;
      const still = reduce.matches;
      if (painted < 0 || (!still && Math.abs(sim - painted) >= 1 / FPS)) paint({ t: sim, still });
      const s = still ? STILL : heard;
      light.t = still ? 30 : sim;
      light.level = s.level;
      light.bass = s.bass;
      light.treb = s.treb;
      light.lift = still ? 0 : lift;
      light.ripples = still ? [] : ripples;
      light.fade = fade < 0 ? 0 : fade / FADE;
      light.pool = dim > 0 && pool ? [pool[0], pool[1], pool[2]] : null;
      light.dim = dim;
      const w = ART_W * view.s;
      const h = ART_H * view.s;
      // The part of the painting in view: all of it when shown whole, the stage's crop otherwise.
      const x0 = Math.max(0, -view.x / w);
      const y0 = Math.max(0, -view.y / h);
      light.view = [x0, y0, Math.min(1, (box.w - view.x) / w) - x0, Math.min(1, (box.h - view.y) / h) - y0];
      painter.draw(light);
    };

    /** Copy the picture just drawn into the small surround, a few times a second (on every redraw when nothing moves). */
    const copySurround = () => {
      if (props.current.stage) return;
      const now = performance.now();
      if (!reduce.matches && now - copied < 1000 / SURROUND_FPS) return;
      copied = now;
      // Straight after drawing, so the WebGL canvas still holds its picture.
      blurCtx.drawImage(painter ? glCanvas : canvas, 0, 0, SURROUND_W, SURROUND_H);
    };

    const draw = () => {
      if (painter) glow();
      else drawPixels();
      copySurround();
    };

    const drawPixels = () => {
      const still = reduce.matches;
      const f: Frame = { t: sim, still };
      paintings[current].render(from, f);
      const a = luts[current];
      const b = luts[next];
      const p = fade < 0 ? 0 : fade / FADE;
      if (fade >= 0) paintings[next].render(to, f);
      const [px, py, pr] = pool ?? [0, 0, 0];
      for (let y = 0, i = 0; y < ART_H; y++) {
        for (let x = 0; x < ART_W; x++, i++) {
          const fromNext = fade >= 0 && noise[i] < p;
          const lut = fromNext ? b : a;
          const c = fromNext ? to.buf[i] : from.buf[i];
          let dark = false;
          if (dim > 0) {
            let level = DIM_MAX * dim;
            if (pool) level *= Math.max(0, Math.min(1, (Math.hypot(x + 0.5 - px, y + 0.5 - py) - pr) / FEATHER));
            dark = BAYER[(y & 3) * 4 + (x & 3)] < Math.round(level);
          }
          out[i] = dark ? lut.dim[c] : lut.lit[c];
        }
      }
      ctx.putImageData(image, 0, 0);
    };

    const step = (dt: number) => {
      const { playing, painting, story: beats, factSeconds } = props.current;
      const still = reduce.matches;

      // Follow the piece the player has loaded, and the beat of its story the music has reached.
      if (painting !== piece) {
        piece = painting;
        arriving = true;
        beat = -1;
        told = Infinity;
      }
      // Follow the clock in either direction, including a listener seeking backward.
      let reached = -1;
      if (beats) for (let i = 0; i < beats.length && beats[i].at <= (clock.current ?? 0); i++) reached = i;
      if (reached !== beat) {
        beat = reached;
        // A fact already on screen has been read; the next one comes after the story.
        if (turn >= TEXT_FROM) fact++;
        turn = -Infinity;
        told = 0;
        if (fade < 0) {
          dim = 0;
          setWords(false);
          showFact();
        }
      }
      const want = find(beats?.[beat]?.scene ?? piece);
      if (fade < 0 && want !== current) {
        pool = null;
        dim = 0;
        setWords(false);
        if (still) {
          current = next = want;
          if (arriving) {
            fact = 0;
            turn = -LEAD;
          }
          arriving = false;
          announce();
          showFact();
          since = 1; // redraw now
          painted = -1;
        } else {
          next = want;
          fade = 0;
          painted = -1;
        }
      }
      if (fade >= 0) {
        fade += dt;
        if (fade >= FADE) {
          fade = -1;
          current = next;
          painted = -1; // the painted renderer redraws slot 0 as the new painting
          if (arriving) {
            fact = 0;
            turn = -LEAD;
          }
          arriving = false;
          announce();
          showFact();
        }
      }

      // The story's words first, then one fact per turn; both only while music plays.
      const cycling = playing && fade < 0;
      const story = cycling && telling();
      if (cycling && telling()) {
        told += dt;
        if (!telling()) {
          turn = -AFTER_STORY;
          showFact();
        }
      } else if (cycling) {
        turn += dt;
        if (turn >= factSeconds) {
          turn = 0;
          fact++;
          showFact();
        }
      }
      const showing = cycling && turn >= 0;
      const lit = pool !== null && (story ? told < STORY_TO + 0.5 : showing && turn < TEXT_TO + 0.5);
      const target = lit ? 1 : 0;
      const before = dim;
      dim = still ? target : dim + Math.sign(target - dim) * Math.min(Math.abs(target - dim), dt / DIM_IN);
      if ((lit ? pool : null) !== focus) {
        focus = lit ? pool : null;
        aim();
      }

      const ease = still ? 1 : 1 - Math.exp(-dt / DIM_IN);
      view.x += (view.tx - view.x) * ease;
      view.y += (view.ty - view.y) * ease;
      place();

      setWords(story ? told >= TEXT_FROM && told < STORY_TO : showing && turn >= TEXT_FROM && turn < TEXT_TO);
      if (words) placeFact();

      energy += ((playing ? 1 : 0.35) - energy) * 0.03;
      sim += dt * energy;
      since += dt;
      listen(dt, playing);
      if (painter) {
        // The light moves every frame; a still painting only when the light on a motif or the picture changes.
        if (!still || dim !== before || since >= 1 || painted < 0) {
          draw();
          since = 0;
        }
        keepUp(dt);
      } else if (since >= 1 / FPS && (!still || dim !== before || since >= 1)) {
        // A still painting only needs redrawing when the light or the picture changes.
        draw();
        since = 0;
      }
    };

    /** Follow the music: read the envelope at the audio's position and ease the light toward it. */
    const listen = (dt: number, playing: boolean) => {
      const audio = document.querySelector<HTMLAudioElement>(".player audio");
      const on = playing && Boolean(audio && !audio.paused);
      const raw = audio ? audio.currentTime : (clock.current ?? 0);
      // The player's clock moves a few times a second; between reads, run on with the frame time.
      if (on) music += dt;
      const err = raw - music;
      const seeked = Math.abs(err) > 0.5;
      music = seeked ? raw : music + err * 0.3;

      const { env } = envelope.current;
      let target = PAUSED;
      if (on) target = env ? soundAt(env, music, sound) : CALM;
      const ease = (x: number, y: number) => x + (y - x) * (1 - Math.exp(-dt / (y > x ? ATTACK : RELEASE)));
      heard.level = ease(heard.level, target.level);
      heard.bass = ease(heard.bass, target.bass);
      heard.treb = ease(heard.treb, target.treb);

      // Each new onset starts a ripple from the subject (or lifts the light where there is no water).
      const frame = env && on ? Math.floor(music * env.rate) : -1;
      if (seeked || frame < frameAt) frameAt = frame;
      let hit = 0;
      if (frame > frameAt) {
        if (frame - frameAt <= 3) hit = target.onset;
        frameAt = frame;
      }
      const look = paintings[current].look;
      const origin = look?.water?.ripple;
      if (hit > 0.35 && sim - lastRipple > 0.25) {
        lastRipple = sim;
        if (origin) ripples.push({ x: origin[0], y: origin[1], age: 0, v: Math.min(1, hit) });
        else lifted = Math.max(lifted, hit * 0.35);
      }
      lifted *= Math.exp(-dt / 0.3);
      lift = ease(lift, lifted);
      for (const r of ripples) r.age += dt * 0.9;
      ripples = ripples.filter((r) => r.age < 4.5).slice(-8);
    };

    /** Hold 30 frames a second: draw fewer pixels when a device can't, and more again when it can. */
    const keepUp = (dt: number) => {
      if (!painter || reduce.matches || dt <= 0) return;
      slow = dt > 1 / 28 ? slow + dt : Math.max(0, slow - dt);
      quick = dt < 1 / 50 ? quick + dt : 0;
      if (slow > 2 && quality > MIN_QUALITY) {
        quality = Math.max(MIN_QUALITY, quality * 0.8);
        // Drawing the painting itself is the CPU's share: draw it a little coarser too.
        if (k > 4 && rasterMs > 20) {
          k = 4;
          paintFrom = new PaintRaster(ART_W, ART_H, k);
          paintTo = new PaintRaster(ART_W, ART_H, k);
          painted = -1;
        }
        sizePainter();
        slow = 0;
      } else if (quick > 6 && quality < 1) {
        quality = Math.min(1, quality * 1.15);
        sizePainter();
        quick = 0;
      }
    };

    const frame = (ms: number) => {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min((ms - last) / 1000, 0.25) : 0;
      last = ms;
      step(dt);
    };

    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const start = () => {
      stop();
      if (document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };

    const onVisibility = () => (document.hidden ? stop() : start());
    // If the GPU drops the context, show the pixel painting until it comes back.
    const onLost = (e: Event) => {
      e.preventDefault();
      usePainter(null);
      draw();
    };
    const onRestored = () => {
      usePainter(Painter.create(glCanvas));
      draw();
    };
    const onResize = () => {
      layout();
      copied = -Infinity;
      draw();
    };
    // Refit when the update bar is dismissed, the player changes height or a side panel opens or closes.
    let pending = 0;
    const onChange = () => {
      if (pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        if (props.current.stage) return;
        const r = frameEl.getBoundingClientRect();
        Object.assign(box, { left: r.left, top: r.top, w: Math.max(1, r.width), h: Math.max(1, r.height) });
        const c = measureClear();
        if (c.left !== clear.left || c.top !== clear.top || c.w !== clear.w || c.h !== clear.h) onResize();
      });
    };
    refit.current = onResize;

    announce();
    showFact();
    usePainter(Painter.create(glCanvas));
    layout();
    draw();
    start();
    glCanvas.addEventListener("webglcontextlost", onLost);
    glCanvas.addEventListener("webglcontextrestored", onRestored);
    document.addEventListener("visibilitychange", onVisibility);
    // The frame changes size with the window, and when the hall's stage opens or closes.
    const resized = new ResizeObserver(onResize);
    resized.observe(frameEl);
    // The hall's frame is centred, so a wider window can move it without changing its size.
    addEventListener("resize", onResize);
    const player = document.querySelector(".player");
    const moved = new ResizeObserver(onChange);
    if (player) moved.observe(player);
    const changed = new MutationObserver(onChange);
    changed.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    reduce.addEventListener("change", onResize);
    return () => {
      stop();
      painter?.dispose();
      glCanvas.removeEventListener("webglcontextlost", onLost);
      glCanvas.removeEventListener("webglcontextrestored", onRestored);
      document.removeEventListener("visibilitychange", onVisibility);
      resized.disconnect();
      removeEventListener("resize", onResize);
      moved.disconnect();
      changed.disconnect();
      cancelAnimationFrame(pending);
      refit.current = null;
      reduce.removeEventListener("change", onResize);
    };
  }, []);

  // Entering or leaving the hall switches between the stage's crop and the whole painting.
  useEffect(() => {
    refit.current?.();
  }, [stage]);

  return (
    <>
      <div ref={frameRef} className={stage ? "scene-frame stage" : "scene-frame"}>
        <canvas ref={surroundRef} className="scene-surround" aria-hidden="true" />
        <canvas ref={glRef} className="scene" role="img" aria-label={label} />
        <canvas ref={canvasRef} className="scene pixel" role="img" aria-label={label} hidden />
      </div>
      <p ref={factRef} className="fact" aria-hidden="true" />
    </>
  );
}
