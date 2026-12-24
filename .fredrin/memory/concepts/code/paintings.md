---
type: code
title: Paintings
description: How each piece's picture is drawn in code, and what its look says about light
resource:
  - lib/paintings.ts
  - lib/raster.ts
---
Each entry in `paintings` (in `lib/paintings.ts`) has an `id`, `alt`, a palette
(`colors`, built by `palette`), `motifs` (spots a fact can point at), a `render`
function and a `look`.

`render` only calls `Raster` methods: `fill` (even-odd, optional ordered dither via
`BAYER`), `tint`, `dot`, `line`, `stroke`. Backgrounds are Cubist planes from
`fracture`, painted by `paintPlanes`, which moves corners with `drift`.

The same calls run twice: at 160×100 on a plain `Raster` (the pixel fallback) and at
5× on `PaintRaster`, which records which fill each pixel came from in `ids`.

`Look` says where the light is (`light` with its `at`, `color` and `strength`, and `r` only
for a whole, unhidden disc), where `water` starts, which palette colours are the
`subject`, the line above which `stars` twinkle, or in `none` why there is no light.
Every painting must have `light` or `none`; the contact sheet fails otherwise.

Shapes must hold up at 5×:
- Do not wrap moving positions in `Math.round` (rounding is only for dither levels).
- `ellipse` adds rim vertices on larger discs; a chain of discs needs many steps.
- `fracture` shares T-junction corners between neighbouring planes (`shareCorners`)
  so `drift` cannot open cracks.
- `r` on a crescent or half-set sun draws a full circular rim: leave it out.
