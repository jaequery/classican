import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { after, before, beforeEach, describe, test } from "node:test";
import { withSchema, type Db, type Row } from "../lib/db";
import { audience, checkIn, EXPIRE_SECONDS, isListenerId, leave, MAX_AUDIENCE, RateLimit } from "../lib/hall";

let pg: PGlite;
let store: Db;

before(() => {
  pg = new PGlite();
  store = withSchema(async (text, params) => (await pg.query<Row>(text, params)).rows);
});

beforeEach(() => store("TRUNCATE hall_listeners"));

after(() => pg.close());

const t0 = new Date("2026-12-24T20:00:00Z");
const later = (seconds: number) => new Date(t0.getTime() + seconds * 1000);

describe("the audience", () => {
  test("counts each listener once, however often they check in", async () => {
    const clara = randomUUID();
    const robert = randomUUID();
    assert.equal(await checkIn(store, clara, t0), 1);
    assert.equal(await checkIn(store, robert, later(5)), 2);
    assert.equal(await checkIn(store, clara, later(30)), 2);
    assert.equal(await checkIn(store, clara, later(60)), 2);
  });

  test("someone who leaves is gone at once", async () => {
    const clara = randomUUID();
    const robert = randomUUID();
    await checkIn(store, clara, t0);
    await checkIn(store, robert, t0);
    assert.equal(await leave(store, robert, later(1)), 1);
    assert.equal(await audience(store, later(1)), 1);
  });

  test("someone who stops checking in is gone within the expiry, and their row is deleted", async () => {
    const clara = randomUUID();
    const robert = randomUUID();
    await checkIn(store, clara, t0);
    await checkIn(store, robert, t0);
    // Clara keeps her heartbeat; Robert closed his laptop.
    for (let s = 30; s <= 60; s += 30) await checkIn(store, clara, later(s));
    assert.equal(await audience(store, later(EXPIRE_SECONDS - 1)), 2);
    assert.equal(await audience(store, later(EXPIRE_SECONDS)), 1);
    await checkIn(store, clara, later(EXPIRE_SECONDS + 1));
    const rows = await store("SELECT id FROM hall_listeners");
    assert.deepEqual(rows.map((r) => r.id), [clara]);
  });

  test("keeps only an id and a time", async () => {
    await checkIn(store, randomUUID(), t0);
    const columns = await store("SELECT column_name FROM information_schema.columns WHERE table_name = 'hall_listeners' ORDER BY column_name");
    assert.deepEqual(columns.map((c) => c.column_name), ["id", "seen_at"]);
  });

  test("a full hall seats no newcomers, but keeps those already in", async () => {
    await store(
      `INSERT INTO hall_listeners (id, seen_at) SELECT gen_random_uuid(), $1 FROM generate_series(1, $2)`,
      [t0.toISOString(), MAX_AUDIENCE - 1],
    );
    const last = randomUUID();
    assert.equal(await checkIn(store, last, t0), MAX_AUDIENCE);
    assert.equal(await checkIn(store, randomUUID(), later(1)), MAX_AUDIENCE);
    assert.equal(await checkIn(store, last, later(2)), MAX_AUDIENCE);
  });
});

describe("listener ids", () => {
  test("only random UUIDs are accepted", () => {
    assert.ok(isListenerId(randomUUID()));
    for (const bad of ["", "clara", "1; DROP TABLE hall_listeners", randomUUID().toUpperCase(), "00000000-0000-0000-0000-000000000000", 42, null, undefined]) {
      assert.equal(isListenerId(bad), false, String(bad));
    }
  });
});

describe("the rate limit", () => {
  test("allows up to its limit in a window, then waits for the next", () => {
    const limit = new RateLimit(3, 60_000);
    assert.deepEqual([1, 2, 3, 4].map(() => limit.allow("a", 1000)), [true, true, true, false]);
    assert.equal(limit.allow("b", 1000), true, "each caller has their own allowance");
    assert.equal(limit.allow("a", 61_000), true);
  });
});
