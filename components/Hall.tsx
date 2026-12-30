"use client";

import { useEffect, useState } from "react";
import { momentAt, type Moment, type Timetable } from "@/lib/concert";

type Props = {
  table: Timetable;
  /** Server-corrected time, the clock every listener in the hall shares. */
  now: () => number;
  /** How many are in the hall, this listener included; null if it couldn't be counted. */
  listeners: number | null;
  playing: boolean;
  hasPlayed: boolean;
  /** Start the music (browsers need a tap before sound). */
  onSeat: () => void;
};

const clockText = (seconds: number) => {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** The true number, said warmly; nothing if it isn't known. */
export function audienceText(listeners: number | null) {
  if (listeners === null) return "";
  const others = listeners - 1;
  if (others <= 0) return "Just you listening right now.";
  return `${others.toLocaleString("en")} ${others === 1 ? "person is" : "people are"} listening with you right now.`;
}

/** The line under the programme's title: where the concert is, and when what comes next begins. */
function placeText(m: Moment, count: number) {
  const n = m.slot.piece + 1;
  if (m.phase === "playing") return `${n} of ${count} in the programme.`;
  if (m.phase === "pause") return `${n} of ${count} begins in ${clockText(m.startsIn)}.`;
  return `The next concert begins in ${clockText(m.startsIn)}.`;
}

/**
 * Tonight's concert: the programme above, and behind the framed painting a full opera
 * house. The house is a photograph from 1937, captioned as one and never offered as
 * who is here now: the words above give the true number. It is only fetched on coming
 * in, and fades up once loaded; if it can't be had, the hall is simply dark.
 * Between programmes the painting goes dark in its frame (in CSS, by `data-phase`).
 */
export function Hall({ table, now, listeners, playing, hasPlayed, onSeat }: Props) {
  const [moment, setMoment] = useState(() => momentAt(now(), table));
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const tick = () => setMoment(momentAt(now(), table));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [now, table]);

  const programme = table.programmes[moment.slot.programme];
  const people = audienceText(listeners);

  return (
    <div className="hall" data-phase={moment.phase}>
      <picture className="hall-house" data-ready={ready || undefined}>
        <source media="(max-width: 720px)" srcSet="/hall/house-phone.webp" />
        <img
          src="/hall/house.webp"
          alt="A full opera house seen from the stage, its stalls and tiers of boxes crowded with people in evening dress, with a grand piano in front."
          onLoad={() => setReady(true)}
          onError={() => setReady(false)}
        />
      </picture>
      {ready && (
        <p className="hall-caption">
          <span className="hall-caption-long">The house: Metropolitan Opera, New York, 28 November 1937</span>
          <span className="hall-caption-short">Metropolitan Opera, New York, 1937</span>
        </p>
      )}
      <header className="hall-header">
        <p className="hall-title">
          {moment.phase === "interval" ? "Next: " : "Tonight: "}
          {programme.title}
        </p>
        <p className="hall-place">
          {placeText(moment, programme.pieces.length)}
          {people && ` ${people}`}
        </p>
      </header>
      {!playing && (
        <div className="hall-seat">
          <button type="button" className="button hall-seat-button" onClick={onSeat}>
            {hasPlayed ? "Rejoin the concert" : "Take your seat"}
          </button>
        </div>
      )}
    </div>
  );
}
