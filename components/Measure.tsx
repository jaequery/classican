"use client";

import { Analytics } from "@vercel/analytics/next";
import { Component, type ReactNode } from "react";
import { createPageViewFilter } from "@/lib/analytics";

// Outside the component, so it lasts as long as the page does.
const onePageView = createPageViewFilter();

/** If analytics throws, it alone goes; without this, React would take the whole page and its music down. */
class Contained extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Vercel Web Analytics: cookieless page views, and the listening events from `lib/analytics.ts`. */
export function Measure() {
  return (
    <Contained>
      <Analytics beforeSend={onePageView} />
    </Contained>
  );
}
