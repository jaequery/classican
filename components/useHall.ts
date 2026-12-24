"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HEARTBEAT_SECONDS } from "@/lib/hall";

const ID_KEY = "classican:hall-id";

/** This tab's random id: kept for the tab's life, so a reload is still one seat. */
function tabId() {
  try {
    const saved = sessionStorage.getItem(ID_KEY);
    if (saved) return saved;
    const id = crypto.randomUUID();
    sessionStorage.setItem(ID_KEY, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

/**
 * While `inside`, check in with the hall every `HEARTBEAT_SECONDS` and keep the
 * server's clock: `now()` is the time every listener agrees on. `listeners` is how
 * many are in the hall, this tab included, or null if it couldn't be counted.
 */
export function useHall(inside: boolean) {
  const [listeners, setListeners] = useState<number | null>(null);
  // Server time minus this device's, from the check-in with the quickest round trip so far.
  const skew = useRef({ offset: 0, rtt: Infinity });
  const id = useRef<string | null>(null);

  const now = useCallback(() => Date.now() + skew.current.offset, []);

  useEffect(() => {
    if (!inside) return;
    id.current ??= tabId();
    const body = (leave = false) => JSON.stringify(leave ? { id: id.current, leave: "1" } : { id: id.current });
    let gone = false;
    const beat = async () => {
      const sent = Date.now();
      try {
        const res = await fetch("/api/hall", { method: "POST", headers: { "content-type": "application/json" }, body: body(), cache: "no-store" });
        const back = Date.now();
        const json = (await res.json().catch(() => null)) as { now?: number; listeners?: number | null } | null;
        if (gone) return;
        if (res.ok && typeof json?.now === "number") {
          // A quick answer pins the clock tightly; a slow one only helps if nothing better is known.
          const rtt = back - sent;
          if (rtt <= skew.current.rtt * 1.5 || rtt < 400) skew.current = { offset: json.now - (sent + back) / 2, rtt: Math.min(rtt, skew.current.rtt) };
        }
        setListeners(res.ok && typeof json?.listeners === "number" ? json.listeners : null);
      } catch {
        if (!gone) setListeners(null);
      }
    };
    beat();
    // A second check-in soon after the first sharpens the clock.
    const again = window.setTimeout(beat, 3000);
    const timer = window.setInterval(beat, HEARTBEAT_SECONDS * 1000);
    const goodbye = () => {
      const blob = new Blob([body(true)], { type: "application/json" });
      if (!navigator.sendBeacon?.("/api/hall", blob)) {
        fetch("/api/hall", { method: "POST", headers: { "content-type": "application/json" }, body: body(true), keepalive: true }).catch(() => {});
      }
    };
    // Closing the tab or going back leaves the hall; coming back from the cache rejoins it.
    const onShow = (e: PageTransitionEvent) => e.persisted && beat();
    addEventListener("pagehide", goodbye);
    addEventListener("pageshow", onShow);
    return () => {
      gone = true;
      window.clearTimeout(again);
      window.clearInterval(timer);
      removeEventListener("pagehide", goodbye);
      removeEventListener("pageshow", onShow);
      goodbye();
      setListeners(null);
    };
  }, [inside]);

  return { listeners, now };
}
