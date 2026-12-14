import assert from "node:assert/strict";
import test from "node:test";
import { deriveBiblioRegistration, eventSourceDefinitions } from "../generate-events.mjs";
import { isBriefingEventAvailable } from "../lib/city-briefing-integrity.mjs";
import { biblioEventOccurrence, fetchRegistrationWindowStatus } from "../lib/library-event-details.mjs";
import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import {
  registrationLabel, requiresAttendanceConfirmation, resolveRegistrationClosesBy,
} from "../../src/lib/south-bay/eventFilters.mjs";

// Registration fields from the two SJPL gateway records on Dec 13, 2026.
// The feed gives the ordinary signup rule, not the waitlist's resolved end.
const workshops = [
  {
    id: "6aff99220f200f185985f96a", isFull: true, registrationClosed: true,
    numberRegistered: 15, numberWaitlistRegistered: 4,
    definition: {
      title: "STEAM Sunday: 3D Printed Model Building", start: "2026-12-13T14:00", end: "2026-12-13T15:30",
      registrationInfo: {
        provider: "BIBLIO_EVENTS", cap: 15, waitlistEnabled: true,
        registrationEnd: { windowType: "RELATIVE", unit: "hours", ordinal: 1, time: null },
      },
    },
  },
  {
    id: "6aff9a480ad4ed003a0479fb", isFull: false, registrationClosed: false,
    numberRegistered: 8, numberWaitlistRegistered: 0,
    definition: {
      title: "STEM Wednesdays: Mission Jingle Bells", start: "2026-12-16T16:00", end: "2026-12-16T17:00",
      registrationInfo: {
        provider: "BIBLIO_EVENTS", cap: 10, waitlistEnabled: true,
        registrationEnd: { windowType: "STATIC", date: "2026-12-16", time: "T12:00" },
      },
    },
  },
];

const cases = [
  [workshops[0], "full", "2026-12-13T21:00:00.000Z", "Registration full"],
  [workshops[1], "required", "2026-12-16T20:00:00.000Z", "Reserve ahead"],
];

for (const [event, registration, cutoff] of cases) {
  test(`${event.definition.title} keeps its feed state across an unconfirmed cutoff`, async () => {
    const before = structuredClone(event);
    const { start, end } = biblioEventOccurrence(event, new Date("2026-12-13T11:13:57Z"));
    assert.equal(resolveRegistrationClosesBy(event, start, end).toISOString(), cutoff);
    const logs = [];
    const options = { fetchImpl: async () => new Response(null, { status: 403 }), log: message => logs.push(message) };
    for (const time of [Date.parse(cutoff) - 1, Date.parse(cutoff), start.getTime() - 1]) {
      const row = await deriveBiblioRegistration(event, start, end, new Date(time), "sjpl", options);
      assert.equal(row.registration, registration);
      assert.equal(row.registrationClosesBy, cutoff);
      assert.equal(requiresAttendanceConfirmation(row), time >= Date.parse(cutoff));
    }
    assert.match(logs[0], /HTTP 403/);
    assert.deepEqual(event, before);
  });
}

test("the scheduled SJPL adapter uses only the gateway and preserves attendance instructions", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-13T20:59:59Z") });
  const source = eventSourceDefinitions().find(source => source.id === "fetchSjplEvents");
  const calls = [];
  let event;
  t.mock.method(globalThis, "fetch", async input => {
    const url = new URL(input);
    calls.push(url.hostname);
    if (url.hostname !== "gateway.bibliocommons.com") return new Response(null, { status: 403 });
    const events = url.searchParams.get("page") === "1" ? { [event.id]: event } : {};
    return Response.json({ entities: { events } });
  });
  for (const [workshop, , cutoff, label] of cases) {
    event = structuredClone(workshop);
    event.definition.description = "Arrive by 1:45 PM.";
    t.mock.timers.setTime(Date.parse(cutoff) - 1);
    const [before] = await source.fn();
    assert.equal(registrationLabel(before), label);
    assert.equal(before.attendanceNote, event.definition.description);
    assert.equal(requiresAttendanceConfirmation(before), false);
    t.mock.timers.tick(1);
    const [at] = await source.fn();
    assert.equal(at.registration, before.registration);
    assert.equal(requiresAttendanceConfirmation(at), true);
    assert.ok(at.attendanceNote.startsWith(event.definition.description));
    assert.match(at.attendanceNote, /library.*waitlist/i);
    assert.equal(isBriefingEventAvailable(at, Date.now()), false);
    assert.equal(at.url, `https://sjpl.bibliocommons.com/events/${event.id}`);
  }
  assert.deepEqual(calls, Array(8).fill("gateway.bibliocommons.com"));
});

test("the SJPL fallback respects explicit closures and ordinary deadlines without a waitlist", async () => {
  const [workshop, , cutoff] = cases[1];
  const now = new Date(cutoff);
  const { start, end } = biblioEventOccurrence(workshop, now);
  const closed = { ...workshop, registrationClosed: true };
  const noWaitlist = structuredClone(workshop);
  noWaitlist.definition.registrationInfo.waitlistEnabled = false;
  for (const [event, time] of [[closed, new Date(now.getTime() - 1)], [noWaitlist, now]]) {
    assert.deepEqual(await deriveBiblioRegistration(event, start, end, time, "sjpl"), {
      registration: "closed", registrationClosesBy: cutoff,
    });
  }
});

test("Educational Park bingo needs confirmation across the early feed cutoff", async () => {
  const event = {
    id: "6abc1962035faf0033d92bd8",
    definition: {
      registrationInfo: {
        provider: "BIBLIO_EVENTS", cap: 50,
        registrationEnd: { windowType: "RELATIVE", unit: "days", ordinal: 1, time: "T10:30" },
      },
    },
  };
  const start = new Date("2026-12-15T18:30:00Z");
  const end = new Date("2026-12-15T19:30:00Z");
  const now = new Date("2026-12-14T21:44:50Z");
  const row = await deriveBiblioRegistration(event, start, end, now, "sjpl");
  assert.equal(row.registrationClosesBy, start.toISOString());
  const checked = applyVerifiedEventFacts({
    ...row, date: "2026-12-15", url: "https://sjpl.bibliocommons.com/events/" + event.id,
    description: "Free. Registration encouraged, but not required.",
  });
  assert.equal(requiresAttendanceConfirmation(checked), true);
  assert.equal(isBriefingEventAvailable(checked, now), false);
  for (const other of [{ ...event, id: "another" }, { ...event, registrationClosed: true }]) {
    assert.equal((await deriveBiblioRegistration(other, start, end, now, "sjpl")).registration, "closed");
  }
});

test("a refused SJPL window is unknown, and other library hosts remain independent", async t => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async url => {
    calls.push(new URL(url).hostname);
    return Response.json({ event: { status: "ENDED" } });
  });
  const sjpl = { libraryId: "sjpl", eventId: workshops[0].id };
  assert.equal(await fetchRegistrationWindowStatus(sjpl), null);
  assert.equal(await fetchRegistrationWindowStatus(sjpl, { fetchImpl: fetch }), null);
  assert.equal(await fetchRegistrationWindowStatus({
    libraryId: "sccl", eventId: "6ab49e3e65abe8002a7bb34f",
  }), "ENDED");
  assert.deepEqual(calls, ["sccl.bibliocommons.com"]);
});
