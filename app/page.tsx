import type { Metadata } from "next";
import { Studio } from "@/components/Studio";
import { site } from "@/lib/site";

// The concert hall's link, `/?hall`, is this same page, so it shares this address.
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  return (
    <main>
      <h1 className="visually-hidden">
        {site.name}: {site.tagline}
      </h1>
      <Studio site={site} />
      <noscript>
        <p className="noscript">The player needs JavaScript to play music.</p>
      </noscript>
    </main>
  );
}
