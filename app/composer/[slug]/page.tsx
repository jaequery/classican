import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { CARD_SIZE, pieceCard } from "@/lib/card";
import { composerBySlug, composerPath, composerSlug, composersWithPieces, piecePath, piecesBy, site } from "@/lib/site";
import { composerData } from "@/lib/structuredData";

type Props = { params: Promise<{ slug: string }> };

// Every composer with a piece has a page, made when the site is built; any other slug is a 404.
export const dynamicParams = false;
export const generateStaticParams = () => composersWithPieces.map((name) => ({ slug: composerSlug(name) }));

async function nameOf({ params }: Props) {
  return composerBySlug((await params).slug) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const name = await nameOf(props);
  const { born, died, origin, birthplace, also } = site.composers[name];
  const [first, ...others] = piecesBy(name);
  const more = others.length ? ` and ${others.length} more ${others.length === 1 ? "piece" : "pieces"}` : "";
  const title = `${name} (${born}–${died}) · Music and life · ${site.name}`;
  const description = `Listen to ${first.title}${more} by ${name}, ${origin} composer, born in ${birthplace}. ${also}`;
  return {
    title,
    description,
    alternates: { canonical: composerPath(name) },
    openGraph: {
      type: "website",
      siteName: site.name,
      title,
      description,
      url: composerPath(name),
      images: [{ url: `${piecePath(first)}/card.png`, ...CARD_SIZE, type: "image/png", alt: pieceCard(first).alt }],
    },
  };
}

/** Who a composer was, and their pieces to listen to. Plain links, so each visit to a piece loads the player afresh. */
export default async function ComposerPage(props: Props) {
  const name = await nameOf(props);
  const composer = site.composers[name];
  return (
    <main className="about">
      <JsonLd data={composerData(name)} />
      <a className="about-home" href="/">
        {site.name}
      </a>
      <h1>{name}</h1>
      <p className="about-dates">
        {composer.origin}, {composer.born}–{composer.died}. Born in {composer.birthplace}.
      </p>
      <p className="about-life">
        {composer.money} {composer.also}
      </p>
      <h2>Listen</h2>
      <ul>
        {piecesBy(name).map((track) => (
          <li key={piecePath(track)}>
            <a href={piecePath(track)}>
              <span className="about-piece">{track.title}</span>
              <span className="about-meta">
                {track.details.year} · {track.details.instruments}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
