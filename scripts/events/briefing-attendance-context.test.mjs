import test from "node:test";
import assert from "node:assert/strict";
import { briefingEventContext } from "../lib/city-briefing-integrity.mjs";

// Organizer: https://svcmoaa-events.com/san-jose-veterans-day-parade
// Event window: https://sjdowntown.com/traffic-construction-updates/
test("briefing input retains the parade's verified noon start alongside the broader event window", () => {
  const event = {
    title: "108th Veterans Day Parade", date: "2026-11-11",
    time: "11:00 AM", endTime: "2:00 PM", venue: "Plaza de San Jose",
    url: "https://svcmoaa-events.com/san-jose-veterans-day-parade",
    category: "community", source: "City Newsletter",
  };
  const before = structuredClone(event);
  const context = briefingEventContext(event, "Wed, Nov 11");
  assert.match(context, /Downtown San Jose \(Wed, Nov 11\) @ 11:00 AM/);
  assert.match(context, /attendance details: The city lists an 11 AM–2 PM event window\. The parade itself starts at noon\./);
  assert.deepEqual(event, before, "source verification must not mutate the input snapshot");
});

test("a later source qualification survives in full instead of borrowing another event's schedule", () => {
  const note = "Doors open at 6 PM. " + "Tickets are checked at the entrance. ".repeat(6)
    + "The performance itself starts at 7 PM.";
  const context = briefingEventContext({
    title: "Evening performance", date: "2026-12-01", time: "6:00 PM",
    venue: "Community Hall", category: "arts", attendanceNote: note,
  });
  assert(context.endsWith(`attendance details: ${note}`));
});

test("the Los Gatos celebration keeps its program start and the separate tree-lighting time", () => {
  const event = {
    title: "Los Gatos in Lights Winter Celebration", date: "2026-12-04",
    time: "5:00 PM", endTime: "7:00 PM", venue: "Town Plaza Park",
    url: "https://www.losgatosca.gov/2510/Los-Gatos-in-Lights---Winter-Celebration",
    category: "music", source: "City Newsletter",
  };
  const context = briefingEventContext(event, "Fri, Dec 4");
  assert.match(context, /@ 5:00 PM — community/);
  assert.match(context, /The tree lighting is at 6 PM\./);
  const otherOccurrence = { ...event, date: "2027-12-03" };
  assert.match(briefingEventContext(otherOccurrence), /— music;/);
});
