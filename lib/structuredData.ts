// What search engines are told about each page, as schema.org JSON-LD. Only what lib/site.ts says for certain:
// places are left out because many are "probably", and a year is given only when it is a plain one.

import { composerPath, fullUrl, piecePath, site, type ComposerName, type Track } from "./site";

const context = "https://schema.org";

function person(name: ComposerName) {
  const { born, died, birthplace } = site.composers[name];
  const url = fullUrl(composerPath(name));
  return {
    "@type": "Person",
    "@id": `${url}#person`,
    name,
    url,
    birthDate: String(born),
    deathDate: String(died),
    birthPlace: { "@type": "Place", name: birthplace },
  };
}

export function composerData(name: ComposerName) {
  const { money, also } = site.composers[name];
  return { "@context": context, ...person(name), description: `${money} ${also}` };
}

export function pieceData(track: Track) {
  const url = fullUrl(piecePath(track));
  const { year } = track.details;
  return {
    "@context": context,
    "@type": "MusicComposition",
    "@id": `${url}#composition`,
    name: track.title,
    url,
    description: track.facts[0].text,
    ...(/^\d{4}$/.test(year) && { dateCreated: year }),
    composer: person(track.composer),
    recordedAs: {
      "@type": "MusicRecording",
      "@id": `${url}#recording`,
      name: track.title,
      url,
      // A credit line, not `byArtist`: many name an archive or an arranger as well as the player.
      creditText: track.performer,
      sameAs: track.source,
      audio: { "@type": "AudioObject", contentUrl: track.mp3, encodingFormat: "audio/mpeg" },
      recordingOf: { "@id": `${url}#composition` },
    },
  };
}
