# classican

One screen of classical music, almost all of it public domain, for studying and deep work. The only interface is one
borderless strip along the bottom edge, on a dark gradient that rises out of the painting like film
subtitles: the piece's title and composer on the left, previous, play/pause and next in the centre,
and like, comments, share, volume, details and a "⋯" menu on the right. Behind it is an original
painting of the piece that is playing, in brushwork and light that follow the music: Greek dancers for Satie's Gymnopédie, Verlaine's moonlit park
for Clair de lune, Bach's two-keyboard harpsichord, and so on. The light swells with the music,
water moves with the low notes, stars and glints catch the high ones, and new notes ripple the lake. While music plays, a short fact about
the piece's history comes every 40 seconds or so: the painting dims gently around the thing the fact
is about, and the words sit beside that pool of light for a few seconds before the light returns.
A piece that tells a story follows it as it plays: when the Moldau reaches the forest hunt, the
peasant wedding or the nymphs dancing by moonlight, the painting turns to that scene and a card
marked "The story" says what the music is depicting.
Listeners can make an account to like pieces and leave comments on them; everyone else can read them.
One line of plain text along the top says what changed on the site lately, marked "New" and dated; ×
dismisses it until the next update. The dismiss button has the same 44×44-pixel target as the player
controls, with space beside it for the message to wrap and stay readable in narrower windows.
No search box. Every piece has its own link (see Sharing below), and every composer a quiet page of
their own (see Being found below). One door: "Tonight's concert", under the piece's title, opens the concert hall,
where everyone listening hears the same programme at the same moment (see below).

## Run

Needs Node.js 20.9 or newer.

```sh
npm install
npm run dev        # http://localhost:3000
# or, for production:
npm run build && npm start
```

### Sharing

Every piece has its own page at `/piece/<id>`, such as `/piece/erik-satie-gymnopedie-no-1`: the same
screen, opened on that piece, with the rest shuffled after it. As the music moves on, the address
follows the piece now playing without adding Back entries. `/` still opens on a random piece and its
address never changes. The id comes from the composer and title (`pieceId` in `lib/site.ts`), so renaming a
piece breaks links to it.

The Share button shares the piece now playing; in the concert hall it shares the hall (`/?hall`). Touch devices
open their own share sheet. Elsewhere the link is copied and “Link copied” shows for a moment; if the
browser refuses, the link is shown, selected, to copy by hand. Where the strip has no room for the button
(windows narrower than 1260 pixels, or 1660 with a side panel open), Share is at the top of the “⋯” menu.
Sharing never starts, stops or restarts the music.

A shared link previews with a 1200×630 card: the piece's painting in hard pixels, its title and composer.
The build draws the cards from the painting code (`lib/card.ts`, `app/shareCard.tsx`); none are stored in the
repo. Link previews use the site's address from `url` in `lib/site.ts`.

### Being found

Search engines read the site without running it, so its writing is in the HTML the server sends:

- `/piece/<id>` carries the piece's details and facts, in the same panel the ⓘ button opens.
- `/composer/<slug>`, such as `/composer/erik-satie`, has the composer's dates, birthplace, short biography and
  a list of their pieces. Every composer with a piece has one.
- `/sitemap.xml` lists `/`, every piece and every composer; `/robots.txt` points to it and keeps crawlers out of `/api/`.
- Each page names its canonical address (`/?hall` is `/`), and piece and composer pages describe
  themselves in JSON-LD (`lib/structuredData.ts`).

All of it is generated from `lib/site.ts`, where each address is defined once (`piecePath`, `composerPath`),
so a new piece or composer needs nothing more.

### Playing

Pieces play in shuffle: the page opens on a random piece and tries to play it straight away, and
next (or the end of a piece) picks another at random. Previous, or Left, goes back to the piece
before; it is unavailable until there is a previous piece. Next then returns to the piece you left.
Going back keeps music playing or paused as it was. Most
browsers block autoplay on a first visit, so then the visitor's first click or key starts the music.
Before music has played, the status line beneath play says “Press play to listen” when the player is silent,
including when the browser blocks autoplay. After playback has begun, pausing shows “Paused”.
It also says “Muted” when mute is on or the player volume is zero, including on phones.
A piece that fails to load is skipped; if every piece fails, the status line says “Music is unavailable
right now. Press play to try again.” Pressing play retries the recording.
Once the recording has loaded, the hairline along the strip's top edge becomes a progress slider, with
elapsed time at its left end and total time at its right. The readout follows playback, holds its place
while paused, and clears when changing pieces until the new duration is known.
Drag the progress slider to move within the piece, or focus it and use the arrow keys.
On touch devices, the slider has a taller touch area to make seeking easier.
Seeking keeps music playing or paused as it was, and story paintings follow the new position in either direction.
Space plays and pauses from anywhere on the page, and M mutes; media keys (including
previous) and the OS "now playing" panel work too, and the browser tab names the piece that is on.
The ⓘ button (“Piece & recording details”) opens the wall label in a panel down the right edge: the
composer, their nationality and dates, the title, year, instruments and place, then how the piece was
received, its facts, a composer biography with a link to the composer's page, the performer credit and the
recording's Commons page. Both links open in a new tab, so the music keeps playing. The strip
moves over to stay fully visible beside it. On screens 720 pixels wide or narrower the ⓘ sits beside
the title and the panel rises as a sheet from the bottom. Its heading and close button stay in view
while the details scroll. When the piece changes, the panel returns to the top and stays open if you
had opened it. Escape or the close button closes it and returns focus to ⓘ. Details and comments
share the panel, so opening one closes the other.
The volume readout beside the slider shows the player's current percentage, or “Muted” while muted. Drag the volume
slider, even in a narrow desktop window, or use Up and Down to adjust the level. On touch phones,
use the device's volume buttons for the listening volume; the player keeps its compact mute control.
Volume and mute are remembered between visits and applied before playback starts. Unmute or raise
the player's volume to hear music again. If browser storage is blocked, settings last for this visit.
The “⋯” menu at the right end of the strip holds Share, where the strip has no room for it, the Radio host switch and a quick guide to all the
keys. Opening or using it does not start the music. Escape, or a click anywhere else, closes it;
Escape returns focus to “⋯”. While typing, keys work as usual; Space activates a focused control.
Hover or keyboard-focus the previous, play/pause, next or mute button to see its action and
shortcut beside it. Escape dismisses the hint while leaving focus on the control.
The hints for controls at the right end of the strip open leftwards so they stay on screen.

## The radio host

Like a classical radio station, a host speaks between the music. As a piece begins, the host
introduces it in a sentence or two; just before it ends, the host back-announces it in a few words
and introduces the piece that plays next (so that piece starts without a second introduction).
The music dips while the host talks and comes back up after. What the host says shows as an
“On air” subtitle centred just above the strip. Pausing, skipping or muting stops the host.
Use the “Radio host” switch in the “⋯” menu to turn narration off without pausing or muting the music.
Turning it off stops the current announcement and restores the music's volume. The choice is remembered
between visits; if browser storage is blocked, it lasts for this visit. Turning the host back on enables
future introductions and outros without replaying an interrupted announcement or starting paused music.

The words are written by OpenAI's GPT-6 Luna through the Vercel AI Gateway, from the facts and details in
`lib/site.ts`, so the host doesn't invent history. Set `AI_GATEWAY_API_KEY` (on Vercel the deployment's
OIDC token also works); `COMMENTARY_MODEL` changes the model, default `openai/gpt-6-luna`. If the
gateway doesn't offer that model, the caption says “Host off air” and names the model; no other model
is tried. Without a key the music plays as before and the caption says the key is missing.
The player asks `GET /api/host-voice?kind=intro&piece=<id>` (or `kind=outro&piece=<id>&next=<id>`),
which returns the words together with an MP3 of them spoken, so the “On air” caption is always what
the host says. Answers are cached at the CDN for a day, so each piece and pairing is paid for about
once a day; errors are never cached. `GET /api/commentary` still returns the words alone.

The voice is a speech model on the same AI Gateway and key: `HOST_VOICE_MODEL` changes the model,
default `openai/tts-1-hd`, and `HOST_VOICE` the voice, default `fable` (a warm, unhurried British
presenter), read a little slower than conversation. Without a key, or if the gateway can't speak, the
music plays at full volume and the caption says “Host off air” with the reason.

The music and the host play through one Web Audio graph, so there is a single audio stream: on iOS
the music no longer stops when the host talks, and the dip works there too (element volume is
read-only on iOS). The graph starts on the first play tap with the host on (a visit with the host
off never builds it), and once the music has joined it, it stays there for the visit, even with the
host turned off. If the system puts the graph to sleep (a call, Siri) and it won't wake, the player
pauses, so the next tap starts it again. The music `<audio>` is fetched with
anonymous CORS, which upload.wikimedia.org allows; a new music host must send
`Access-Control-Allow-Origin` too, or the graph hears silence. Pausing while the host talks stops
the host as well; playing again within the first 30 seconds of a piece repeats an intro that was
cut off or had not yet begun.

## Tonight's concert

The site opens on solo shuffle. "Tonight's concert", the pill under the piece's title, opens the hall,
and "Leave the hall" in the same place returns to solo listening, carrying on from the piece that was
playing, with previous, next and seeking back as before. A link ending in `?hall` (for example
`https://…/?hall`) opens the hall directly; browsers still want one tap before sound, so the painting
shows a "Take your seat" button until the music starts.

In the hall, the painting hangs in a slim gilt frame before a packed opera house, with the programme's
title and your place in it at the top. The house is a real photograph from 1937, and a caption says so;
it is never offered as who is here now. The line under the title gives the true number listening, or
"Just you listening right now." when you are alone; nobody is ever made up. The house fades in as you
come in, and between programmes the painting goes dark in its frame; with reduced motion nothing
fades. Facts and story cards stay on the painting, clear of the crowd.

The photograph is [Metropolitan Opera House, a concert by pianist Josef Hofmann](https://commons.wikimedia.org/wiki/File:Metropolitan_Opera_House,_a_concert_by_pianist_Josef_Hofmann_-_NARA_541890_-_Edit.jpg),
New York, 28 November 1937, from the US National Archives (NARA 541890), public domain. The site serves
its own copies, `public/hall/house.webp` and a crop for phones, `public/hall/house-phone.webp`, and
fetches one only when the hall is entered. They are only cropped and resized, then toned and dimmed in
`app/globals.css`. If the photograph fails to load, the hall is simply dark and the music plays on.

Concerts run back to back, so the door is never closed. The programmes in `lib/site.ts`
(`programmes`) play in turn, round and round, from a fixed start (`CONCERT_EPOCH` in `lib/concert.ts`):
30 seconds with the painting dark before each programme, then its pieces with 8 seconds between
them. What is on at any moment is worked out from the time alone, using each recording's exact
length from `lib/durations.ts`, so no realtime service is involved. The time is the server's: every
check-in returns the server's clock and the page corrects its own by it. The player keeps within
about 2 seconds of the live moment, seeking only when it drifts further. There is no previous, next
or seeking in the hall (the buttons step aside and the arrow keys and media keys rest); pause works,
and play rejoins at the live moment. Mute, volume, likes, comments and details work as usual, and
the radio host stays silent. A recording that fails to load leaves a quiet hall, and the hall picks
up at the next piece, still in time.

Counting the audience: each tab in the hall makes up a random id (kept for the tab's life, so a
reload is one seat) and posts it to `/api/hall` every 30 seconds, and once more on leaving. The
`hall_listeners` table keeps only that id and when it last checked in; a tab not heard from for
90 seconds has left, and those rows are deleted as others check in. No names, accounts or
addresses are stored. Ids must be random UUIDs, each address gets 120 requests a minute (counted in
memory, under a hash), and the table stops seating newcomers at 5,000. If the count can't be had,
it is hidden and the music plays on.

To add a programme, add an entry to `programmes` in `lib/site.ts` with a title and 6 or 7 piece ids
from the playlist, in running order (an id is `pieceId` of the track, for example
`"claude-debussy-clair-de-lune"`). Aim for 30 to 60 minutes. Every piece needs its exact length in
`lib/durations.ts` (run `npm run envelopes` after adding a recording). `npm test` checks that each
piece exists and has a length, and that each programme has 6 or 7 pieces and runs 30 to 60 minutes.
Adding, removing or reordering programmes shifts what is playing for everyone from then on, which
is fine; there is nothing else to migrate.

```sh
npm test           # programme timing (lib/concert.ts) and audience counting (lib/hall.ts), with the rest
```

## Accounts, likes and comments

On the right of the strip are a heart (“Like”) and a speech bubble (“Comments”), each with its count for the piece now
playing. The heart fills in and is announced as “Liked” when you have liked the piece; press it again to remove your like.
Comments opens the side panel (a bottom sheet on narrow screens) listing what listeners have said about that piece. The
piece title and close button stay visible while you scroll through a long thread. Changing pieces
returns the comments to the top; closing and reopening the same piece keeps your reading position. Anyone
using a keyboard starts on the panel's close button and can Tab through its actions. Closing the panel
with that button or Escape returns focus to the control that opened it. Anyone
can read likes and comments; pressing the heart, or "Sign in" in the panel, opens a dialog to sign in
or create an account with a name, email and password. Signed in, a listener can like and unlike any
piece, comment on it (up to 1,000 characters) and delete their own comments. Comments show the
writer's name, never their email. Deleting your own comment first asks “Delete this comment?”
beside it: choose Keep to cancel or Delete to remove it. Closing comments or changing pieces
cancels an unconfirmed choice. Keep and Delete have at least 44×44-pixel tap targets,
including on phones.

If saving a like fails, its notice stays just above the strip and clear of the controls,
even when the piece title wraps.

The comment form shows its character count and limit as you write, ignoring spaces at either end.
If a draft is too long, it tells you how many characters to remove before you can post, keeping your text intact.
Press Ctrl+Enter or ⌘+Enter in the comment field to post; Enter on its own adds a new line.
The shortcut follows the same checks as the Post button and waits while a comment is being sent.

Use Show beside the password field to check what you typed, and Hide to mask it again.
Passwords start hidden when opening the dialog or switching between sign-in and account creation.
While typing a password, a quiet hint appears if the keyboard reports that Caps Lock is on.
It clears when Caps Lock is off or you leave the field.
In short windows, the form fields scroll while the dialog heading, submit, Cancel and account-mode
switch stay visible.
The Sign in and Create an account switches have at least 44×44-pixel tap targets, including on phones.

Everything listeners make is kept in Postgres on Neon, connected through Vercel's Neon integration,
which sets `DATABASE_URL` (`POSTGRES_URL` also works). The tables (`users`, `sessions`, `likes`,
`comments` and the hall's `hall_listeners`, in `lib/db.ts`) are created on the first request if they aren't there yet, so there is no
migration step. To run the site locally with accounts, put a Neon connection string (a dev branch, not
production) in `.env.local` as `DATABASE_URL`; without one, the music plays but signing in fails.
Passwords are stored as salted scrypt hashes, and sign-ins as a hash of an httpOnly cookie that lasts
30 days.

```sh
npm test           # account, like and comment rules (lib/community.ts), on an in-process Postgres (PGlite)
```

## What is measured

The site uses [Vercel Web Analytics](https://vercel.com/docs/analytics): no cookies, and no account id,
email, name or comment text is ever sent. It collects:

- **Page views**, with the referrer and the page the visit began on. One page load counts once, even if
  the address changes as pieces change.
- **`listen_start`**, once per page load, when music first actually plays: the piece's id, and `solo` or
  `hall`.
- **`listen_10min`**, once per page load, after 10 minutes of music heard in total. Paused, stalled,
  muted and between-pieces time does not count, nor does anything skipped by seeking.

The events live in `lib/analytics.ts`; the player only tells it what the recording is doing. If analytics
is blocked or fails, the music plays on and the listener sees nothing.

Nothing is collected until Web Analytics is enabled for the project in the Vercel dashboard (Analytics →
Enable). Custom events need a Pro or Enterprise plan; on Hobby only page views and referrers appear.
In development, events are only logged to the browser console.

## Stack

- Next.js (App Router), React Server Components, TypeScript, plain CSS custom properties
- `app/page.tsx` is a server component; the player, the painting canvas, the comments panel and the sign-in dialog are the client code
- `app/api/` holds small route handlers for accounts, likes and comments; the rules live in `lib/community.ts`
- Playfair Display SemiBold (titles) and Source Serif 4 Medium/SemiBold (everything else) are self-hosted
  from `app/fonts/` (SIL Open Font License, `app/fonts/*-OFL.txt`), falling back to Georgia and serif
- No remote images, fonts or icons. The paintings are drawn in code, the icons are inline SVG, and the one
  photograph, the concert hall's house, is served from `public/hall/`
- The paintings are lit with WebGL (`lib/painter.ts`); without it, or if the GPU drops the context, they show as plain pixel paintings
- Nothing listens to the audio itself: each recording's loudness is measured ahead of time into `public/envelopes/`

## Changing things

| What | Where |
| --- | --- |
| Name, tagline, description | `lib/site.ts` (`name`, `tagline`, `description`) |
| Playlist | `lib/site.ts` (`tracks`) |
| Tonight's concert: programmes | `lib/site.ts` (`programmes`) |
| The hall's timing: start, pauses, interval | `lib/concert.ts` (`CONCERT_EPOCH`, `PIECE_GAP`, `INTERVAL`) |
| Audience heartbeat and expiry | `lib/hall.ts` (`HEARTBEAT_SECONDS`, `EXPIRE_SECONDS`) |
| Facts about each piece | `lib/site.ts` (`facts` on each track) |
| The story a piece tells, and when | `lib/site.ts` (`story` on each track) |
| Time from one fact to the next | `lib/site.ts` (`factSeconds`) |
| What's new in the top bar, and its date | `lib/site.ts` (`update`; leave it out to hide the bar) |
| Paintings | `lib/paintings.ts` |
| A painting's light, water and subject | `lib/paintings.ts` (`look` on each painting) |
| How the paintings are lit | `lib/painter.ts` (shaders), `components/Scene.tsx` (how the light follows the music) |
| Loudness of each recording, and its duration | `public/envelopes/<piece id>.json`, `lib/durations.ts`, both written by `npm run envelopes` |
| Palette of the frame | `app/globals.css` (`:root`) |
| What the radio host is told, and the model | `lib/commentary.ts` (`COMMENTARY_MODEL` overrides the model) |
| The host's voice and the music's dip | `lib/hostVoice.ts` (`HOST_VOICE_MODEL`, `HOST_VOICE`), `DUCK` in `components/Player.tsx` |
| Who may like, comment or delete | `lib/community.ts` |
| Comment length, shared types | `lib/social.ts` |
| Password and session rules | `lib/auth.ts` |
| Where accounts, likes and comments are kept | `lib/db.ts` (tables), `lib/session.ts` (`DATABASE_URL`) |

**Adding a piece.** A piece's likes and comments are kept under an id made from its composer and
title (`pieceId` in `lib/site.ts`), so renaming a piece leaves them behind. Append an entry to `tracks` with `title`, `composer`, `performer`, the Commons
file page as `source`, the `ogg` and `mp3` URLs, the id of its `painting`, and its `facts`. Use only
recordings whose licence allows it. Then measure the recording, so its painting can follow it:

```bash
npm run envelopes              # measures every piece that has no envelope yet
npm run envelopes -- swan      # only pieces whose id contains "swan"
npm run envelopes -- --all     # every piece again, e.g. after changing a recording
```

This needs `ffmpeg` and a connection to upload.wikimedia.org. It downloads each Ogg one at a time
(waiting when Commons asks it to slow down), and writes `public/envelopes/<piece id>.json` (ten
frames a second of overall level, low band, high band and onset strength, plus the exact duration)
and `lib/durations.ts`. Commit both. A piece without an envelope still plays, under a calm light.

**Facts.** Each fact is a sentence or two a beginner can enjoy, and only something a source
confirms. Word legends as stories. Give a fact a `motif` (a name from its painting's `motifs`) and
the light gathers there while it shows; without one it sits in the top-left corner. Record the
source for each fact in `mockups/facts.md`.

**Stories.** A piece whose composer wrote a story into it gets a `story`: beats in order, each with
`at` (seconds into that recording), the `text` to show, the `scene` painting to turn to (the piece's
own painting if absent) and a `motif` in that scene. Cue times belong to the recording, so a new
recording needs new times. Tell only what the composer's programme or the score's section titles say,
and record the source and how each cue was found in `mockups/story.md`.

**Adding a painting.** Each painting depicts its piece: a palette plus a `render(raster, frame)`
function that draws into a 160×100 buffer of palette indices with `fill`, `tint`, `stroke`, `line`
and `dot` from `lib/raster.ts`. `fracture()` makes the angular background planes. List the things a
fact can point at in `motifs` as `[x, y, radius]` in art pixels. Give it an `alt` that describes the
picture: it becomes the background's accessible name. Add it to the `paintings` array with a new
`PaintingId`.

The page draws the same calls at five times that resolution (`PaintRaster`), so a painting never
touches the buffer itself. The renderer then turns each fill's dither into smooth paint, adds brush
relief, light and a vignette. Without a `look` a painting gets a soft light from above that swells
with the music. Every painting has a `look`. It says where the light is (`light.at`, and `light.r`
only if its moon or lamp is drawn as a whole, unhidden disc, for a halo and rays; a crescent or a
sun half below the horizon gets no `r`), where water begins (`water.y`, with `ripple` for where note
onsets ripple from and `path` for a glittering path under the light), which palette colours make the
`subject` (it keeps still on the water and gets a rim of light), and the line above which `stars`
twinkle. A picture with no scene to light says why in `none` instead. Swan Lake's is the worked
example. Shapes have to hold up at 5×: move things by fractions of a pixel (no `Math.round` on a
`wave`), and let `ellipse` and `fracture` keep circles round and planes' shared edges closed. To check every painting, render a contact sheet:
`TOOLS_DIR=<dir with playwright and esbuild> node scripts/contact-sheet/contact-sheet.mjs`
(it exits 1 if any picture comes out black, blown out or flat, or has neither `light` nor `none`).

**Frame palette.** The chrome uses four tokens only: `--canvas` #181818, `--surface` #262626,
`--ink` #FAFAFA and `--muted` #A3A3A3. Colour belongs to the paintings.

## Motion

While music plays the painting drifts a little faster and its light follows the recording: level
drives the glow and rays, the low band the water, the high band glints and stars, onsets the
ripples. The envelope is read at the audio element's position, so a seek lands on the right light.
Every reaction is smoothed (rising over no less than 70 ms, falling over about half a second), so
nothing flashes. Paused, the painting and its light settle, and facts pause too. The painting stops
drawing while the tab is hidden, and draws at a lower resolution on a device that can't hold 30
frames a second.
When the piece changes, its painting dissolves in and its facts start again from the first. The
whole painting is always in view, fitted between the update bar and the player on a blurred copy of
itself; only in the concert hall's frame, which it fills, does it pan so the lit motif stays in view. Under
`prefers-reduced-motion` the painting keeps its brushwork and light but nothing moves: no pulsing,
ripples or drift; paintings change with an instant swap, the light and the
words appear without fading, and hover changes are immediate.

## Audio sources

Every recording is streamed from Wikimedia Commons and marked **public domain** on its file page
(Public domain, the Public Domain Mark, or a CC0 dedication), except where the table names a free Creative Commons licence (CC BY-SA), which
requires crediting the performer, as the table does.
The player uses Commons' MP3 transcode where the browser supports MP3, and the original Ogg otherwise.

| Piece | Composer | Performer / source | Commons file |
| --- | --- | --- | --- |
| Gymnopédie No. 1 | Erik Satie | Robin Alciatore (via Musopen) | [File:Erik Satie - gymnopedies - la 1 ere. lent et douloureux.ogg](https://commons.wikimedia.org/wiki/File:Erik_Satie_-_gymnopedies_-_la_1_ere._lent_et_douloureux.ogg) |
| Clair de lune | Claude Debussy | Laurens Goedhart | [File:Clair de lune (Claude Debussy) Suite bergamasque.ogg](https://commons.wikimedia.org/wiki/File:Clair_de_lune_(Claude_Debussy)_Suite_bergamasque.ogg) |
| Goldberg Variations: Aria | Johann Sebastian Bach | Kimiko Ishizaka (Open Goldberg Variations) | [File:Goldberg Variations 01 Aria.ogg](https://commons.wikimedia.org/wiki/File:Goldberg_Variations_01_Aria.ogg) |
| Gnossienne No. 1 | Erik Satie | La Pianista | [File:Satie - Gnossienne 1.ogg](https://commons.wikimedia.org/wiki/File:Satie_-_Gnossienne_1.ogg) |
| Nocturne in E-flat major, Op. 9 No. 2 | Frédéric Chopin | Al Goldstein collection, Pandora Music repository at ibiblio.org | [File:Frederic Chopin - Nocturne Eb major Opus 9, number 2.ogg](https://commons.wikimedia.org/wiki/File:Frederic_Chopin_-_Nocturne_Eb_major_Opus_9,_number_2.ogg) |
| Symphony No. 9 "From the New World": Largo | Antonín Dvořák | Musopen | [File:Antonin Dvorak - symphony no. 9 in e minor 'from the new world', op. 95 - ii. largo.ogg](https://commons.wikimedia.org/wiki/File:Antonin_Dvorak_-_symphony_no._9_in_e_minor_%27from_the_new_world%27,_op._95_-_ii._largo.ogg) |
| Má vlast: Vltava (The Moldau) | Bedřich Smetana | Musopen | [File:Bedrich Smetana - ma vlast - i. vltava 'the moldau'.ogg](https://commons.wikimedia.org/wiki/File:Bedrich_Smetana_-_ma_vlast_-_i._vltava_%27the_moldau%27.ogg) |
| Peer Gynt: In the Hall of the Mountain King | Edvard Grieg | Musopen Symphony (Czech National Symphony Orchestra) | [File:Musopen - In the Hall Of The Mountain King.ogg](https://commons.wikimedia.org/wiki/File:Musopen_-_In_the_Hall_Of_The_Mountain_King.ogg) |
| Peer Gynt: Anitra's Dance | Edvard Grieg | Musopen Symphony Orchestra | [File:Grieg, Peer Gynt Suite No. 1, Op. 46 - III. Anitra's Dance.ogg](https://commons.wikimedia.org/wiki/File:Grieg,_Peer_Gynt_Suite_No._1,_Op._46_-_III._Anitra%27s_Dance.ogg) |
| Tales from the Vienna Woods, Op. 325 | Johann Strauss II | Musopen | [File:Johann Strauss - G'schichten aus dem Wienerwald, Op.325.ogg](https://commons.wikimedia.org/wiki/File:Johann_Strauss_-_G%27schichten_aus_dem_Wienerwald,_Op.325.ogg) |
| Piano Concerto No. 1 in B-flat minor: Allegro non troppo e molto maestoso | Pyotr Ilyich Tchaikovsky | Musopen | [File:Tchaikovsky, Concerto No.1 in B-flat minor Op.23, I. Allegro.ogg](https://commons.wikimedia.org/wiki/File:Tchaikovsky,_Concerto_No.1_in_B-flat_minor_Op.23,_I._Allegro.ogg) |
| Piano Concerto No. 2 in C minor: Adagio sostenuto | Sergei Rachmaninoff | Musopen | [File:Sergei Rachmaninoff - piano concerto no. 2 in c minor, op. 18 - ii. adagio sostenuto.ogg](https://commons.wikimedia.org/wiki/File:Sergei_Rachmaninoff_-_piano_concerto_no._2_in_c_minor,_op._18_-_ii._adagio_sostenuto.ogg) |
| Pictures at an Exhibition: The Great Gate of Kiev | Modest Mussorgsky | Musopen | [File:Modest Mussorgsky - pictures at an exhibition - x. la grande porte de kiev - allegro alla breve. maestoso. con grandezza.ogg](https://commons.wikimedia.org/wiki/File:Modest_Mussorgsky_-_pictures_at_an_exhibition_-_x._la_grande_porte_de_kiev_-_allegro_alla_breve._maestoso._con_grandezza.ogg) |
| In the Steppes of Central Asia | Alexander Borodin | Musopen Symphony Orchestra | [File:Alexander Borodin - In The Steppes Of Central Asia.ogg](https://commons.wikimedia.org/wiki/File:Alexander_Borodin_-_In_The_Steppes_Of_Central_Asia.ogg) |
| Danse macabre, Op. 40 | Camille Saint-Saëns | Leopold Stokowski and the Philadelphia Orchestra (Victor, 1925) | [File:PhiladelphiaSymphonyOrchestra-DanseMacabre.ogg](https://commons.wikimedia.org/wiki/File:PhiladelphiaSymphonyOrchestra-DanseMacabre.ogg) |
| Jesu, Joy of Man’s Desiring | Johann Sebastian Bach | Orchestra Gli Armonici (via Musopen) | [File:Bach, BWV 147, 10. Jesus bleibet meine Freude.ogg](https://commons.wikimedia.org/wiki/File:Bach,_BWV_147,_10._Jesus_bleibet_meine_Freude.ogg) |
| Orchestral Suite No. 2 in B minor: Badinerie | Johann Sebastian Bach | European Archive (via Musopen) | [File:Bach, Johann Sebastian - Suite No.2 in B Minor - X. Badinerie.ogg](https://commons.wikimedia.org/wiki/File:Bach,_Johann_Sebastian_-_Suite_No.2_in_B_Minor_-_X._Badinerie.ogg) |
| Harpsichord Suite No. 5 in E major: The Harmonious Blacksmith | George Frideric Handel | Musopen | [File:Handel - Suites for Harpsichord - No.5 in E major - The Harmonious Blacksmith.ogg](https://commons.wikimedia.org/wiki/File:Handel_-_Suites_for_Harpsichord_-_No.5_in_E_major_-_The_Harmonious_Blacksmith.ogg) |
| Mandolin Concerto in C major, RV 425 | Antonio Vivaldi | The Milan Baroque Soloists (via Musopen) | [File:Antonio Vivaldi, Mandolin Concerto in C major, RV 425.ogg](https://commons.wikimedia.org/wiki/File:Antonio_Vivaldi,_Mandolin_Concerto_in_C_major,_RV_425.ogg) |
| The Four Seasons, Spring: Allegro | Antonio Vivaldi | The Modena Chamber Orchestra (via Musopen) | [File:The Modena Chamber Orchestra - Vivaldi's Spring, RV 269 - I. Allegro.ogg](https://commons.wikimedia.org/wiki/File:The_Modena_Chamber_Orchestra_-_Vivaldi%27s_Spring,_RV_269_-_I._Allegro.ogg) |
| Oboe Concerto in D minor, Op. 9 No. 2: Adagio | Tomaso Albinoni | Musopen | [File:Albinoni, Concerto for Oboe and Strings No. 2 in D minor, Op. 9, II. Adagio.ogg](https://commons.wikimedia.org/wiki/File:Albinoni,_Concerto_for_Oboe_and_Strings_No._2_in_D_minor,_Op._9,_II._Adagio.ogg) |
| Eine kleine Nachtmusik, K. 525: Allegro | Wolfgang Amadeus Mozart | Musopen | [File:Mozart K525 Serenade in G Major 1 - Allegro.ogg](https://commons.wikimedia.org/wiki/File:Mozart_K525_Serenade_in_G_Major_1_-_Allegro.ogg) |
| The Magic Flute: Overture | Wolfgang Amadeus Mozart | Musopen | [File:Mozart - Magic Flute Overture.ogg](https://commons.wikimedia.org/wiki/File:Mozart_-_Magic_Flute_Overture.ogg) |
| Pathétique Sonata: Adagio cantabile | Ludwig van Beethoven | Musopen | [File:Beethoven, Sonata No. 8 in C Minor Pathetique, Op. 13 - II. Adagio cantabile.ogg](https://commons.wikimedia.org/wiki/File:Beethoven,_Sonata_No._8_in_C_Minor_Pathetique,_Op._13_-_II._Adagio_cantabile.ogg) |
| Symphony No. 5 in C minor: Allegro con brio | Ludwig van Beethoven | Musopen | [File:Ludwig van Beethoven - symphony no. 5 in c minor, op. 67 - i. allegro con brio.ogg](https://commons.wikimedia.org/wiki/File:Ludwig_van_Beethoven_-_symphony_no._5_in_c_minor,_op._67_-_i._allegro_con_brio.ogg) |
| Pastoral Symphony: Allegro ma non troppo | Ludwig van Beethoven | Musopen | [File:Ludwig van Beethoven - symphony no. 6 in f major 'pastoral', op. 68 - i. allegro non troppo.ogg](https://commons.wikimedia.org/wiki/File:Ludwig_van_Beethoven_-_symphony_no._6_in_f_major_%27pastoral%27,_op._68_-_i._allegro_non_troppo.ogg) |
| Waltz in C-sharp minor, Op. 64 No. 2 | Frédéric Chopin | Musopen | [File:Chopin-waltz-op-64-no-2-in-c-sharp-minor.oga](https://commons.wikimedia.org/wiki/File:Chopin-waltz-op-64-no-2-in-c-sharp-minor.oga) |
| Ballade No. 1 in G minor, Op. 23 | Frédéric Chopin | Musopen | [File:Frederic Chopin - ballade no. 1 in g minor, op. 23.ogg](https://commons.wikimedia.org/wiki/File:Frederic_Chopin_-_ballade_no._1_in_g_minor,_op._23.ogg) |
| A Midsummer Night's Dream: Wedding March | Felix Mendelssohn | European Archive (via Musopen) | [File:A Midsummer Night's Dream Op. 61 Wedding March (Mendelssohn) European Archive.ogg](https://commons.wikimedia.org/wiki/File:A_Midsummer_Night%27s_Dream_Op._61_Wedding_March_(Mendelssohn)_European_Archive.ogg) |
| Italian Symphony: Allegro vivace | Felix Mendelssohn | Musopen | [File:Felix Mendelssohn - symphony no. 4 in a major 'italian', op. 90 - i. allegro vivace.ogg](https://commons.wikimedia.org/wiki/File:Felix_Mendelssohn_-_symphony_no._4_in_a_major_%27italian%27,_op._90_-_i._allegro_vivace.ogg) |
| Piano Sonata in B-flat major, D. 960: Andante sostenuto | Franz Schubert | Musopen | [File:Franz Schubert - sonata in b flat, d. 960 - ii. andante sostenuto.ogg](https://commons.wikimedia.org/wiki/File:Franz_Schubert_-_sonata_in_b_flat,_d._960_-_ii._andante_sostenuto.ogg) |
| Intermezzo in A major, Op. 118 No. 2 | Johannes Brahms | Musopen | [File:Johannes Brahms - klavierstucke, op. 118 - ii. intermezzo.ogg](https://commons.wikimedia.org/wiki/File:Johannes_Brahms_-_klavierstucke,_op._118_-_ii._intermezzo.ogg) |
| Scenes from Childhood: Of Foreign Lands and Peoples | Robert Schumann | Musopen | [File:Robert Schumann - scenes from childhood, op. 15 - i. of foreign lands and peoples.ogg](https://commons.wikimedia.org/wiki/File:Robert_Schumann_-_scenes_from_childhood,_op._15_-_i._of_foreign_lands_and_peoples.ogg) |
| Roman Carnival Overture, Op. 9 | Hector Berlioz | Musopen | [File:Hector Berlioz - roman carnival overture, op. 9.ogg](https://commons.wikimedia.org/wiki/File:Hector_Berlioz_-_roman_carnival_overture,_op._9.ogg) |
| Carmen: Prelude to Act 1 | Georges Bizet | Musopen | [File:Carmen - Prelude to Act 1.ogg](https://commons.wikimedia.org/wiki/File:Carmen_-_Prelude_to_Act_1.ogg) |
| Piano Concerto in A minor: Allegro molto moderato | Edvard Grieg | Musopen | [File:Edvard Grieg - piano concerto in a minor, op. 16 - i. allegro molto moderato.ogg](https://commons.wikimedia.org/wiki/File:Edvard_Grieg_-_piano_concerto_in_a_minor,_op._16_-_i._allegro_molto_moderato.ogg) |
| 1812 Overture | Pyotr Ilyich Tchaikovsky | Skidmore College Orchestra (via Musopen) | [File:Pyotr Ilyich Tchaikovsky - 1812 overture.ogg](https://commons.wikimedia.org/wiki/File:Pyotr_Ilyich_Tchaikovsky_-_1812_overture.ogg) |
| Romeo and Juliet, Overture-Fantasy | Pyotr Ilyich Tchaikovsky | Skidmore College Orchestra (via Musopen) | [File:Pyotr Ilyich Tchaikovsky - romeo and juliet- overture-fantasy.ogg](https://commons.wikimedia.org/wiki/File:Pyotr_Ilyich_Tchaikovsky_-_romeo_and_juliet-_overture-fantasy.ogg) |
| The Blue Danube, Op. 314 | Johann Strauss II | European Archive (via Musopen) | [File:Strauss, An der schönen blauen Donau.ogg](https://commons.wikimedia.org/wiki/File:Strauss,_An_der_sch%C3%B6nen_blauen_Donau.ogg) |
| The Hebrides (Fingal’s Cave), Op. 26 | Felix Mendelssohn | Musopen Symphony Orchestra | [File:Mendelssohn - Hebrides Overture Fingal's Cave.ogg](https://commons.wikimedia.org/wiki/File:Mendelssohn_-_Hebrides_Overture_Fingal%27s_Cave.ogg) |
| Orpheus in the Underworld: Overture | Jacques Offenbach | Musopen (Carl Binder’s arrangement) | [File:Offenbach - Orpheus in the Underworld - Overture.ogg](https://commons.wikimedia.org/wiki/File:Offenbach_-_Orpheus_in_the_Underworld_-_Overture.ogg) |
| Il trovatore: Anvil Chorus | Giuseppe Verdi | Musopen | [File:Giuseppe Verdi - Anvil Chorus.ogg](https://commons.wikimedia.org/wiki/File:Giuseppe_Verdi_-_Anvil_Chorus.ogg) |
| La traviata: Libiamo ne’ lieti calici | Giuseppe Verdi | Musopen | [File:La Traviata - Act 1 - Libiamo ne' lieti calici.ogg](https://commons.wikimedia.org/wiki/File:La_Traviata_-_Act_1_-_Libiamo_ne%27_lieti_calici.ogg) |
| Lohengrin: Bridal Chorus | Richard Wagner | Musopen | [File:Richard Wagner - Treulich geführt.ogg](https://commons.wikimedia.org/wiki/File:Richard_Wagner_-_Treulich_gef%C3%BChrt.ogg) |
| Flight of the Bumblebee | Nikolai Rimsky-Korsakov | United States Army Band | [File:Rimsky-Korsakov - flight of the bumblebee.oga](https://commons.wikimedia.org/wiki/File:Rimsky-Korsakov_-_flight_of_the_bumblebee.oga) |
| Symphony No. 94 “Surprise”: Andante | Joseph Haydn | Serge Koussevitzky and the Boston Symphony Orchestra | [File:Haydn; Symphony No. 94 "Surprise", 2. Andante.ogg](https://commons.wikimedia.org/wiki/File:Haydn;_Symphony_No._94_%22Surprise%22,_2._Andante.ogg) |
| The Marriage of Figaro: Overture | Wolfgang Amadeus Mozart | Musopen | [File:Mozart, The Marriage of Figaro (overture).ogg](https://commons.wikimedia.org/wiki/File:Mozart,_The_Marriage_of_Figaro_(overture).ogg) |
| Grande valse brillante in E-flat major, Op. 18 | Frédéric Chopin | Olga Gurevich (via Musopen) | [File:Chopin - Grande valse brillante in E flat major, Op. 18.ogg](https://commons.wikimedia.org/wiki/File:Chopin_-_Grande_valse_brillante_in_E_flat_major,_Op._18.ogg) |
| Étude in C minor, Op. 25 No. 12 "Ocean" | Frédéric Chopin | Donald Betts (via Musopen) | [File:Frederic Chopin - etude no. 12 in c minor, op. 25.ogg](https://commons.wikimedia.org/wiki/File:Frederic_Chopin_-_etude_no._12_in_c_minor,_op._25.ogg) |
| The Four Seasons, Winter: Largo | Antonio Vivaldi | The Modena Chamber Orchestra (via Musopen) | [File:The Modena Chamber Orchestra - Vivaldi's Winter, RV 297 - II. Largo.ogg](https://commons.wikimedia.org/wiki/File:The_Modena_Chamber_Orchestra_-_Vivaldi%27s_Winter,_RV_297_-_II._Largo.ogg) |
| Hungarian Dance No. 1 in G minor | Johannes Brahms | Strolling Strings, United States Air Force Band | [File:Hungarian Dance No. 1 Brahms US Air Force Bands.ogg](https://commons.wikimedia.org/wiki/File:Hungarian_Dance_No._1_Brahms_US_Air_Force_Bands.ogg) |
| Academic Festival Overture, Op. 80 | Johannes Brahms | Musopen | [File:Johannes Brahms - academic festival overture, op. 80.ogg](https://commons.wikimedia.org/wiki/File:Johannes_Brahms_-_academic_festival_overture,_op._80.ogg) |
| Italian Concerto, BWV 971: First movement | Johann Sebastian Bach | Radek Materka (via Musopen) | [File:J. S. Bach - Italian Concerto, BWV. 971 - 1. Without tempo indication.ogg](https://commons.wikimedia.org/wiki/File:J._S._Bach_-_Italian_Concerto,_BWV._971_-_1._Without_tempo_indication.ogg) |
| Violin Partita No. 3 in E major: Preludio | Johann Sebastian Bach | Gordon Rowland, guitar (via Musopen) | [File:Johann Sebastian Bach - partita no. 3 in e major, bwv 1006 - 1. preludio.ogg](https://commons.wikimedia.org/wiki/File:Johann_Sebastian_Bach_-_partita_no._3_in_e_major,_bwv_1006_-_1._preludio.ogg) |
| Piano Concerto in A minor: Allegro affettuoso | Robert Schumann | Musopen | [File:Schumann - Piano Concerto in A minor Op.54 - I. Allegro.ogg](https://commons.wikimedia.org/wiki/File:Schumann_-_Piano_Concerto_in_A_minor_Op.54_-_I._Allegro.ogg) |
| Introduction and Rondo Capriccioso, Op. 28 | Camille Saint-Saëns | Skidmore College Orchestra (via Musopen) | [File:Camille Saint-Saens - introduction et rondo capriccioso, op. 28.ogg](https://commons.wikimedia.org/wiki/File:Camille_Saint-Saens_-_introduction_et_rondo_capriccioso,_op._28.ogg) |
| Der Freischütz: Overture | Carl Maria von Weber | Skidmore College Orchestra (via Musopen) | [File:Carl Maria von Weber - der freischutz, j. 277 - overture.ogg](https://commons.wikimedia.org/wiki/File:Carl_Maria_von_Weber_-_der_freischutz,_j._277_-_overture.ogg) |
| Asturias (Leyenda) | Isaac Albéniz | Musopen (guitar arrangement) | [File:Isaac Albeniz - suite espanola op. 47 - leyenda.ogg](https://commons.wikimedia.org/wiki/File:Isaac_Albeniz_-_suite_espanola_op._47_-_leyenda.ogg) |
| Carnival Overture, Op. 92 | Antonín Dvořák | United States Air Force Band (via Musopen), wind-band arrangement by Leigh Steiger | [File:Antonin Dvorak - carnival overture, op. 92.ogg](https://commons.wikimedia.org/wiki/File:Antonin_Dvorak_-_carnival_overture,_op._92.ogg) |
| Egmont Overture, Op. 84 | Ludwig van Beethoven | Musopen | [File:Beethoven EgmontOvertureOp.84 LudwigVanBeethoven-EgmontOvertureOp.84.ogg](https://commons.wikimedia.org/wiki/File:Beethoven_EgmontOvertureOp.84_LudwigVanBeethoven-EgmontOvertureOp.84.ogg) |
| Night on Bald Mountain | Modest Mussorgsky | Musopen | [File:Modest Mussorgsky - night on bald mountain.ogg](https://commons.wikimedia.org/wiki/File:Modest_Mussorgsky_-_night_on_bald_mountain.ogg) |
| William Tell Overture | Gioachino Rossini | United States Marine Band (transcription by Wenzel Sedlak) | [File:Gioachino Rossini, William Tell Overture (military band version, 2000).ogg](https://commons.wikimedia.org/wiki/File:Gioachino_Rossini,_William_Tell_Overture_(military_band_version,_2000).ogg) |
| Hungarian Rhapsody No. 2 | Franz Liszt | United States Navy Band (concert band arrangement) | [File:Hungarian Rhapsody No 2.ogg](https://commons.wikimedia.org/wiki/File:Hungarian_Rhapsody_No_2.ogg) |
| Te Deum: Prelude | Marc-Antoine Charpentier | Ian Dollins, organ (via Musopen) | [File:Charpentier, Te Deum (Prelude).ogg](https://commons.wikimedia.org/wiki/File:Charpentier,_Te_Deum_(Prelude).ogg) |
| Má vlast: Šárka | Bedřich Smetana | Musopen | [File:Bedrich Smetana - ma vlast - iii. sarka.ogg](https://commons.wikimedia.org/wiki/File:Bedrich_Smetana_-_ma_vlast_-_iii._sarka.ogg) |
| Für Elise | Ludwig van Beethoven | V. Gao (Wikimedia Commons) | [File:FurElise.ogg](https://commons.wikimedia.org/wiki/File:FurElise.ogg) |
| Toccata and Fugue in D minor, BWV 565 | Johann Sebastian Bach | Ashtar Moïra, organ | [File:Toccata et Fugue BWV565.ogg](https://commons.wikimedia.org/wiki/File:Toccata_et_Fugue_BWV565.ogg) |
| Canon in D | Johann Pachelbel | Michael Fischer v. Mollard | [File:Pachelbel's Canon per 3 violini e basso.ogg](https://commons.wikimedia.org/wiki/File:Pachelbel%27s_Canon_per_3_violini_e_basso.ogg) |
| Messiah: Hallelujah Chorus | George Frideric Handel | An oratorio chorus (Edison recording, 1916) | [File:Messiah Hallelujah Chorus 1916.ogg](https://commons.wikimedia.org/wiki/File:Messiah_Hallelujah_Chorus_1916.ogg) |
| Water Music: Alla Hornpipe | George Frideric Handel | Marine Chamber Orchestra, United States Marine Band | [File:Handel's Water Music - 12. Alla hornpipe - Chamber Orchestra - United States Marine Band.opus](https://commons.wikimedia.org/wiki/File:Handel%27s_Water_Music_-_12._Alla_hornpipe_-_Chamber_Orchestra_-_United_States_Marine_Band.opus) |
| Symphony No. 9: Ode to Joy | Ludwig van Beethoven | United States Navy Band (Anthem of Europe arrangement) | [File:Anthem of Europe (US Navy instrumental long version).ogg](https://commons.wikimedia.org/wiki/File:Anthem_of_Europe_(US_Navy_instrumental_long_version).ogg) |
| The Nutcracker: Dance of the Sugar Plum Fairy | Pyotr Ilyich Tchaikovsky | Free Classical Music (Wikimedia Commons, CC BY 3.0) | [File:Tchaikovsky - Dance of the Sugar Plum Fairy - The Nutcracker.ogg](https://commons.wikimedia.org/wiki/File:Tchaikovsky_-_Dance_of_the_Sugar_Plum_Fairy_-_The_Nutcracker.ogg) |
| Swan Lake: Scene | Pyotr Ilyich Tchaikovsky | London Philharmonic Orchestra, John Barbirolli, 1933 (public domain) | [File:Tchaikovsky Swan Lake Op.20 No.10. Scène.ogg](https://commons.wikimedia.org/wiki/File:Tchaikovsky_Swan_Lake_Op.20_No.10._Sc%C3%A8ne.ogg) |
| Slavonic Dance No. 2 in E minor, Op. 72 | Antonín Dvořák | Wikimedia Commons (public domain; Commons' ogg and mp3 transcodes of the wav) | [File:Dvorak Slavonic Dance Op 72, No. 2.wav](https://commons.wikimedia.org/wiki/File:Dvorak_Slavonic_Dance_Op_72,_No._2.wav) |
| Enigma Variations: Nimrod | Edward Elgar | Hallé Orchestra, John Barbirolli, 1947 (public domain) | [File:Elgar; Enigma variations, Theme IX. Nimrod.ogg](https://commons.wikimedia.org/wiki/File:Elgar;_Enigma_variations,_Theme_IX._Nimrod.ogg) |
| Scheherazade: The Young Prince and the Young Princess | Nikolai Rimsky-Korsakov | San Francisco Symphony, Pierre Monteux, 1942 (CC0) | [File:Rimsky-Korsakov. Scheherazade, Symphonic Suite, Op. 35 - 03 The Young Prince And Princess.ogg](https://commons.wikimedia.org/wiki/File:Rimsky-Korsakov._Scheherazade,_Symphonic_Suite,_Op._35_-_03_The_Young_Prince_And_Princess.ogg) |
| Ave Maria | Franz Schubert | Paul De Bra, accordion orchestra (CC BY 4.0) | [File:Schubert's Ave Maria, D.839 (accordion orchestra) - Paul De Bra.ogg](https://commons.wikimedia.org/wiki/File:Schubert%27s_Ave_Maria,_D.839_(accordion_orchestra)_-_Paul_De_Bra.ogg) |
| Hungarian Dance No. 5 | Johannes Brahms | Artur Nikisch, Welte-Mignon reproducing piano, 1906 | [File:Brahms nikisch hd5.ogg](https://commons.wikimedia.org/wiki/File:Brahms_nikisch_hd5.ogg) |
| Lullaby (Wiegenlied), Op. 49 No. 4 | Johannes Brahms | Ernestine Schumann-Heink, contralto, 1915 | [File:Brahms - Schumann-Heink - Wiegenlied (Berceuse) (1915).ogg](https://commons.wikimedia.org/wiki/File:Brahms_-_Schumann-Heink_-_Wiegenlied_(Berceuse)_(1915).ogg) |
| Pavane pour une infante défunte | Maurice Ravel | Thérèse Dussaut, piano, 1976 (CC BY-SA 2.0) | [File:Maurice Ravel - Thérèse Dussaut - Pavane pour une infante défunte.ogg](https://commons.wikimedia.org/wiki/File:Maurice_Ravel_-_Th%C3%A9r%C3%A8se_Dussaut_-_Pavane_pour_une_infante_d%C3%A9funte.ogg) |
| The Planets: Jupiter, the Bringer of Jollity | Gustav Holst | United States Air Force Heritage of America Band (wind band transcription) | [File:Holst The Planets Jupiter.ogg](https://commons.wikimedia.org/wiki/File:Holst_The_Planets_Jupiter.ogg) |
| Fantaisie-Impromptu, Op. 66 | Frédéric Chopin | Muriel Nguyen Xuan (CC BY-SA 4.0) | [File:Muriel-Nguyen-Xuan-Chopin-fantaisie-impromptu-opus66.ogg](https://commons.wikimedia.org/wiki/File:Muriel-Nguyen-Xuan-Chopin-fantaisie-impromptu-opus66.ogg) |
| Prelude in D-flat major, Op. 28 No. 15 “Raindrop” | Frédéric Chopin | Giorgi Latsabidze (public domain) | [File:Chopin Prelude Op 28 N 15 Giorgi Latsabidze performs.ogg](https://commons.wikimedia.org/wiki/File:Chopin_Prelude_Op_28_N_15_Giorgi_Latsabidze_performs.ogg) |
| Liebestraum No. 3 | Franz Liszt | Martha Goldstein (via Pandora Music, CC BY-SA 2.0) | [File:Franz Liszt - Liebestraum, Ab Major.ogg](https://commons.wikimedia.org/wiki/File:Franz_Liszt_-_Liebestraum,_Ab_Major.ogg) |
| Prelude in C-sharp minor, Op. 3 No. 2 | Sergei Rachmaninoff | Sergei Rachmaninoff, piano (public domain) | [File:Sergei Rachmaninoff performs Rachmaninoff's Prelude in C sharp minor, Op. 3.ogg](https://commons.wikimedia.org/wiki/File:Sergei_Rachmaninoff_performs_Rachmaninoff's_Prelude_in_C_sharp_minor,_Op._3.ogg) |
| Arabesque No. 1 | Claude Debussy | Patrizia Prati (CC BY-SA 4.0) | [File:Claude Debussy - Première Arabesque - Patrizia Prati.ogg](https://commons.wikimedia.org/wiki/File:Claude_Debussy_-_Première_Arabesque_-_Patrizia_Prati.ogg) |
| Flute Concertino in D major, Op. 107 | Cécile Chaminade | Alex Murray, flute, and Martha Goldstein, piano (via Pandora Music, CC BY-SA 2.0) | [File:Chaminade - Concertino.ogg](https://commons.wikimedia.org/wiki/File:Chaminade_-_Concertino.ogg) |
| Thaïs: Méditation | Jules Massenet | Bomsori Kim, violin, and Pallavi Mahidhara, piano (via Premiere Performances of Hong Kong, CC BY 3.0) | [File:Meditation from Thais - Bomsori Kim.opus](https://commons.wikimedia.org/wiki/File:Meditation_from_Thais_-_Bomsori_Kim.opus) |
| Viola Concerto in G major: Allegro | Georg Philipp Telemann | Elias Goldstein, viola, and the Advent Chamber Orchestra (via Pandora Music, CC BY-SA 2.0) | [File:Telemann - Viola Concerto Gmaj - 2. Allegro.ogg](https://commons.wikimedia.org/wiki/File:Telemann_-_Viola_Concerto_Gmaj_-_2._Allegro.ogg) |
| Recuerdos de la Alhambra | Francisco Tárrega | Carlo Alberto Boni, guitar (CC BY-SA 3.0) | [File:Recuerdos de la Alhambra.ogg](https://commons.wikimedia.org/wiki/File:Recuerdos_de_la_Alhambra.ogg) |

`mockups/` holds the design concepts explored for the site: `concept-*.html` for the first version,
`facts-concept-*.html` for the facts and paintings (Concept 4, Spotlight, was built), and
`facts.md`, the fact sheet with sources, and `story.md`, the story sheet with cue times and sources.
