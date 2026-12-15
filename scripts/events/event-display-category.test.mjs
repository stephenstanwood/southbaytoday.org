import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsImport } from "tsx/esm/api";

const { default: EventsView } = await tsImport("../../src/components/south-bay/views/EventsView.tsx", import.meta.url);

test("the calendar keeps timed listings in their feed categories despite incidental keywords", (t) => {
  // The standalone TSX loader uses the classic JSX runtime outside Astro.
  const previous = globalThis.React;
  globalThis.React = React;
  t.after(() => {
    if (previous === undefined) delete globalThis.React;
    else globalThis.React = previous;
  });
  for (const [title, description, category, expected] of [
    ["Family Fun Night: Bingo & Prizes", "Play several rounds of bingo.", "family", "Family"],
    ["Math Buddies", "Practice with a volunteer.", "education", "Education"],
    ["Music & Movement Storytime", "Songs for toddlers.", "family", "Family"],
    ["Pictures at an Exhibition", "An orchestral performance.", "music", "Music"],
    ["An unclassified event", "A hands-on workshop.", "", "Education"],
  ]) {
    const event = {
      id: "example", date: "2026-12-17", time: "5:00 PM", city: "san-jose",
      title, description, category, venue: "Alviso Library",
    };
    const html = renderToStaticMarkup(React.createElement(EventsView, {
      initialEvents: [event], initialEventCount: 1, buildDayPt: event.date,
    }));
    assert.equal(html.match(/class="sb-event-card-category">([^<]+)/)?.[1], expected, title);
  }
});
