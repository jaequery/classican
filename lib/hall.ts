import type { Db } from "./db";

// Who is in the concert hall. Each browser tab in the hall makes up a random id
// and checks in every `HEARTBEAT_SECONDS`; a tab not heard from for
// `EXPIRE_SECONDS` has left. Only the id and the time are kept: no names,
// accounts or addresses. Rows that have expired are deleted as others check in.

export const HEARTBEAT_SECONDS = 30;
export const EXPIRE_SECONDS = 90;
/** The most listeners the hall will count, so a flood of made-up ids can't grow the table without end. */
export const MAX_AUDIENCE = 5000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** A listener id is a random (version 4) UUID, in lower case, as `crypto.randomUUID()` makes. */
export const isListenerId = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

const before = (at: Date, seconds: number) => new Date(at.getTime() - seconds * 1000).toISOString();

/** How many are in the hall at `at`. */
export async function audience(db: Db, at = new Date()) {
  const [row] = await db("SELECT count(*)::int AS n FROM hall_listeners WHERE seen_at > $1", [before(at, EXPIRE_SECONDS)]);
  return Number(row.n);
}

/** `id` is in the hall at `at`. Returns how many are there now, this listener included. */
export async function checkIn(db: Db, id: string, at = new Date()) {
  await db("DELETE FROM hall_listeners WHERE seen_at <= $1", [before(at, EXPIRE_SECONDS)]);
  const seen = at.toISOString();
  const [known] = await db("UPDATE hall_listeners SET seen_at = $2 WHERE id = $1 RETURNING id", [id, seen]);
  if (!known) {
    // A newcomer gets a seat while the hall has room.
    await db(
      `INSERT INTO hall_listeners (id, seen_at)
       SELECT $1, $2 WHERE (SELECT count(*) FROM hall_listeners) < $3
       ON CONFLICT (id) DO UPDATE SET seen_at = excluded.seen_at`,
      [id, seen, MAX_AUDIENCE],
    );
  }
  return audience(db, at);
}

/** `id` has left the hall. Returns how many are still there. */
export async function leave(db: Db, id: string, at = new Date()) {
  await db("DELETE FROM hall_listeners WHERE id = $1 OR seen_at <= $2", [id, before(at, EXPIRE_SECONDS)]);
  return audience(db, at);
}

/**
 * A fixed-window limit on requests per key, kept in memory only and forgotten after
 * the window. The hall's route keys it by a hash of the caller's address, which is never stored.
 */
export class RateLimit {
  private hits = new Map<string, { count: number; until: number }>();
  constructor(
    private readonly max: number,
    private readonly windowMs: number,
  ) {}

  /** True if `key` may make another request at `now`; counts it if so. */
  allow(key: string, now = Date.now()) {
    if (this.hits.size > 10_000) for (const [k, v] of this.hits) if (v.until <= now) this.hits.delete(k);
    const hit = this.hits.get(key);
    if (!hit || hit.until <= now) {
      this.hits.set(key, { count: 1, until: now + this.windowMs });
      return true;
    }
    if (hit.count >= this.max) return false;
    hit.count++;
    return true;
  }
}
