import { createHash } from "node:crypto";
import { checkIn, isListenerId, leave, RateLimit } from "@/lib/hall";
import { db, fields, problem } from "@/lib/session";

// One tab sends a heartbeat about every 30 seconds; this leaves room for a household or an office behind one address.
const limit = new RateLimit(120, 60_000);

/** Hashed so even the in-memory limiter never holds an address itself. */
const caller = (request: Request) =>
  createHash("sha256")
    .update(request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown")
    .digest("hex");

/**
 * A listener in the hall checks in (`{ id }`) or leaves (`{ id, leave: "1" }`).
 * Answers with the server's clock, so every listener hears the same moment, and how
 * many are in the hall. If the count can't be had, `listeners` is null and the music carries on.
 */
export async function POST(request: Request) {
  const body = await fields(request);
  const id = body?.id;
  if (!isListenerId(id)) return problem(400, "Send a listener id.");
  if (!limit.allow(caller(request))) return problem(429, "Too many requests. Try again in a minute.");
  let listeners: number | null = null;
  try {
    listeners = body?.leave ? await leave(db, id) : await checkIn(db, id);
  } catch (err) {
    console.error("classican hall:", err instanceof Error ? err.message : err);
  }
  return Response.json({ now: Date.now(), listeners }, { headers: { "cache-control": "no-store" } });
}
