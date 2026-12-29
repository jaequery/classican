import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { Studio } from "@/components/Studio";
import { CARD_SIZE, pieceCard } from "@/lib/card";
import { pieceId, pieceIndex, piecePath, site } from "@/lib/site";
import { pieceData } from "@/lib/structuredData";

type Props = { params: Promise<{ id: string }> };

// Every piece has a page, made when the site is built; any other id is a 404.
export const dynamicParams = false;
export const generateStaticParams = () => site.tracks.map((track) => ({ id: pieceId(track) }));

async function indexOf({ params }: Props) {
  return pieceIndex((await params).id) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const track = site.tracks[await indexOf(props)];
  // The same words the player puts in the tab.
  const title = `${track.title} · ${track.composer} · ${site.name}`;
  const description = `Listen to ${track.title} by ${track.composer}, with its own painting. ${track.facts[0].text}`;
  return {
    title,
    description,
    alternates: { canonical: piecePath(track) },
    openGraph: {
      type: "website",
      siteName: site.name,
      title,
      description,
      url: piecePath(track),
      images: [{ url: `${piecePath(track)}/card.png`, ...CARD_SIZE, type: "image/png", alt: pieceCard(track).alt }],
    },
  };
}

/** The same studio as the front page, opened on one piece. */
export default async function Piece(props: Props) {
  const index = await indexOf(props);
  const track = site.tracks[index];
  return (
    <main>
      <JsonLd data={pieceData(track)} />
      <h1 className="visually-hidden">
        {track.title} by {track.composer} · {site.name}
      </h1>
      <Studio site={site} first={index} />
      <noscript>
        <p className="noscript">The player needs JavaScript to play music.</p>
      </noscript>
    </main>
  );
}
