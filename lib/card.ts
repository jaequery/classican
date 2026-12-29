import { deflateSync } from "node:zlib";
import { ART_H, ART_W, paintings, type PaintingId } from "./paintings";
import { Raster } from "./raster";
import { site, type Track } from "./site";

// The picture a shared link shows. It is made from the painting's own drawing code: the
// whole 160×100 painting at `K` times its size, on a larger, darkened copy of itself, as
// in solo listening. Every art pixel becomes a whole square, so the edges stay hard.
// app/shareCard.tsx sets the words beneath it.

export const CARD_SIZE = { width: 1200, height: 630 };
const K = 5;
const SURROUND_K = 8;
const SURROUND_SHADE = 0.22;
const WORDS_SHADE = 0.13; // darker still beneath the words
/** The painting hangs from the card's top edge; the words go below this line. */
export const PAINTING_BOTTOM = ART_H * K;

export type Card = { painting: PaintingId; title: string; byline: string; alt: string };

const pictureOf = (id: PaintingId) => paintings.find((p) => p.id === id)!;

export const pieceCard = (track: Track): Card => ({
  painting: track.painting,
  title: track.title,
  byline: track.composer,
  alt: `${track.title} by ${track.composer}. ${pictureOf(track.painting).alt}`,
});

export const siteCard: Card = {
  painting: site.tracks[0].painting,
  title: site.tagline,
  byline: "",
  alt: `${site.name}. ${pictureOf(site.tracks[0].painting).alt}`,
};

/** The card's picture, without its words, as a PNG. */
export function cardPicture(id: PaintingId) {
  const { width, height } = CARD_SIZE;
  const painting = pictureOf(id);
  const art = new Raster(ART_W, ART_H);
  painting.render(art, { t: 30, still: true });

  const colors = painting.colors.map((hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  });
  const left = (width - ART_W * K) / 2;
  const surroundLeft = (ART_W * SURROUND_K - width) / 2;
  const surroundTop = (ART_H * SURROUND_K - height) / 2;

  // PNG scanlines: a filter byte (0, none), then RGB.
  const stride = 1 + width * 3;
  const rows = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const shade = y < PAINTING_BOTTOM ? SURROUND_SHADE : WORDS_SHADE;
    for (let x = 0; x < width; x++) {
      const px = Math.floor((x - left) / K);
      const py = Math.floor(y / K);
      const whole = px >= 0 && px < ART_W && py < ART_H;
      const cell = whole
        ? py * ART_W + px
        : Math.floor((y + surroundTop) / SURROUND_K) * ART_W + Math.floor((x + surroundLeft) / SURROUND_K);
      const rgb = colors[art.buf[cell]];
      const at = y * stride + 1 + x * 3;
      for (let c = 0; c < 3; c++) rows[at + c] = whole ? rgb[c] : Math.round(rgb[c] * shade);
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8 bits a channel, RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function chunk(type: string, data: Buffer) {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

// node:zlib has its own crc32 only from Node 22.
function crc32(bytes: Buffer) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
