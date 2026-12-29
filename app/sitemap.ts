import type { MetadataRoute } from "next";
// Relative, so the tests can load it.
import { composerPath, composersWithPieces, fullUrl, piecePath, site } from "../lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["/", ...site.tracks.map(piecePath), ...composersWithPieces.map(composerPath)];
  return paths.map((path) => ({ url: fullUrl(path) }));
}
