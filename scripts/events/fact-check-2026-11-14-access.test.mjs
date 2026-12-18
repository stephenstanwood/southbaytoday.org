import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { cleanTitle, fetchBiblioEvents } from "../generate-events.mjs";
import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { resolveEventBlurbs } from "../../src/lib/south-bay/eventBlurbs.mjs";
import { requiresAdvanceRegistration } from "../../src/lib/south-bay/eventFilters.mjs";

const fixture = JSON.parse(fs.readFileSync(new URL("../lib/fixtures/fact-check-2026-11-14-access.json", import.meta.url)));
const mentor = fixture.events.find(event => event.source === "San Jose Public Library");
const genealogy = fixture.events.find(event => event.source === "City Newsletter");

test("the real library adapter preserves optional appointments and conditional walk-ins after publication", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-11-14T22:00:00Z") });
  const laterOccurrences = [
    ["2026-11-25", "69aa040645f57dfccb18b40e"],
    ["2026-12-09", "69aa040645f57dfccb18b410"],
    ["2026-12-16", "69aa040645f57dfccb18b411"],
    ["2026-12-23", "69aa040645f57dfccb18b412"],
  ].map(([date, id]) => ({
    ...fixture.source,
    id,
    definition: {
      ...fixture.source.definition,
      start: `${date}T15:00`,
      end: `${date}T17:00`,
    },
  }));
  const sourceEvents = [fixture.source, ...laterOccurrences];
  t.mock.method(globalThis, "fetch", async () => Response.json({ entities: {
    events: Object.fromEntries(sourceEvents.map(event => [event.id, event])),
    locations: fixture.locations,
  } }));
  const events = await fetchBiblioEvents("sjpl", "San Jose Public Library", () => "san-jose");
  assert.deepEqual(events.map(event => event.date).sort(), [mentor.date, "2026-11-25", "2026-12-09", "2026-12-16", "2026-12-23"]);
  for (const ingested of events) {
    assert.equal(requiresAdvanceRegistration(ingested), true);
    const event = applyVerifiedEventFacts({ ...ingested, title: cleanTitle(ingested.title) });
    assert.equal(requiresAdvanceRegistration(event), false);
    assert.equal(event.registrationClosesBy, null);
    assert.match(event.attendanceNote, /optional/);
    assert.match(event.attendanceNote, /4:30 PM if space is available/);
    assert.equal(event.time, "3:00 PM");
    assert.equal(event.endTime, "5:00 PM");
  }
});

test("December 16 computer help keeps conditional walk-ins after copy edits", () => {
  const current = {
    ...mentor, date: "2026-12-16", id: "sjpl-69aa040645f57dfccb18b411",
    url: "https://sjpl.bibliocommons.com/v2/events/69aa040645f57dfccb18b411",
    registrationClosesBy: "2026-12-16T23:00:00.000Z",
    description: "Appointments are optional and can start anytime between 3 p.m. and 4:30 p.m. Walk-ins are welcome between 3 p.m. and 4:30 p.m. as space allows.",
  };
  const fixed = applyVerifiedEventFacts(current);
  assert.equal(requiresAdvanceRegistration(fixed), false);
  assert.equal(fixed.registrationClosesBy, null);
  assert.match(fixed.attendanceNote, /4:30 PM if space is available/);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  for (const change of [
    { date: "2026-12-23" }, { registration: "closed" }, { registration: "full" },
    { description: "Appointments are optional only on other dates. No walk-ins." },
    { attendanceNote: "Registration is now closed." },
  ]) {
    const revised = { ...current, ...change };
    assert.deepEqual(applyVerifiedEventFacts(revised), revised);
  }
});

test("cached publication repairs both access flags without changing occurrence facts", async () => {
  for (const original of fixture.events) {
    const before = structuredClone(original);
    const event = structuredClone(original);
    await resolveEventBlurbs([event], { enabled: false });
    assert.equal(event.registration, original === mentor ? "none" : "required");
    assert.equal(requiresAdvanceRegistration(event), original === genealogy);
    if (original === mentor) assert.equal(event.registrationClosesBy, null);
    for (const field of ["id", "title", "date", "time", "endTime", "venue", "city", "url", "description"])
      assert.equal(event[field], original[field], field);
    assert.deepEqual(applyVerifiedEventFacts(event), event);
    assert.deepEqual(original, before);
  }
});

test("later access restrictions and unrelated occurrences pass through", () => {
  for (const original of fixture.events) {
    for (const change of [
      { date: "2027-11-18" }, { time: "2:00 PM" }, { endTime: "6:00 PM" },
      { venue: "Another Library" }, { url: "https://example.org/event" },
      { source: "Another Organizer" }, { title: "Another Program" },
      { description: "Registration is required. No walk-ins." },
    ]) {
      const unrelated = { ...original, ...change };
      assert.deepEqual(applyVerifiedEventFacts(unrelated), unrelated);
    }
  }
  for (const registration of ["full", "closed", "appointment-only"]) {
    const event = { ...mentor, registration, attendanceNote: "Current provider notice." };
    assert.deepEqual(applyVerifiedEventFacts(event), event);
    assert.equal(applyVerifiedEventFacts({ ...genealogy, registration }).registration, registration);
  }
  for (const attendanceNote of ["Registration is now closed.", "No walk-ins are allowed."]) {
    const event = { ...mentor, attendanceNote };
    assert.deepEqual(applyVerifiedEventFacts(event), event);
  }
});
