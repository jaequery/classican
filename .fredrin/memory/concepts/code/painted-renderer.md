---
type: code
title: Painted renderer
description: WebGL brushwork and light that follow the music, with a pixel fallback
resource:
  - lib/painter.ts
  - components/Scene.tsx
  - lib/envelope.ts
  - scripts/envelopes.mjs
  - scripts/contact-sheet/contact-sheet.mjs
  - scripts/contact-sheet/sheet.ts
---
`Painter` in `lib/painter.ts` runs three passes:
1. once, a relief map of brush strokes (`RELIEF`);
2. on each new picture, `SMOOTH` turns dither into paint by averaging each cell
   within one fill (alpha carries the fill id and the subject bit);
3. every frame, `LIGHT` adds glow, rays, rim light on the subject, water motion,
   ripples, stars, the dissolve between pictures, the pool of light round a motif
   and a vignette, driven by the `Light` values.

`components/Scene.tsx` draws the painting into a `PaintRaster`, uploads it with its
`look`, and feeds loudness from the recording's envelope. Without WebGL, or after a
lost context, it shows the plain pixel painting instead. In solo listening it fits the
whole painting between the update bar and the player (beside an open side panel) and
fills the rest of the window with a 64×40 copy, refreshed a few times a second and
blurred and dimmed by CSS; on the hall's stage it covers the stage and pans instead.

Envelopes are measured ahead of time: `scripts/envelopes.mjs` writes
the envelope files under public and `lib/durations.ts`; `lib/envelope.ts` reads them at
the audio's position. The browser never analyses the audio.

`scripts/contact-sheet/contact-sheet.mjs` (with playwright and esbuild under
TOOLS_DIR) renders every painting through the real renderer via `sheet.ts`, writes
`contact-sheet.jpg` and exits 1 if one is black, blown out, flat or unlit.
