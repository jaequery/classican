---
type: code
title: Player and radio host
description: Playback order, the audio graph, the caption strip and the optional host
resource:
  - components/Studio.tsx
  - components/Player.tsx
  - components/WallLabel.tsx
  - components/UpdateBar.tsx
  - components/useShare.tsx
  - lib/shuffle.ts
  - lib/analytics.ts
  - components/Measure.tsx
  - lib/commentary.ts
  - lib/hostVoice.ts
  - app/api/commentary/route.ts
  - app/api/host-voice/route.ts
---
`Studio` keeps the current piece and playing state and lays out the screen.
`Player` is the bottom strip: previous, play/pause, next, like, comments, volume,
details. It owns the page's one audio graph; the music element feeds it.

Order comes from `createDeck` in `lib/shuffle.ts`: every piece once before any
repeats, and never the piece just played first after a reshuffle.

`WallLabel` shows the piece's details; `UpdateBar` is the dismissible "New" line.

`lib/analytics.ts` holds the listening events; `Player` reports playing, position and
jumps to its `listening`, which sends each event once per page load. `Measure` renders
Vercel's component with a filter: it would otherwise send a page view on every path
change, including `replaceState`.

The radio host is off by default. `lib/commentary.ts` asks a model on the Vercel AI
Gateway for the host's words from what the catalogue already says (fun facts, not
listening cues); `lib/hostVoice.ts` speaks them. The commentary and host-voice routes
return text and audio, and `Player` mixes the voice into the same audio graph so the
music keeps playing on mobile.

On a piece's page `Studio` gets `first`, the piece to open on, and keeps the address on
the piece now playing with `history.replaceState`; never a route navigation, which would
remount the player and stop the music. `/` and the hall leave the address alone.
`useShare` shares a link by the share sheet on touch, else the clipboard, else by showing
it. Share sits in the strip only where it fits and is in the ⋯ menu otherwise. A click on
it must not count as the first gesture that starts blocked music (see `onGesture`).
