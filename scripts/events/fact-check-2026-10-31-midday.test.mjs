import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { resolveEventBlurbs } from "../../src/lib/south-bay/eventBlurbs.mjs";
import { requiresAdvanceRegistration } from "../../src/lib/south-bay/eventFilters.mjs";

const { events } = JSON.parse(readFileSync(new URL("../lib/fixtures/fact-check-2026-10-31-midday.json", import.meta.url)));
const row = (id) => structuredClone(events.find((event) => event.id === id));

test("Cupertino's Santa breakfast shows the organizer's sold-out status, fees and last seating", async () => {
  const raw = row("d8ae1f6e6a6d"), original = structuredClone(raw);
  const events = [structuredClone(raw)];
  await resolveEventBlurbs(events, { enabled: false });
  const actual = events[0];
  assert.equal(actual.cost, "paid");
  assert.equal(actual.registration, "full");
  assert.equal(requiresAdvanceRegistration(actual), true);
  assert.equal(actual.costNote, "$18 for residents and $23 for nonresidents. Children under 2 are free.");
  assert.equal(actual.attendanceNote, "All three seatings sold out. Cupertino lists $18 for residents and $23 for nonresidents. Children under 2 were free and exempt from preregistration.");
  assert.equal(actual.endTime, "11:15 AM");
  assert.equal(actual.url, "https://www.cupertino.gov/Parks-Recreation/Events/Breakfast-with-Santa");
  assert.match(actual.description, /Three seatings: 8:30 a\.m\., 9:30 a\.m\., 10:30 a\.m\.$/);
  assert.doesNotMatch(actual.description, /Registration opens/i);
  for (const key of Object.keys(raw)) {
    if (!["cost", "url", "endTime", "description"].includes(key)) assert.deepEqual(actual[key], raw[key], key);
  }
  assert.deepEqual(raw, original);
  assert.deepEqual(applyVerifiedEventFacts(actual), actual);
});

test("the Santa breakfast correction cannot reopen booking or affect another occurrence", () => {
  const raw = row("d8ae1f6e6a6d");
  for (const registration of ["full", "closed", "appointment-only"]) {
    assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
  }
  for (const other of [
    { ...raw, date: "2027-12-05" },
    { ...raw, url: "https://www.cupertino.gov/another-event" },
  ]) assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("Roots copy names historic homes without adding an unverified anniversary milestone", async () => {
  const raw = row("inbound-70200f67edf3456e"), original = structuredClone(raw);
  const events = [structuredClone(raw)];
  await resolveEventBlurbs(events, { enabled: false });
  const actual = events[0];
  assert.equal(actual.description, raw.description.replace(", kicking off the city's 250th anniversary with", ", with"));
  assert.equal(actual.blurb, "Tour the historic homes, join in hands-on activities, and catch local art and cultural performances.");
  for (const key of Object.keys(raw)) if (!["description", "blurb"].includes(key)) assert.deepEqual(actual[key], raw[key], key);
  assert.deepEqual(raw, original);
  assert.deepEqual(applyVerifiedEventFacts(actual), actual);
});

test("Roots copy repairs preserve changed source text and unrelated events", () => {
  const raw = row("inbound-70200f67edf3456e");
  const updated = { ...raw, description: "Updated organizer program with historic home tours.", blurb: "Enjoy the organizer's updated program." };
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  for (const other of [
    { ...raw, date: "2027-11-07" },
    { ...raw, venue: "Another venue" },
    { ...raw, title: "Another Roots event" },
  ]) assert.deepEqual(applyVerifiedEventFacts(other), other);
});
