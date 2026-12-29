"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SHOWN_FOR = 2600; // milliseconds "Link copied" stays up

type Shared = { title: string; url: string };

/**
 * Sharing a link: the device's own share sheet on touch screens, otherwise the clipboard.
 * `note` says how it went, above the player: "Link copied" for a moment, or, if the browser
 * refuses, the link itself to copy by hand until it is dismissed.
 */
export function useShare() {
  const [copied, setCopied] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const timer = useRef(0);
  const field = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  // Ready to copy: the link is focused and selected as it appears.
  useEffect(() => {
    if (refused) field.current?.select();
  }, [refused]);

  /** Share `url`; `from` is the control to return focus to if the link has to be shown. */
  const share = useCallback(async ({ title, url }: Shared, from: HTMLElement | null) => {
    window.clearTimeout(timer.current);
    // Cleared first, so a second copy is announced again.
    setCopied(false);
    setRefused(null);
    opener.current = from;
    if (typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return; // the listener changed their mind
        // The sheet would not open: copy instead.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      timer.current = window.setTimeout(() => setCopied(false), SHOWN_FOR);
    } catch {
      setRefused(url);
    }
  }, []);

  const dismiss = () => {
    setRefused(null);
    opener.current?.focus();
  };

  const note = (
    <>
      <p className={copied ? "notice" : "visually-hidden"} role="status">
        {copied ? "Link copied" : ""}
      </p>
      {refused && (
        <div
          className="notice share-link"
          role="group"
          aria-label="Copy the link"
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            e.stopPropagation();
            dismiss();
          }}
        >
          <label>
            Your browser didn’t allow copying. Here is the link:
            <input ref={field} type="text" readOnly value={refused} onFocus={(e) => e.currentTarget.select()} />
          </label>
          <button type="button" className="control" aria-label="Close" onClick={dismiss}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>
      )}
    </>
  );

  return { share, note };
}
