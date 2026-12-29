import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { CARD_SIZE, cardPicture, PAINTING_BOTTOM, type Card } from "@/lib/card";
import { site } from "@/lib/site";

// The image renderer can't read WOFF2, so the cards have WOFF copies of the site's serifs;
// "latin-ext" holds the letters in names like Dvořák.
const font = async (name: string, file: string) => ({
  name,
  data: await readFile(path.join(process.cwd(), "app/fonts", file)),
  weight: 600 as const,
  style: "normal" as const,
});
const fonts = Promise.all([
  font("Title", "PlayfairDisplay-SemiBold-latin.woff"),
  font("Title Ext", "PlayfairDisplay-SemiBold-latin-ext.woff"),
  font("Text", "SourceSerif4-SemiBold-latin.woff"),
  font("Text Ext", "SourceSerif4-SemiBold-latin-ext.woff"),
]);

/** The 1200×630 picture a shared link shows: the painting, and beneath it what it is. */
export async function shareCard({ painting, title, byline }: Card) {
  const { width, height } = CARD_SIZE;
  const picture = `data:image/png;base64,${cardPicture(painting).toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ display: "flex", width, height, color: "#fafafa" }}>
        <img src={picture} width={width} height={height} alt="" style={{ position: "absolute", left: 0, top: 0 }} />
        <div
          style={{
            position: "absolute",
            left: 48,
            right: 48,
            top: PAINTING_BOTTOM,
            bottom: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
          }}
        >
          <div style={{ fontFamily: "Title, Title Ext", fontSize: title.length > 60 ? 30 : title.length > 44 ? 38 : 46, lineHeight: 1.2 }}>{title}</div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4, fontFamily: "Text, Text Ext", fontSize: 30, color: "#e0d6c2" }}>
            <span>{byline}</span>
            <span>{site.name}</span>
          </div>
        </div>
      </div>
    ),
    { ...CARD_SIZE, fonts: await fonts },
  );
}
