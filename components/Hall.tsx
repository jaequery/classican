"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
  if (others <= 0) return "You have the hall to yourself.";
  return `${others.toLocaleString("en")} ${others === 1 ? "person is" : "people are"} in the hall with you.`;
}

/** The line under the programme's title: where the concert is, and when what comes next begins. */
function placeText(m: Moment, count: number) {
  const n = m.slot.piece + 1;
  if (m.phase === "playing") return `${n} of ${count} in the programme.`;
  if (m.phase === "pause") return `${n} of ${count} begins in ${clockText(m.startsIn)}.`;
  return `The curtain rises in ${clockText(m.startsIn)}.`;
}

type Seat = { x: number; y: number; size: number; row: number; you: boolean };
// Back to front, as fractions of the audience's height: where the heads sit, and how big.
const ROWS = [
  { y: 0.36, size: 0.09, fill: "#17111a", edge: 0.35 },
  { y: 0.56, size: 0.127, fill: "#0f0b12", edge: 0.22 },
  { y: 0.79, size: 0.176, fill: "#080609", edge: 0.1 },
];
const PHONE_ROW = { y: 0.5, size: 0.3, fill: "#100c13", edge: 0.28 };

/**
 * Every seat the audience has room for at this size, best first: the middle of the
 * front row, then outward and back. The first is yours.
 */
function seats(w: number, h: number): Seat[] {
  const rows = w < 600 ? [PHONE_ROW] : ROWS;
  let r = 7;
  const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const all: (Seat & { score: number })[] = [];
  rows.forEach((row, i) => {
    const size = row.size * h;
    const count = Math.max(1, Math.floor(w / (size * 2.2)));
    for (let k = 0; k < count; k++) {
      const x = ((k + 0.5) * w) / count + (rand() - 0.5) * size * 0.45;
      const y = row.y * h + (rand() - 0.5) * size * 0.25;
      const front = rows.length - 1 - i; // 0 for the front row
      all.push({ x, y, size: size * (0.9 + rand() * 0.2), row: i, you: false, score: Math.abs(x - w / 2) / w + front * 0.05 });
    }
  });
  all.sort((a, b) => a.score - b.score);
  if (all[0]) all[0].you = true;
  return all;
}

/**
 * Tonight's concert: red curtains framing the stage the painting is on, the programme
 * above, and along the bottom one head for each person really in the hall (you among
 * them), as many as fit; the words give the true number. The curtains open on entry
 * and close between programmes. Everything is drawn here, in code.
 */
export function Hall({ table, now, listeners, playing, hasPlayed, onSeat }: Props) {
  const [moment, setMoment] = useState(() => momentAt(now(), table));
  const [raised, setRaised] = useState(false);
  const audienceRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const tick = () => setMoment(momentAt(now(), table));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [now, table]);

  // The curtains are drawn closed as you come in, then open.
  useEffect(() => {
    let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => setRaised(true))));
    return () => cancelAnimationFrame(frame);
  }, []);

  useLayoutEffect(() => {
    const el = audienceRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setSize({ w: Math.round(r.width), h: Math.round(r.height) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const room = useMemo(() => seats(size.w, size.h), [size.w, size.h]);
  // Never invent people: you, and the others counted, as many as there are seats.
  const present = room.slice(0, Math.min(room.length, Math.max(1, listeners ?? 1)));
  const rows = size.w < 600 ? [PHONE_ROW] : ROWS;
  const programme = table.programmes[moment.slot.programme];
  const open = raised && moment.phase !== "interval";
  const people = audienceText(listeners);

  return (
    <div className="hall" data-curtain={open ? "open" : "closed"}>
      <div className="curtain left" aria-hidden="true" />
      <div className="curtain right" aria-hidden="true" />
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
      <svg ref={audienceRef} className="hall-audience" viewBox={`0 0 ${size.w || 1} ${size.h || 1}`} aria-hidden="true">
        {rows.map((row, i) => (
          <g key={i} fill={row.fill} stroke="#8ea6cc" strokeOpacity={row.edge} strokeWidth={1.5}>
            {present
              .filter((s) => s.row === i)
              .map((s, k) => {
                const q = s.size;
                const base = size.h + 12;
                return (
                  <g key={k} className={s.you ? "you" : undefined}>
                    <path
                      d={`M${s.x - q * 1.25} ${base}C${s.x - q * 1.25} ${s.y + q * 0.9} ${s.x - q * 0.5} ${s.y + q * 0.75} ${s.x} ${s.y + q * 0.72}S${s.x + q * 1.25} ${s.y + q * 0.9} ${s.x + q * 1.25} ${base}Z`}
                    />
                    <ellipse cx={s.x} cy={s.y} rx={q * 0.5} ry={q * 0.64} />
                  </g>
                );
              })}
          </g>
        ))}
      </svg>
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
