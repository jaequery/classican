// Tonight's concert: themed programmes played back to back on a fixed rotation,
// so everyone in the hall hears the same moment. Nothing here keeps state: the
// time alone says what is on, worked out from the exact recording lengths.

/** A themed programme for the hall: about 6 or 7 pieces, 30 to 60 minutes, by piece id (see `pieceId`). */
export type Programme = { title: string; pieces: string[] };

/** The rotation's first curtain, as milliseconds since 1970. Changing it moves every concert. */
export const CONCERT_EPOCH = Date.UTC(2026, 11, 24, 0, 0, 0);
/** Seconds of quiet between two pieces of one programme. */
export const PIECE_GAP = 8;
/** Seconds the curtain stays closed between programmes. */
export const INTERVAL = 30;

/** One piece's place on the rotation, in seconds from the start of the cycle. */
export type Slot = { programme: number; piece: number; id: string; start: number; length: number };
export type Timetable = { programmes: Programme[]; slots: Slot[]; cycle: number };

/**
 * Lay the programmes end to end: each opens with the curtain closed for `INTERVAL`
 * seconds, then plays its pieces with `PIECE_GAP` between them. Throws if a piece
 * has no known length, since the hall can't keep time without it.
 */
export function timetable(programmes: Programme[], durations: Record<string, number>): Timetable {
  const slots: Slot[] = [];
  let t = 0;
  programmes.forEach((p, programme) => {
    t += INTERVAL;
    p.pieces.forEach((id, piece) => {
      const length = durations[id];
      if (!(length > 0)) throw new Error(`No length for "${id}": run npm run envelopes.`);
      if (piece > 0) t += PIECE_GAP;
      slots.push({ programme, piece, id, start: t, length });
      t += length;
    });
  });
  if (!slots.length) throw new Error("The hall needs at least one programme.");
  return { programmes, slots, cycle: t };
}

/**
 * What the hall is doing at a moment. `playing`: `slot` is on, `offset` seconds in.
 * `pause`: the quiet between two pieces; `interval`: the curtain is closed before a programme.
 * In both, `slot` is the piece to come, starting in `startsIn` seconds.
 */
export type Moment =
  | { phase: "playing"; slot: Slot; offset: number; endsIn: number }
  | { phase: "pause" | "interval"; slot: Slot; startsIn: number };

/** The hall at `ms` milliseconds since 1970 (server-corrected time). The same `ms` always gives the same answer. */
export function momentAt(ms: number, table: Timetable): Moment {
  const { slots, cycle } = table;
  const into = (ms - CONCERT_EPOCH) / 1000;
  const pos = ((into % cycle) + cycle) % cycle;
  for (const slot of slots) {
    if (pos < slot.start) {
      const startsIn = slot.start - pos;
      return { phase: slot.piece === 0 ? "interval" : "pause", slot, startsIn };
    }
    if (pos < slot.start + slot.length) return { phase: "playing", slot, offset: pos - slot.start, endsIn: slot.start + slot.length - pos };
  }
  // Past the last note of the cycle: the first programme's curtain is next.
  const first = slots[0];
  return { phase: "interval", slot: first, startsIn: cycle - pos + first.start };
}

/** Minutes of music in a programme, with its pauses, rounded. */
export function programmeMinutes(p: Programme, durations: Record<string, number>) {
  const seconds = p.pieces.reduce((sum, id) => sum + (durations[id] ?? 0), 0) + PIECE_GAP * Math.max(0, p.pieces.length - 1);
  return Math.round(seconds / 60);
}
