"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { pieceId, type Site } from "@/lib/site";
import { formatCount, type Me } from "@/lib/social";
import { AuthDialog, type AuthMode } from "./AuthDialog";
import { Comments } from "./Comments";
import { Player } from "./Player";
import { Scene } from "./Scene";
import { UpdateBar } from "./UpdateBar";
import { usePieceSocial } from "./usePieceSocial";
import { WallLabel } from "./WallLabel";

/**
 * The painting and its wall label follow the piece the player has loaded; its facts only rotate while music plays,
 * and a piece with a story turns its painting to each scene as the music reaches it.
 * Its likes and comments follow it too: anyone can read them, and signed-in listeners can add their own.
 */
export function Studio({ site }: { site: Site }) {
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(0);
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [auth, setAuth] = useState<AuthMode | null>(null);
  // One side panel at a time: the piece's details or its comments.
  const [panel, setPanel] = useState<"details" | "comments" | null>(null);
  const commentsId = useId();
  const detailsId = useId();
  const clock = useRef(0);
  const track = site.tracks[index];

  useEffect(() => {
    fetch("/api/me", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<Me | null>) : null))
      .then(setMe, () => setMe(null));
  }, []);

  const signedOut = useCallback(() => {
    setMe(null);
    setAuth("signin");
  }, []);
  const signOut = useCallback(() => {
    fetch("/api/auth/logout", { method: "POST" }).finally(() => setMe(null));
  }, []);
  const closeComments = useCallback(() => setPanel((p) => (p === "comments" ? null : p)), []);
  const closeDetails = useCallback(() => setPanel((p) => (p === "details" ? null : p)), []);
  const toggle = (which: "details" | "comments") => setPanel((p) => (p === which ? null : which));

  const social = usePieceSocial(pieceId(track), Boolean(me), signedOut);
  const { data } = social;

  const actions = (
    <>
      <button
        type="button"
        className={data?.liked ? "control count like-toggle liked" : "control count like-toggle"}
        aria-pressed={Boolean(data?.liked)}
        onClick={() => (me ? social.toggleLike() : setAuth("signin"))}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M10 17.2 8.9 16.2C4.8 12.5 2 10 2 6.9 2 4.4 4 2.5 6.4 2.5c1.4 0 2.7.6 3.6 1.7.9-1.1 2.2-1.7 3.6-1.7C16 2.5 18 4.4 18 6.9c0 3.1-2.8 5.6-6.9 9.3z" />
        </svg>
        <span className="visually-hidden">{data?.liked ? "Liked" : "Like"}</span>
        <span className="tally">{data ? formatCount(data.likes) : ""}</span>
      </button>
      <button
        type="button"
        className="control count comments-toggle"
        aria-expanded={panel === "comments"}
        aria-controls={commentsId}
        onClick={() => toggle("comments")}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M3.5 4.5h13v8.5H8.5L5 16v-3H3.5z" />
        </svg>
        <span className="visually-hidden">Comments</span>
        <span className="tally">{data ? formatCount(data.comments.length) : ""}</span>
      </button>
    </>
  );

  const details = (
    <button
      type="button"
      className="control details-toggle"
      aria-label="Piece & recording details"
      aria-expanded={panel === "details"}
      aria-controls={detailsId}
      onClick={() => toggle("details")}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="7.25" />
        <path d="M10 9v5M10 6.2v.1" />
      </svg>
    </button>
  );

  const composer = site.composers[track.composer];

  return (
    <>
      <Scene
        playing={playing}
        piece={pieceId(track)}
        painting={track.painting}
        facts={track.facts}
        story={track.story}
        clock={clock}
        factSeconds={site.factSeconds}
      />
      {site.update && <UpdateBar update={site.update} />}
      <WallLabel id={detailsId} open={panel === "details"} onClose={closeDetails} track={track} composer={composer} />
      <Comments
        id={commentsId}
        open={panel === "comments"}
        onClose={closeComments}
        title={track.title}
        me={me}
        data={data}
        status={social.status}
        onRetry={social.reload}
        onAuth={setAuth}
        onSignOut={signOut}
        addComment={social.addComment}
        removeComment={social.removeComment}
      />
      <Player
        tracks={site.tracks}
        index={index}
        onPlayingChange={setPlaying}
        onTrackChange={setIndex}
        actions={actions}
        dates={`${composer.born}–${composer.died}`}
        details={details}
        clock={clock}
      />
      <AuthDialog mode={auth} onModeChange={setAuth} onSignedIn={setMe} />
      <p className={social.message ? "notice" : "visually-hidden"} role="status">
        {social.message}
      </p>
    </>
  );
}
