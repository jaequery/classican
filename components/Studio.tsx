"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { momentAt, timetable } from "@/lib/concert";
import { durations } from "@/lib/durations";
import { pieceId, piecePath, type Site } from "@/lib/site";
import { formatCount, type Me } from "@/lib/social";
import { AuthDialog, type AuthMode } from "./AuthDialog";
import { Comments } from "./Comments";
import { Hall } from "./Hall";
import { Player, type Live } from "./Player";
import { Scene } from "./Scene";
import { UpdateBar } from "./UpdateBar";
import { useHall } from "./useHall";
import { usePieceSocial } from "./usePieceSocial";
import { useShare } from "./useShare";
import { WallLabel } from "./WallLabel";

/**
 * The painting and its wall label follow the piece the player has loaded; its facts only rotate while music plays,
 * and a piece with a story turns its painting to each scene as the music reaches it.
 * Its likes and comments follow it too: anyone can read them, and signed-in listeners can add their own.
 * The site opens on solo shuffle; "Tonight's concert" opens the hall, where everyone hears one programme
 * at the same moment, and a link ending in `?hall` opens it directly.
 * A piece's own page passes `first`, the piece to open on; its address then follows the music.
 */
export function Studio({ site, first }: { site: Site; first?: number }) {
  const [playing, setPlaying] = useState(false);
  const [hasPlayed, setHasPlayed] = useState(false);
  const [inHall, setInHall] = useState(false);
  const remote = useRef<{ play: () => void } | null>(null);
  const [index, setIndex] = useState(first ?? 0);
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [auth, setAuth] = useState<AuthMode | null>(null);
  // One side panel at a time: the piece's details or its comments.
  const [panel, setPanel] = useState<"details" | "comments" | null>(null);
  const commentsId = useId();
  const detailsId = useId();
  const clock = useRef(0);
  const track = site.tracks[index];

  const hall = useHall(inHall);
  const { now } = hall;
  const table = useMemo(() => timetable(site.programmes, durations), [site.programmes]);
  const byId = useMemo(() => new Map(site.tracks.map((t, i) => [pieceId(t), i])), [site.tracks]);
  /** What the hall is playing at this moment, as the player needs it. */
  const live = useCallback((): Live => {
    const m = momentAt(now(), table);
    const index = byId.get(m.slot.id) ?? null;
    return m.phase === "playing" ? { index, offset: m.offset, playing: true } : { index, offset: 0, playing: false };
  }, [byId, now, table]);

  // A shared link opens the hall directly.
  useEffect(() => {
    if (new URLSearchParams(location.search).has("hall")) setInHall(true);
  }, []);
  useEffect(() => {
    if (playing) setHasPlayed(true);
  }, [playing]);

  const enterHall = (on: boolean) => {
    setInHall(on);
    const url = new URL(location.href);
    if (on) url.searchParams.set("hall", "");
    else url.searchParams.delete("hall");
    history.replaceState(history.state, "", url.pathname + url.search.replace(/=(&|$)/g, "$1") + url.hash);
  };

  // On a piece's page the address names the piece now playing, without a Back entry for each and
  // without a navigation, so the player is never remounted. In the hall it stays as it is.
  const path = piecePath(track);
  useEffect(() => {
    if (first === undefined || inHall || location.pathname === path) return;
    history.replaceState(history.state, "", path + location.search + location.hash);
  }, [first, inHall, path]);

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

  const { share, note: shareNote } = useShare();
  const shareLabel = inHall ? "Share the concert" : "Share this piece";
  const shareNow = (from: HTMLElement | null) =>
    share(
      inHall
        ? { title: `Tonight’s concert · ${site.name}`, url: `${location.origin}/?hall` }
        : { title: `${track.title} · ${track.composer} · ${site.name}`, url: location.origin + path },
      from,
    );
  const shareIcon = (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M10 12.5V3M6.5 6 10 2.5 13.5 6M6 9H4.5v8h11V9H14" />
    </svg>
  );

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
      <button type="button" className="control share-toggle" aria-label={shareLabel} onClick={(e) => shareNow(e.currentTarget)}>
        {shareIcon}
        <span className="control-hint" aria-hidden="true">{shareLabel}</span>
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

  const door = (
    <button
      type="button"
      className={inHall ? "control hall-door leave" : "control hall-door"}
      onClick={() => enterHall(!inHall)}
    >
      {inHall ? "Leave the hall" : "Tonight’s concert"}
    </button>
  );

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
        stage={inHall}
      />
      {inHall && (
        <Hall table={table} now={now} listeners={hall.listeners} playing={playing} hasPlayed={hasPlayed} onSeat={() => remote.current?.play()} />
      )}
      {site.update && !inHall && <UpdateBar update={site.update} />}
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
        first={first}
        index={index}
        onPlayingChange={setPlaying}
        onTrackChange={setIndex}
        actions={actions}
        menuItem={(close) => (
          <button type="button" className="menu-share" onClick={() => shareNow(close())}>
            {shareIcon}
            {shareLabel}
          </button>
        )}
        dates={`${composer.born}–${composer.died}`}
        details={details}
        clock={clock}
        live={inHall ? live : null}
        remote={remote}
        door={door}
      />
      {shareNote}
      <AuthDialog mode={auth} onModeChange={setAuth} onSignedIn={setMe} />
      <p className={social.message ? "notice" : "visually-hidden"} role="status">
        {social.message}
      </p>
    </>
  );
}
