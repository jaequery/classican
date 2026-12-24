---
type: code
title: Overview
description: What classican is and how its parts fit together
resource:
  - app/page.tsx
  - components/Studio.tsx
  - lib/site.ts
---
classican is a single Next.js page that plays classical recordings one after another
behind an original painting of each piece. There is no other page and no search.

Main parts:
- Catalogue: `lib/site.ts` holds every piece, its composer, facts, story cards and
  which painting it shows. Adding a piece starts there.
- Player and screen: `components/Studio.tsx` owns what is playing and composes the
  player, the painting, the wall label and comments (see [[player]]).
- Paintings: drawn in code at 160×100 into a palette raster (see [[paintings]]),
  then turned into brushwork and light by a WebGL renderer that follows the
  music (see [[painted-renderer]]).
- Community: accounts, likes and comments in Postgres behind API routes
  (see [[community]]).
- Radio host (off by default): spoken commentary written and voiced by models on
  the Vercel AI Gateway (see [[player]]).

`app/page.tsx` renders the studio with the catalogue; everything else hangs off it.
