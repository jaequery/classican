import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createListening, createPageViewFilter, LONG_LISTEN } from "../lib/analytics";

function setup() {
  const sent: unknown[][] = [];
  const listening = createListening((name, data) => void sent.push(data ? [name, data] : [name]));
  /** Play from one position to another, with an update every quarter second. */
  const play = (from: number, to: number, audible = true) => {
    for (let t = from; t <= to; t += 0.25) listening.at(t, audible);
  };
  return { sent, listening, play };
}

describe("listening events", () => {
  test("listen_start is sent once, with the first piece and where it was heard", () => {
    const { sent, listening } = setup();
    listening.playing("clair-de-lune", "hall");
    listening.playing("clair-de-lune", "hall");
    listening.playing("gymnopedie", "solo");
    assert.deepEqual(sent, [["listen_start", { piece: "clair-de-lune", place: "hall" }]]);
  });

  test("listen_10min is sent once, at ten minutes heard across pieces", () => {
    const { sent, listening, play } = setup();
    play(0, 400);
    listening.jump();
    play(0, LONG_LISTEN - 400 - 0.25);
    assert.deepEqual(sent, []);
    listening.at(LONG_LISTEN - 400, true);
    assert.deepEqual(sent, [["listen_10min"]]);
    play(LONG_LISTEN - 400, 2000);
    assert.equal(sent.length, 1);
  });

  test("pauses, stalls, seeks and silence do not count", () => {
    const { sent, listening, play } = setup();
    play(0, 300);
    for (let i = 0; i < 5000; i++) listening.at(300, true); // paused or stalled
    listening.jump(); // seek forward
    play(900, 1100);
    play(1100, 1900, false); // muted
    listening.jump(); // seek back
    play(0, 99.75); // 599.75 s heard so far
    assert.deepEqual(sent, []);
    listening.at(100, true);
    assert.deepEqual(sent, [["listen_10min"]]);
  });

  test("a recording that starts over without a jump never counts backwards", () => {
    const { sent, play } = setup();
    play(0, 500);
    play(0, 99.75);
    assert.deepEqual(sent, []);
    play(99.75, 100);
    assert.deepEqual(sent, [["listen_10min"]]);
  });
});

test("one page load lets one page view through, and every event", () => {
  const filter = createPageViewFilter();
  const view = { type: "pageview" as const, url: "https://classican.vercel.app/" };
  const event = { type: "event" as const, url: "https://classican.vercel.app/" };
  assert.equal(filter(event), event);
  assert.equal(filter(view), view);
  assert.equal(filter({ ...view, url: "https://classican.vercel.app/piece/x" }), null);
  assert.equal(filter(event), event);
});
