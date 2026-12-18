import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsImport } from "tsx/esm/api";
import { isDatedEvent, publicTimeOverride } from "../../src/lib/south-bay/eventPagePool.ts";
import { buildGoogleCalendarUrl } from "../../src/lib/south-bay/calendarLink.ts";
import { snapshotEvent } from "../../src/lib/south-bay/eventSlugLedger.mjs";
import { backfillVerifiedEventTimes, fetchBiblioEvents, registrationAtPublication } from "../generate-events.mjs";
import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { polishReviewedEventCopy } from "../../src/lib/south-bay/eventCopyEdits.mjs";
import { requiresAttendanceConfirmation } from "../../src/lib/south-bay/eventFilters.mjs";
import { isEventPublishable } from "../../src/lib/south-bay/eventOccurrence.mjs";

const source = "Palo Alto City Library";
const venue = "Children's Library";
const title = "Family Storytime";
const spring = { id: "6b22e664d077fa5312412f8f", date: "2027-04-06", title: "Spring of Play: Family Storytime" };
const description = "Join Librarian Jennifer (and Rocky Raccoon) on Tuesdays at 10:30 AM for Family Storytime at Children's Library! All ages are welcome.";
const now = Date.parse("2026-12-16T21:00:00Z");

test("Palo Alto storytime keeps the dated library links but flags both start times through refresh and retention", async t => {
  t.mock.timers.enable({ apis: ["Date"], now });
  const events = {};
  for (let week = 0; week < 12; week++) {
    const date = new Date(Date.UTC(2027, 0, 12 + week * 7)).toISOString().slice(0, 10);
    const id = "6b22e664d077fa5312412f" + (0x83 + week).toString(16);
    events[id] = {
      id, seriesId: "6b22e664ca84a143e5d34e7d",
      definition: { title, description, branchLocationId: "C", start: date + "T10:00", end: date + "T10:30" },
    };
  }
  events[spring.id] = {
    id: spring.id, seriesId: "6b22e664ca84a143e5d34e7d",
    definition: {
      title: spring.title, description, branchLocationId: "C",
      start: spring.date + "T10:00", end: spring.date + "T10:30",
    },
  };
  t.mock.method(globalThis, "fetch", async url => Response.json({
    entities: new URL(url).searchParams.get("page") === "1"
      ? { events, locations: { C: { name: venue } } } : {},
  }));
  const rows = await fetchBiblioEvents("paloalto", source, () => "palo-alto");
  assert.equal(rows.length, 13);
  await backfillVerifiedEventTimes(rows, { backfill: async () => {} });
  for (const row of rows) {
    const published = registrationAtPublication(polishReviewedEventCopy(applyVerifiedEventFacts(row)), now);
    const id = published.id.slice("paloalto-".length);
    assert.equal(published.url, "https://paloalto.bibliocommons.com/events/" + id);
    assert.equal(published.title, events[id].definition.title);
    assert.equal(published.date, events[id].definition.start.slice(0, 10));
    assert.deepEqual([published.time, published.endTime], ["10:00 AM", "10:30 AM"]);
    assert.equal(published.timeNotice, "Check time");
    assert.deepEqual(publicTimeOverride(published), { timeNotice: "Check time", time: null, endTime: null });
    assert.ok(requiresAttendanceConfirmation(published));
    assert.ok(isEventPublishable(published));
    assert.doesNotMatch(published.description, /10:30/);
    assert.match(published.description, /All ages are welcome/);
    assert.match(published.attendanceNote, /calendar.*10 AM.*description.*10:30 AM.*Children's Library/i);
    assert.deepEqual(applyVerifiedEventFacts(published), published);
  }
});

test("a library correction, another date or a different storytime passes through unchanged", () => {
  const id = "6b22e664d077fa5312412f83";
  const row = {
    id: "paloalto-" + id, url: "https://paloalto.bibliocommons.com/events/" + id,
    source, title, venue, date: "2027-01-12", time: "10:00 AM", endTime: "10:30 AM",
    description, attendanceNote: "Use the side entrance.",
  };
  const reviewed = applyVerifiedEventFacts(row);
  assert.match(reviewed.attendanceNote, /^Use the side entrance\. /);
  for (const change of [
    { time: "10:30 AM", endTime: "11:00 AM" },
    { description: description.replace("10:30 AM", "10 AM") },
    { description: "Stories on Tuesdays. Crafts start at 10:30 AM." },
    { date: "2027-01-19" }, { id: "paloalto-other" }, { url: row.url + "0" },
    { venue: "Downtown Library" }, { title: "Little Ones Storytime" }, { source: "Another calendar" },
    { date: "2027-04-06", id: "paloalto-6b22e664d077fa5312412f8f" },
  ]) {
    const updated = { ...row, ...change };
    assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  }
});

test("the Spring of Play notice only applies to the exact April 6 conflict", () => {
  const row = {
    id: "paloalto-" + spring.id, url: "https://paloalto.bibliocommons.com/events/" + spring.id,
    source, title: spring.title, venue, date: spring.date, time: "10:00 AM", endTime: "10:30 AM", description,
  };
  const verified = applyVerifiedEventFacts(row);
  assert.equal(verified.timeNotice, "Check time");
  assert.equal(buildGoogleCalendarUrl(verified), null);
  for (const change of [
    { title }, { date: "2027-04-13" }, { id: "paloalto-other" }, { url: row.url + "0" },
    { source: "Another calendar" }, { venue: "Mitchell Park Library" },
    { time: "10:30 AM", endTime: "11:00 AM" }, { endTime: "11:00 AM" },
    { description: description.replace("10:30 AM", "10 AM") },
    { description: "Family Storytime on Tuesdays. Crafts start at 10:30 AM." },
  ]) {
    const fresh = { ...row, ...change };
    assert.deepEqual(applyVerifiedEventFacts(fresh), fresh);
  }
});

test("a disputed time stays on the calendar without a countdown, schema or calendar invitation", async t => {
  const { default: EventsView } = await tsImport("../../src/components/south-bay/views/EventsView.tsx", import.meta.url);
  const { eventToSchema } = await tsImport("../../src/lib/south-bay/eventSchema.ts", import.meta.url);
  const previous = globalThis.React;
  globalThis.React = React;
  t.after(() => {
    if (previous === undefined) delete globalThis.React;
    else globalThis.React = previous;
  });
  const date = "2027-03-16";
  const row = {
    id: "paloalto-6b22e664d077fa5312412f8c", url: "https://paloalto.bibliocommons.com/events/6b22e664d077fa5312412f8c",
    source, title, venue, date, time: "10:00 AM", endTime: "10:30 AM", city: "palo-alto", category: "family", description,
  };
  const verified = applyVerifiedEventFacts(row);
  const event = { ...verified, ...publicTimeOverride(verified) };
  assert.ok(isDatedEvent(event));
  assert.deepEqual([event.time, event.endTime], [null, null]);
  assert.equal(eventToSchema(event), null);
  assert.equal(buildGoogleCalendarUrl(event), null);
  assert.equal(snapshotEvent(verified).time, undefined);
  const html = renderToStaticMarkup(React.createElement(EventsView, {
    initialEvents: [event], initialEventCount: 1, buildDayPt: date,
  }));
  assert.match(html, /Check time/);
  assert.match(html, /10 AM.*10:30 AM/);
  assert.ok(html.includes(row.url));
  assert.doesNotMatch(html, /10:00 AM|calendar\/render/);

  const corrected = applyVerifiedEventFacts({ ...row, description: description.replace("10:30 AM", "10 AM") });
  assert.deepEqual(publicTimeOverride(corrected), {});
  assert.match(buildGoogleCalendarUrl(corrected), /20270316T100000/);
  assert.equal(eventToSchema(corrected).startDate, "2027-03-16T10:00:00-07:00");
});
