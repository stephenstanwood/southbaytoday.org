import assert from "node:assert/strict";
import test from "node:test";
import { registrationAtPublication } from "../generate-events.mjs";
import { isBriefingEventAvailable } from "../lib/city-briefing-integrity.mjs";
import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { isRegistrationClosedForDay, registrationLabel } from "../../src/lib/south-bay/eventFilters.mjs";

const volunteer = {
  source: "City Newsletter", city: "saratoga", venue: "Quarry Park",
  url: "https://saratoga.volunteerlocal.com/volunteer/?id=53322",
  title: "Let's Work! Quarry Park Volunteer Workday",
  description: "Registration closes three days before the workday or when full.",
};

for (const [date, lastDay, nextDay] of [
  ["2026-12-16", "2026-12-13", "2026-12-14"],
  ["2026-12-19", "2026-12-16", "2026-12-17"],
]) {
  test(`Quarry Park on ${date} stops taking signups after ${lastDay} Pacific`, () => {
    const before = Date.parse(lastDay + "T23:58:00-08:00");
    const after = Date.parse(nextDay + "T00:00:00-08:00");
    for (const listing of [
      { ...volunteer, date, title: "Let's Work! Quarry Park Volunteer Clean-Up" },
      { ...volunteer, date, registration: "required",
        description: "Registration closes three days before the workday or when all spots are filled." },
    ]) {
      const verified = applyVerifiedEventFacts(listing);
      assert.match(verified.attendanceNote, new RegExp("December " + lastDay.slice(-2)));
      assert.match(verified.attendanceNote, /email/i);
      assert.equal(registrationAtPublication(verified, before), verified);
      assert.equal(registrationLabel(verified), "Reserve ahead");
      assert.equal(isBriefingEventAvailable(listing, before), true);
      assert.equal(isBriefingEventAvailable(listing, after), false);
      assert.equal(isRegistrationClosedForDay(verified, nextDay), true);
      const closed = registrationAtPublication(verified, after);
      assert.deepEqual(closed, { ...verified, registration: "closed" });
      assert.deepEqual(applyVerifiedEventFacts(closed), closed);
      assert.equal(registrationAtPublication(closed, after), closed);
    }
  });
}

test("Saturday's youth permission rule survives a refresh with an existing confirmation note", () => {
  const workday = { ...volunteer, date: "2026-12-19" };
  const confirmation = "Attend only if you signed up by December 16 and received a confirmation email from the city.";
  const fresh = applyVerifiedEventFacts(workday);
  assert.equal(fresh.attendanceNote, confirmation + " Youth volunteers need a parent's permission.");
  const retained = applyVerifiedEventFacts({ ...workday, registration: "closed", attendanceNote: confirmation });
  assert.deepEqual(retained, { ...fresh, registration: "closed" });
  assert.deepEqual(applyVerifiedEventFacts(retained), retained);
  const changed = { ...workday, description: "Registration reopened." };
  assert.deepEqual(applyVerifiedEventFacts(changed), changed);
});

test("a workday cutoff respects later notices, other sources and changed terms", () => {
  const listing = { ...volunteer, date: "2026-12-16" };
  const now = Date.parse("2026-12-14T12:00:00-08:00");
  for (const registration of ["full", "closed", "appointment-only"]) {
    const verified = applyVerifiedEventFacts({ ...listing, registration });
    assert.equal(registrationAtPublication(verified, now).registration, registration);
  }
  const revised = applyVerifiedEventFacts({ ...listing, description: "Registration closes on December 15." });
  assert.equal(revised.registrationClosesBy, undefined);
  assert.equal(revised.attendanceNote, undefined);
  const later = applyVerifiedEventFacts({ ...listing, registration: "required", registrationClosesBy: "2026-12-16T01:00:00Z" });
  assert.equal(registrationAtPublication(later, now), later);
  assert.equal(later.attendanceNote, undefined);
  const library = { ...applyVerifiedEventFacts(listing), source: "San Jose Public Library" };
  assert.equal(registrationAtPublication(library, now), library);
});
