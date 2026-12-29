import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { pieceId, pieceIndex, piecePath, site } from "../lib/site";

describe("piece links", () => {
  test("every piece has its own id, safe to put in an address", () => {
    const ids = site.tracks.map(pieceId);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  test("every id leads back to its piece", () => {
    site.tracks.forEach((track, i) => assert.equal(pieceIndex(pieceId(track)), i));
    assert.equal(piecePath(site.tracks[0]), "/piece/erik-satie-gymnopedie-no-1");
  });

  test("an unknown id leads nowhere", () => {
    for (const id of ["", "nobody-nothing", "erik-satie", "Erik-Satie-Gymnopedie-No-1", "constructor"]) assert.equal(pieceIndex(id), undefined);
  });
});
