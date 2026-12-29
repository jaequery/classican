import { track, type BeforeSendEvent } from "@vercel/analytics";

/** Seconds of music heard in one page load before `listen_10min` is sent. */
export const LONG_LISTEN = 10 * 60;

/** Everything classican sends besides page views. Never add an account id, email, name or comment text. */
type Events = {
  listen_start: { piece: string; place: "solo" | "hall" };
  listen_10min: undefined;
};
type Send = <E extends keyof Events>(name: E, data?: Events[E]) => void;

/** Send an event to Vercel Web Analytics. If that is blocked or broken, nothing happens. */
const send: Send = (name, data) => {
  try {
    // `track` drops events until the Analytics component has mounted; queue them as it would.
    window.va ??= (...params) => void (window.vaq ??= []).push(params);
    track(name, data);
  } catch {
    // Measuring never gets in the way of the music.
  }
};

/**
 * Follows one page load's listening and sends each event at most once. Music heard is measured
 * by how far the recording moves on, not by a clock, so pauses, stalls and the quiet between
 * pieces add nothing, and a background tab's sparse updates lose nothing.
 */
export function createListening(send: Send) {
  let started = false;
  let long = false;
  let heard = 0;
  let last: number | null = null;
  return {
    /** Music has begun to sound. */
    playing(piece: string, place: "solo" | "hall") {
      if (started) return;
      started = true;
      send("listen_start", { piece, place });
    },
    /** The recording is at `position` seconds; `audible` is false while muted or at zero volume. */
    at(position: number, audible: boolean) {
      if (audible && last !== null && position > last) heard += position - last;
      last = position;
      if (long || heard < LONG_LISTEN) return;
      long = true;
      send("listen_10min");
    },
    /** The position is about to jump (a seek or a new recording): the gap was not heard. */
    jump() {
      last = null;
    },
  };
}

/** This page load's listening. It outlives the player, so remounting it starts nothing again. */
export const listening = createListening(send);

/**
 * Lets one page view through per page load. The analytics component sends another whenever the
 * path changes, which the player does by itself as pieces change; that is not a new visit.
 */
export function createPageViewFilter() {
  let viewed = false;
  return (event: BeforeSendEvent): BeforeSendEvent | null => {
    if (event.type !== "pageview") return event;
    if (viewed) return null;
    viewed = true;
    return event;
  };
}
