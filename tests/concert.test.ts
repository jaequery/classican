import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { CONCERT_EPOCH, INTERVAL, momentAt, PIECE_GAP, programmeMinutes, timetable, type Programme } from "../lib/concert";
import { durations } from "../lib/durations";
import { pieceId, site } from "../lib/site";

const lengths = { a: 100, b: 50, c: 30 };
const programmes: Programme[] = [
  { title: "One", pieces: ["a", "b"] },
  { title: "Two", pieces: ["c"] },
];
const table = timetable(programmes, lengths);
const at = (seconds: number) => momentAt(CONCERT_EPOCH + seconds * 1000, table);

describe("the rotation", () => {
  test("lays each programme out after a closed curtain, with a pause between pieces", () => {
    assert.deepEqual(
      table.slots.map(({ id, start }) => [id, start]),
      [
        ["a", INTERVAL],
        ["b", INTERVAL + 100 + PIECE_GAP],
        ["c", INTERVAL + 100 + PIECE_GAP + 50 + INTERVAL],
      ],
    );
    assert.equal(table.cycle, 2 * INTERVAL + 100 + PIECE_GAP + 50 + 30);
  });

  test("opens on the curtain, then plays each piece from its start", () => {
    assert.deepEqual(at(0), { phase: "interval", slot: table.slots[0], startsIn: INTERVAL });
    const first = at(INTERVAL + 12.5);
    assert.equal(first.phase, "playing");
    assert.equal(first.slot.id, "a");
    assert.equal(first.phase === "playing" && first.offset, 12.5);
    assert.equal(first.phase === "playing" && first.endsIn, 87.5);
  });

  test("rests between two pieces, then closes the curtain between programmes", () => {
    const pause = at(INTERVAL + 100 + 3);
    assert.equal(pause.phase, "pause");
    assert.equal(pause.slot.id, "b");
    assert.equal(pause.phase === "pause" && pause.startsIn, PIECE_GAP - 3);
    const interval = at(INTERVAL + 100 + PIECE_GAP + 50 + 1);
    assert.equal(interval.phase, "interval");
    assert.equal(interval.slot.id, "c");
    assert.equal(interval.slot.programme, 1);
  });

  test("changes piece exactly on the boundary", () => {
    const end = INTERVAL + 100;
    assert.equal(at(end - 0.001).phase, "playing");
    assert.equal(at(end).phase, "pause");
    const next = INTERVAL + 100 + PIECE_GAP;
    const b = at(next);
    assert.equal(b.phase === "playing" && b.slot.id, "b");
    assert.equal(b.phase === "playing" && b.offset, 0);
  });

  test("goes round and round, and works before the first curtain too", () => {
    for (const s of [0, 17, INTERVAL + 40, 170.25]) {
      assert.deepEqual(at(s + table.cycle * 3), at(s));
      assert.deepEqual(at(s - table.cycle * 2), at(s));
    }
  });

  test("two listeners arriving at different times hear the same moment", () => {
    // Both ask at the same instant; one has been in the hall for an hour.
    const instant = CONCERT_EPOCH + 9_876_543;
    assert.deepEqual(momentAt(instant, timetable(programmes, lengths)), momentAt(instant, table));
    // And a second later, both are a second further on in the same piece.
    const one = momentAt(CONCERT_EPOCH + (INTERVAL + 40) * 1000, table);
    const two = momentAt(CONCERT_EPOCH + (INTERVAL + 41) * 1000, table);
    assert.ok(one.phase === "playing" && two.phase === "playing");
    assert.equal(two.offset - one.offset, 1);
  });

  test("refuses a piece with no known length", () => {
    assert.throws(() => timetable([{ title: "X", pieces: ["a", "missing"] }], lengths), /missing/);
  });
});

describe("the site's programmes", () => {
  const ids = new Set(site.tracks.map(pieceId));

  test("there are several, and every piece is in the playlist with an exact length", () => {
    assert.ok(site.programmes.length >= 3);
    for (const p of site.programmes) {
      for (const id of p.pieces) {
        assert.ok(ids.has(id), `${p.title}: "${id}" is not in the playlist`);
        assert.ok(durations[id] > 0, `${p.title}: "${id}" has no length`);
      }
    }
    assert.doesNotThrow(() => timetable(site.programmes, durations));
  });

  test("each has 6 or 7 pieces and runs 30 to 60 minutes, without repeating a piece", () => {
    for (const p of site.programmes) {
      assert.ok(p.pieces.length >= 6 && p.pieces.length <= 7, `${p.title} has ${p.pieces.length} pieces`);
      const minutes = programmeMinutes(p, durations);
      assert.ok(minutes >= 30 && minutes <= 60, `${p.title} runs ${minutes} minutes`);
      assert.equal(new Set(p.pieces).size, p.pieces.length, `${p.title} repeats a piece`);
    }
  });

  test("titles are all different", () => {
    const titles = site.programmes.map((p) => p.title);
    assert.equal(new Set(titles).size, titles.length);
  });
});
