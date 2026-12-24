// A recording's loudness, measured ahead of time by scripts/envelopes.mjs and committed
// under public/envelopes/. The paintings read it at the music's position, so they follow
// the sound without the browser ever analysing the audio.

/** What the music is doing at a moment, each 0–1. */
export type Sound = {
  /** Overall level. */
  level: number;
  /** Low band, below about 200 Hz. */
  bass: number;
  /** High band, above about 3 kHz. */
  treb: number;
  /** How sharply a note has just begun. */
  onset: number;
};

export type Envelope = {
  /** The recording's exact length in seconds. */
  duration: number;
  /** Frames a second. */
  rate: number;
  /** Four bytes a frame: level, low band, high band, onset. */
  data: Uint8Array;
};

export const SILENCE: Sound = { level: 0, bass: 0, treb: 0, onset: 0 };

export function envelopeUrl(piece: string) {
  return `/envelopes/${piece}.json`;
}

/** Parse an envelope file, or null if it is not one. */
export function parseEnvelope(json: unknown): Envelope | null {
  const j = json as { v?: number; duration?: number; rate?: number; data?: string } | null;
  if (!j || j.v !== 1 || typeof j.data !== "string" || !(Number(j.rate) > 0) || !(Number(j.duration) > 0)) return null;
  try {
    const bin = atob(j.data);
    const data = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
    return { duration: Number(j.duration), rate: Number(j.rate), data };
  } catch {
    return null;
  }
}

/** The sound at `seconds`, interpolated between frames. Onsets are not interpolated, so a short one is not lost. */
export function soundAt(env: Envelope, seconds: number, out: Sound = { ...SILENCE }): Sound {
  const frames = env.data.length >> 2;
  if (!frames) return Object.assign(out, SILENCE);
  const x = Math.max(0, Math.min(frames - 1, seconds * env.rate - 0.5));
  const i = Math.floor(x);
  const j = Math.min(frames - 1, i + 1);
  const f = x - i;
  const d = env.data;
  const at = (k: number) => (d[i * 4 + k] * (1 - f) + d[j * 4 + k] * f) / 255;
  out.level = at(0);
  out.bass = at(1);
  out.treb = at(2);
  out.onset = d[Math.max(0, Math.min(frames - 1, Math.floor(seconds * env.rate))) * 4 + 3] / 255;
  return out;
}
