import { shareCard } from "@/app/shareCard";
import { pieceCard } from "@/lib/card";
import { pieceId, pieceIndex, site } from "@/lib/site";

// Every piece's card is drawn when the site is built; any other id is a 404.
export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => site.tracks.map((track) => ({ id: pieceId(track) }));

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const index = pieceIndex((await params).id);
  if (index === undefined) return new Response("Not found", { status: 404 });
  return shareCard(pieceCard(site.tracks[index]));
}
