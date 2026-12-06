import assert from "node:assert/strict";
import test from "node:test";
import { fetchMiscHardcodedEvents, isPublicEvent } from "../generate-events.mjs";
import { deduplicateEventSlots, deduplicateEventTitles } from "../lib/event-url-dedup.mjs";
import { isEventPublishable } from "../../src/lib/south-bay/eventOccurrence.mjs";

const campbellRecreationEvents = (fromDate) => fetchMiscHardcodedEvents({ fromDate })
  .filter((event) => event.source === "Campbell Recreation");

test("Campbell's same-day Santa session and next holiday event retain city-confirmed facts", () => {
  const events = campbellRecreationEvents("2026-12-06");
  const santa = events.find((event) => event.title === "Storytime with Santa");
  const elves = events.find((event) => event.title === "Elves’ Fun Shop");

  assert.deepEqual([santa.date, santa.time, santa.endTime], ["2026-12-06", "2:00 PM", "4:00 PM"]);
  assert.deepEqual([elves.date, elves.time, elves.endTime], ["2026-12-12", "10:00 AM", "3:00 PM"]);
  assert.match(santa.attendanceNote, /^Room M49\. \$30.*sibling discount/i);
  assert.match(elves.attendanceNote, /^Room M49\. \$52.*\$5 sibling discount/);
  for (const event of [santa, elves]) {
    assert.equal(event.venue, "Campbell Community Center");
    assert.equal(event.city, "campbell");
    assert.equal(event.registration, "required");
    assert.equal(event.occurrenceEvidence.date, event.date);
    assert.equal(event.occurrenceEvidence.sourceUrl, event.url);
    assert.ok(isEventPublishable(event));
    assert.ok(isPublicEvent(event.title, event.source, event.description, event.venue));
  }

  const syndicatedSanta = {
    ...santa,
    id: "newsletter-copy",
    source: "City Newsletter",
    attendanceNote: undefined,
    costNote: undefined,
    occurrenceEvidence: undefined,
  };
  assert.deepEqual(deduplicateEventTitles(deduplicateEventSlots([syndicatedSanta, santa, elves])), [santa, elves]);
  assert.ok(!campbellRecreationEvents("2026-12-07").some((event) => event.id === santa.id));
});

test("Campbell's independently booked winter and spring sessions stay on their own dates", () => {
  const events = campbellRecreationEvents("2027-01-01");
  const nights = events.filter((event) => event.title.startsWith("Kids’ Night") && event.date < "2027-06-01");
  assert.deepEqual(nights.map((event) => event.date), [
    "2027-01-22", "2027-02-26", "2027-03-26", "2027-04-23", "2027-05-21",
  ]);
  assert.equal(new Set(nights.map((event) => event.id)).size, nights.length);
  assert.deepEqual(deduplicateEventTitles(deduplicateEventSlots(nights)), nights);

  const runs = events.filter((event) => event.date === "2027-02-06" && event.title.includes("Valentine Fun Run"));
  assert.deepEqual(runs.map((event) => event.title), ["Campbell Valentine Fun Run"]);
  assert.equal(runs[0].venue, "Campbell Park");
  assert.equal(runs[0].category, "community");
  assert.equal(runs[0].time, "9:00 AM");
  assert.match(runs[0].costNote, /\$15 for ages 6 and under/);
  for (const event of [...nights, ...runs]) {
    assert.ok(isEventPublishable(event));
    assert.ok(isPublicEvent(event.title, event.source, event.description, event.venue));
  }
});
