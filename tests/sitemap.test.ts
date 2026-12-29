import assert from "node:assert/strict";
import { test } from "node:test";
import sitemap from "../app/sitemap";
import { composerPath, piecePath, site } from "../lib/site";

test("the sitemap lists the front page, every piece and every composer with a piece, once each", () => {
  const listed = sitemap().map(({ url }) => url);
  const expected = new Set(["/", ...site.tracks.flatMap((t) => [piecePath(t), composerPath(t.composer)])].map((path) => site.url + path));
  assert.equal(new Set(listed).size, listed.length);
  assert.deepEqual(new Set(listed), expected);
  // Two composers must never share a page.
  const composers = new Set(site.tracks.map((t) => t.composer));
  assert.equal(new Set([...composers].map(composerPath)).size, composers.size);
});
