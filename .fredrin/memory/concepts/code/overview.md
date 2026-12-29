---
type: code
title: Overview
description: What classican is and how its parts fit together
resource:
  - app/page.tsx
  - app/piece/[id]/page.tsx
  - app/piece/[id]/card.png/route.ts
  - app/shareCard.tsx
  - lib/card.ts
  - components/Studio.tsx
  - lib/site.ts
---
classican is a single Next.js page that plays classical recordings one after another
behind an original painting of each piece. `/` opens on a random piece and
`/piece/<id>` on that one; both show the same studio. There is no search.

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
- Links: every piece page and its share card (`card.png`, 1200×630) is made at build
  time from `pieceId`, so renaming a piece breaks links to it. `lib/card.ts` draws the
  card from the painting's own code; `app/shareCard.tsx` sets the words.

`app/page.tsx` renders the studio with the catalogue; everything else hangs off it.
