import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { registrationAtPublication } from "../generate-events.mjs";
import { recheckRegistrationGatedEvents } from "../newsletter/registration-recheck.mjs";
import { polishReviewedEventCopy } from "../../src/lib/south-bay/eventCopyEdits.mjs";
import { registrationFromBiblioCommons } from "../../src/lib/south-bay/eventFilters.mjs";
import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";

const source = "San Jose Public Library";
const id = "694989a66f926136000c337c";
const title = "Volunteer Away Your Fines";
const volunteer = {
  id: "sjpl-" + id, url: "https://sjpl.bibliocommons.com/events/" + id,
  source, title, date: "2026-12-16", venue: "Seven Trees Library",
  description: "Volunteers must commit to the full session.",
};
const record = { id, definition: { title, description: volunteer.description, registrationInfo: { provider: null } } };

test("Seven Trees branch signup survives refresh and newsletter recheck without an online form", async () => {
  assert.equal(registrationFromBiblioCommons(record), "required");
  const listing = applyVerifiedEventFacts(volunteer);
  assert.equal(listing.registration, "required");
  assert.match(listing.attendanceNote, /Seven Trees Library to register.*card.*15 minutes early/);
  assert.deepEqual(applyVerifiedEventFacts({ ...volunteer, registration: "required" }), listing);
  assert.deepEqual(applyVerifiedEventFacts(listing), listing);
  const calls = [];
  const result = await recheckRegistrationGatedEvents([listing], {
    fetchImpl: async url => {
      calls.push(String(url));
      return Response.json({ entities: { events: { [id]: record } } });
    },
  });
  assert.equal(calls.length, 1);
  assert.deepEqual(result, { events: [listing], dropped: [] });
});

test("the branch rule yields to newer instructions and leaves other sessions alone", () => {
  assert.equal(registrationFromBiblioCommons({ ...record, id: "another" }), "none");
  for (const [description, state] of [
    ["No registration required.", "none"], ["Registration is recommended.", "none"],
    ["Registration is closed.", "closed"], ["Registration is full.", "full"],
  ]) {
    assert.equal(registrationFromBiblioCommons({ ...record, description }), state);
    const event = { ...volunteer, description };
    assert.deepEqual(applyVerifiedEventFacts(event), event);
  }
  for (const change of [{ registration: "closed" }, { registration: "full" }, { venue: "Another Library" }]) {
    const event = { ...volunteer, ...change };
    assert.deepEqual(applyVerifiedEventFacts(event), event);
  }
});

test("Alviso robotics signup ends at the start of December 18 instead of 5 PM Pacific", () => {
  const workshop = {
    id: "sjpl-6b0f0c3e2c76170041d02b2b", source, venue: "Alviso Library",
    title: "Robotics Workshop: Presented by Power Beans Foundation",
    date: "2026-12-19", time: "10:00 AM", registration: "required",
    registrationClosesBy: "2026-12-19T01:00:00.000Z", description: "Registration is required.",
  };
  const cutoff = Date.parse("2026-12-18T00:00:00-08:00");
  const corrected = registrationAtPublication(workshop, cutoff - 1);
  assert.equal(corrected.registration, "required");
  assert.equal(Date.parse(corrected.registrationClosesBy), cutoff);
  assert.match(corrected.attendanceNote, /midnight between December 17 and 18/);
  for (const listing of [workshop, corrected]) {
    assert.deepEqual(registrationAtPublication(listing, cutoff - 1), corrected);
    assert.deepEqual(registrationAtPublication(listing, cutoff), { ...corrected, registration: "closed" });
  }
  for (const change of [
    { registration: "full" }, { registration: "closed" }, { attendanceStatus: "needs-confirmation" },
    { registrationClosesBy: "2026-12-18T20:00:00.000Z" }, { attendanceNote: "Call to register." },
    { description: "Registration is required. Registration closes at noon." },
    { date: "2026-12-20" }, { time: "11:00 AM" }, { id: "another" },
  ]) {
    const changed = { ...workshop, ...change };
    assert.equal(registrationAtPublication(changed, cutoff), changed);
  }
});

test("the December 19 robot maze closes registration at 2 PM Pacific, an hour before class", () => {
  const maze = {
    id: "sjpl-6b219c51c3c08a00336c43fd", source, venue: "Joyce Ellington Library",
    date: "2026-12-19", time: "3:00 PM", title: "Everyone Can Code: Sphero Robot Maze",
    description: "Registration required.", registration: "required",
  };
  const deadline = Date.parse("2026-12-19T14:00:00-08:00");
  const listed = registrationAtPublication(maze, deadline - 1);
  assert.equal(listed.registration, "required");
  assert.equal(Date.parse(listed.registrationClosesBy), deadline);
  assert.match(listed.attendanceNote, /2 PM on December 19/);
  for (const entry of [maze, listed]) {
    assert.deepEqual(registrationAtPublication(entry, deadline), { ...listed, registration: "closed" });
  }
  for (const change of [
    { registration: "full" }, { registration: "closed" }, { date: "2026-12-20" },
    { attendanceStatus: "needs-confirmation" }, { registrationClosesBy: "2026-12-19T22:30:00.000Z" },
    { description: "Registration closes at 2:30 PM. Registration required." },
  ]) {
    const event = { ...maze, ...change };
    assert.deepEqual(registrationAtPublication(event, deadline), event);
  }
});

test("both Rinconada listings shed the old disputed hours and preserve the current schedule", () => {
  const fixture = new URL("../lib/fixtures/reviewed-event-copy-2026-12-15-study-schedules-and-market.json", import.meta.url);
  const [study] = JSON.parse(readFileSync(fixture)).cases;
  for (const session of study.events) {
    for (const description of [study.refreshed, study.reviewed]) {
      const event = { ...session, source: study.source, description };
      const clean = applyVerifiedEventFacts(event);
      const current = description.slice(description.indexOf("Tuesday, Dec", description.indexOf("Sunday, December 13")));
      assert.deepEqual(clean, { ...event, description: description.split("Monday, December 7")[0] + current });
      assert.deepEqual(applyVerifiedEventFacts(clean), clean);
      assert.deepEqual(polishReviewedEventCopy(clean), applyVerifiedEventFacts(polishReviewedEventCopy(event)));
      const revised = { ...event, description: description.replace("8:55 PM", "5:45 PM") };
      assert.deepEqual(applyVerifiedEventFacts(revised), revised);
    }
  }
});
