import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { deriveBiblioRegistration, eventSourceDefinitions, registrationAtPublication } from "../generate-events.mjs";
import { isBriefingEventAvailable } from "../lib/city-briefing-integrity.mjs";
import { biblioEventOccurrence, fetchRegistrationWindowStatus } from "../lib/library-event-details.mjs";
import { polishReviewedEventCopy } from "../../src/lib/south-bay/eventCopyEdits.mjs";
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

test("the December 17 and 19 waitlists use the library's published windows while regular seats are full", async () => {
  // Gateway registration fields and the public event pages' registrationWindow on December 17.
  for (const [id, title, venue, start, end, registrationEnd, cutoff, note, existing] of [
    ["6a3dafd3c52cdc3600eceb7a", "Mahjong Club", "Seven Trees Library",
      "2026-12-17T10:00", "2026-12-17T12:00", { windowType: "EVENT_START", unit: "hours", ordinal: 1 },
      "2026-12-17T10:00:00", "The waitlist closes at 10 AM on December 17.", "The library allows drop-ins if space is available."],
    ["6ad7ea60ebad22004546bd06", "3D Printing One-on-One Appointment", "West Valley Library",
      "2026-12-19T12:30", "2026-12-19T14:30", { windowType: "RELATIVE", unit: "days", ordinal: 1 },
      "2026-12-18T00:00:00", "The waitlist closes at midnight between December 17 and 18.", ""],
  ]) {
    const event = {
      id, registrationClosed: true, isFull: false, numberWaitlistRegistered: 11,
      definition: { title, start, end, registrationInfo: { provider: "BIBLIO_EVENTS", waitlistEnabled: true, registrationEnd } },
    };
    const now = new Date("2026-12-17T09:01:51Z");
    const slot = biblioEventOccurrence(event, now);
    const deadline = new Date(cutoff + "-08:00");
    const derive = (record, at = now, options) =>
      deriveBiblioRegistration(record, slot.start, slot.end, at, "sjpl", options);
    const feed = await derive(event);
    assert.deepEqual(feed, { registration: "full", registrationClosesBy: deadline.toISOString() });
    const row = { ...slot.fields, ...feed, source: "San Jose Public Library", id: "sjpl-" + id, venue, title,
      description: "Registration is required.", ...(existing ? { attendanceNote: existing } : {}) };
    const full = registrationAtPublication(row, +deadline - 1);
    assert.equal(full.attendanceNote, [note, existing].filter(Boolean).join(" "));
    assert.equal(registrationLabel(full), "Registration full");
    assert.deepEqual(registrationAtPublication(full, +deadline - 1), full);
    assert.equal((await derive(event, deadline)).registration, "closed");
    const retained = registrationAtPublication(full, +deadline);
    assert.equal(retained.registration, "closed");
    assert.doesNotMatch(retained.attendanceNote || "", /waitlist closes/);
    if (existing) assert.ok(retained.attendanceNote.endsWith(existing));
    for (const change of [{ id: "other" }, { numberWaitlistRegistered: 0 }]) {
      assert.equal((await derive({ ...event, ...change })).registration, "closed");
    }
    const revised = structuredClone(event);
    revised.definition.registrationInfo.registrationEnd.ordinal = 2;
    assert.equal((await derive(revised)).registration, "closed");
    const ended = { sjplWindowSnapshots: { [id]: { event: { status: "ENDED", window_end: cutoff } } } };
    assert.equal((await derive(event, now, ended)).registration, "closed");
    const changed = { ...row, attendanceNote: "Call to confirm.", registrationClosesBy: "2026-12-17T23:30:00Z" };
    assert.deepEqual(registrationAtPublication(changed, +now), changed);
  }
});

test("printing and animation booking panels resolve only their own waitlist warnings", () => {
  const warning = "Check the library’s event page to see whether you can still register or join the waitlist.";
  const limit = "One appointment per month per person. ";
  for (const [id, venue, date, registrationClosesBy, closedOn, prefix, registration = "full"] of [
    ["6ad7b5ac377296003a4d47eb", "Calabazas Library", "2026-12-15", "2026-12-15T00:00:00.000Z", "December 14", limit],
    ["68dc41093e4d0100648938b1", "Cambrian Library", "2026-12-15", "2026-12-14T08:00:00.000Z", "December 14", ""],
    ["6ad7b5ac377296003a4d47ec", "Calabazas Library", "2026-12-16", "2026-12-16T00:45:00.000Z", "December 15", limit],
    ["6b1316137716d90049f24f16", "Joyce Ellington Library", "2026-12-20", "2026-12-19T08:00:00.000Z", "December 19", "", "required"],
  ]) {
    const animationCopy = registration === "required" ? "The class is free." : "Make an animation. Free.";
    const animationSignupCopy = registration === "required"
      ? "The class is free, but registration is required."
      : animationCopy + " Registration required.";
    const row = {
      source: "San Jose Public Library", venue, date, registrationClosesBy,
      url: "https://sjpl.bibliocommons.com/events/" + id, registration,
      attendanceStatus: "needs-confirmation", attendanceNote: prefix + warning,
      description: prefix ? "Guided 3D printing." : animationSignupCopy,
    };
    const reviewed = applyVerifiedEventFacts(row);
    assert.equal(registrationLabel(reviewed), "Registration closed");
    assert.equal(requiresAttendanceConfirmation(reviewed), false);
    assert.equal(isBriefingEventAvailable(reviewed, Date.parse(date + "T11:07:00Z")), false);
    assert.equal(reviewed.attendanceNote, prefix + "Registration closed on " + closedOn + ".");
    assert.equal(reviewed.description, prefix ? row.description : animationCopy);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
    assert.deepEqual(applyVerifiedEventFacts({ ...row, attendanceNote: row.attendanceNote.replace("’", "'") }), reviewed);
    for (const change of [
      { date: date === "2026-12-15" ? "2026-12-16" : "2026-12-15" },
      { url: row.url + "0" }, { registrationClosesBy: "2026-12-16T00:00:00.000Z" },
      { attendanceStatus: null }, { attendanceNote: prefix.trim() },
      { registration: registration === "full" ? "required" : "full" }, { description: "Registration has reopened." },
      { attendanceNote: "Confirm the room with the library. " + warning },
    ]) {
      const updated = { ...row, ...change };
      assert.deepEqual(applyVerifiedEventFacts(updated), updated);
    }
  }
});

for (const [event, registration, cutoff] of cases) {
  test(`${event.definition.title} keeps its feed state across an unconfirmed cutoff`, async () => {
    const before = structuredClone(event);
    const { start, end } = biblioEventOccurrence(event, new Date("2026-12-13T11:13:57Z"));
    assert.equal(resolveRegistrationClosesBy(event, start, end).toISOString(), cutoff);
    const calls = [];
    const options = { fetchImpl: async url => { calls.push(url); return new Response(null, { status: 403 }); } };
    for (const time of [Date.parse(cutoff) - 1, Date.parse(cutoff), start.getTime() - 1]) {
      const row = await deriveBiblioRegistration(event, start, end, new Date(time), "sjpl", options);
      assert.equal(row.registration, registration);
      assert.equal(row.registrationClosesBy, cutoff);
      assert.equal(requiresAttendanceConfirmation(row), time >= Date.parse(cutoff));
    }
    assert.deepEqual(calls, []);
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

test("Tully's terrarium signup uses the resolved midnight cutoff", async () => {
  const event = {
    id: "6a63cc98f4e5db3d00c40d4f",
    isFull: true,
    definition: {
      registrationInfo: {
        provider: "BIBLIO_EVENTS", cap: 12, waitlistEnabled: true,
        registrationEnd: { windowType: "RELATIVE", unit: "days", ordinal: 1, time: "T10:00" },
      },
    },
  };
  const start = new Date("2027-01-07T23:00:00.000Z");
  const end = new Date("2027-01-08T00:30:00.000Z");
  const deadline = "2027-01-06T08:00:00.000Z";
  const before = new Date(Date.parse(deadline) - 1);
  const at = new Date(deadline);
  assert.deepEqual(await deriveBiblioRegistration(event, start, end, before, "sjpl"), {
    registration: "full", registrationClosesBy: deadline,
  });
  assert.deepEqual(await deriveBiblioRegistration(event, start, end, at, "sjpl"), {
    registration: "closed", registrationClosesBy: deadline,
  });
  const revised = structuredClone(event);
  revised.definition.registrationInfo.registrationEnd.time = "T11:00";
  assert.deepEqual(await deriveBiblioRegistration(revised, start, end, at, "sjpl"), {
    registration: "full", registrationClosesBy: "2027-01-06T19:00:00.000Z",
  });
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
  assert.equal(await fetchRegistrationWindowStatus(sjpl, { fetchImpl: (...args) => fetch(...args) }), null);
  assert.equal(await fetchRegistrationWindowStatus({
    libraryId: "sccl", eventId: "6ab49e3e65abe8002a7bb34f",
  }), "ENDED");
  assert.deepEqual(calls, ["sccl.bibliocommons.com"]);
  const logs = [];
  assert.equal(await fetchRegistrationWindowStatus({ libraryId: "sccl", eventId: "test" }, {
    fetchImpl: async () => new Response(null, { status: 403 }), log: message => logs.push(message),
  }), null);
  assert.match(logs[0], /HTTP 403/);
});

test("December 20 signup notes survive SJPL import, copy review and republication", async t => {
  const now = new Date("2026-12-17T01:04:00Z");
  t.mock.timers.enable({ apis: ["Date"], now });
  // The Level 0 form covers the remaining series, including December 27.
  const sessions = [
    ["6a85eaec69166f088b934e2f", "LEGO® Fun!", "24", "14:00", "16:00", "recommended", "2 PM"],
    ["6a3f10cc4407827f8aa7ada6", "Basic English Level 1", "22", "15:00", "16:00", "requested", "3 PM"],
    ["6a88a8afb2047800299484a7", "Basic English Level 0", "22", "14:00", "15:00", "requested", null],
  ];
  const locations = { 24: { name: "Bascom" }, 22: { name: "Alum Rock" } };
  const events = {};
  for (const [id, title, branchLocationId, start, end, , closing] of sessions) {
    const lego = branchLocationId === "24";
    events[id] = { id, definition: {
      title, branchLocationId, start: "2026-12-20T" + start, end: "2026-12-20T" + end,
      description: lego
        ? "<p>For children and families. Registration recommended but not required.</p><p>Parents must accompany children under 5.</p>"
        : "<strong>Free. Registration requested, but not required.</strong>",
      registrationInfo: {
        provider: "BIBLIO_EVENTS", cap: lego ? 25 : 20, waitlistEnabled: !lego, instructions: null,
        scope: closing ? null : "ALL_REMAINING", registrationEnd: { windowType: closing ? "EVENT_START" : "EVENT_END" },
      },
    } };
  }
  t.mock.method(globalThis, "fetch", async input => {
    const url = new URL(input);
    assert.equal(url.origin, "https://gateway.bibliocommons.com");
    return Response.json({ entities: { locations, events: url.searchParams.get("page") === "1" ? events : {} } });
  });
  const sjpl = eventSourceDefinitions().find(source => source.id === "fetchSjplEvents");
  const publish = row => registrationAtPublication(polishReviewedEventCopy(applyVerifiedEventFacts(row)), now.getTime());
  const rows = await sjpl.fn();
  assert.equal(rows.length, 3);
  for (const [id, , branch, , , term, closing] of sessions) {
    const row = rows.find(e => e.id === "sjpl-" + id);
    const result = publish(row);
    assert.equal(requiresAttendanceConfirmation(result), true);
    assert.equal(registrationLabel(result), "");
    assert.equal(result.registrationClosesBy, null);
    assert.equal(isBriefingEventAvailable(result, now.getTime()), false);
    assert.match(result.attendanceNote, /requires registration/);
    assert.ok(result.attendanceNote.includes(term + " but optional"));
    assert.ok(result.attendanceNote.includes(locations[branch].name + " Library"));
    if (closing) assert.ok(result.attendanceNote.includes("closes at " + closing));
    else assert.doesNotMatch(result.attendanceNote, /closes|December 27/);
    assert.doesNotMatch(result.description, /not required/i);
    assert.match(result.description, branch === "24" ? /under 5/ : /Free\./);
    assert.deepEqual(publish(result), result);

    for (const change of [
      { registrationClosesBy: "2026-12-19T19:00:00.000Z" },
      { attendanceNote: "Waiting list only." },
      { registration: "full", attendanceNote: "Join the waitlist." },
      { registration: "closed" },
    ]) {
      const updated = { ...row, ...change };
      assert.equal(applyVerifiedEventFacts(updated), updated);
    }
  }
  for (const instruction of ["You must register in advance.", "Join the waitlist."]) {
    for (const event of Object.values(events)) event.definition.registrationInfo.instructions = instruction;
    const updated = await sjpl.fn();
    assert.equal(updated.length, 3);
    for (const row of updated) {
      const result = publish(row);
      assert.equal(result.registration, "required");
      assert.equal(result.attendanceNote, instruction);
    }
  }
});

for (const [id, date, otherDate, closesAt] of [
  ["6a83713669166f088b92df80", "2026-12-22", "2026-12-29"],
  ["6a83713669166f088b92df81", "2026-12-29", "2026-12-22"],
  ["6b0e2f2a213f6602f1f5c093", "2027-01-05", "2027-01-12", "3:15 p.m."],
]) {
  test(`Bascom's ${date} origami form conflicts with the program even at the feed's early cutoff`,
    t => checkBascomOrigami(t, id, date, otherDate, closesAt));
}

async function checkBascomOrigami(t, id, date, otherDate, closesAt) {
  const now = new Date("2026-12-17T05:00:18Z");
  t.mock.timers.enable({ apis: ["Date"], now });
  const optional = closesAt ? "Registration recommended but not required." : "Registration is recommended but not required.";
  const session = { id, definition: {
    title: "Origami for Kids", branchLocationId: "24", start: date + "T15:15", end: date + "T16:15",
    description: "<p>Make a paper sailboat. Supplies are provided.</p><p>Recommended for ages 6 to 12.&nbsp;"
      + optional + "</p><p>Suggested Reads: Origami Zoo.</p>",
    registrationInfo: {
      provider: "BIBLIO_EVENTS", cap: 16, waitlistEnabled: false,
      registrationEnd: { windowType: "EVENT_START", ordinal: 1, unit: "minutes" },
    },
  } };
  t.mock.method(globalThis, "fetch", async input => {
    const url = new URL(input);
    assert.equal(url.origin, "https://gateway.bibliocommons.com");
    const events = url.searchParams.get("page") === "1" ? { [id]: session } : {};
    return Response.json({ entities: { locations: { 24: { name: "Bascom" } }, events } });
  });
  const sjpl = eventSourceDefinitions().find(source => source.id === "fetchSjplEvents");
  const publish = row => registrationAtPublication(polishReviewedEventCopy(applyVerifiedEventFacts(row)), Date.now());
  const [row] = await sjpl.fn();
  assert.equal(row.date, date);
  assert.equal(row.registrationClosesBy, undefined);
  const fixed = publish(row);
  assert.ok(requiresAttendanceConfirmation(fixed));
  assert.equal(fixed.registration, null);
  assert.equal(fixed.registrationClosesBy, null);
  assert.equal(registrationLabel(fixed), "");
  assert.equal(isBriefingEventAvailable(fixed, Date.now()), false);
  assert.match(fixed.attendanceNote, /booking form requires registration.*description.*optional.*Bascom Library/i);
  assert.equal(fixed.showAttendanceNoteFirst, closesAt ? true : undefined);
  if (closesAt) assert.ok(fixed.attendanceNote.includes("closes at " + closesAt));
  else assert.doesNotMatch(fixed.attendanceNote, /closes/i);
  assert.doesNotMatch(fixed.attendanceNote, /3:14|walk-ins welcome/i);
  assert.equal(fixed.description, row.description.replace(" " + optional, ""));
  assert.match(fixed.description, /sailboat.*Supplies.*ages 6 to 12.*Origami Zoo/);
  assert.deepEqual(publish(fixed), fixed);
  assert.deepEqual(publish((await sjpl.fn())[0]), fixed);

  // Also repair the row retained from before the fix, including the public /v2/ link.
  const retained = closesAt ? { firstSeenAt: "2026-12-23T22:11:37.472Z" } : {};
  const original = { ...row, ...retained, registrationClosesBy: date + "T23:14:00.000Z" };
  for (const path of ["events/" + id, "v2/events/" + id + "/?ref=calendar#register"]) {
    const url = "https://sjpl.bibliocommons.com/" + path;
    assert.deepEqual(publish({ ...original, url }), { ...fixed, ...retained, url });
  }
  for (const change of [
    { date: otherDate, registrationClosesBy: null }, { time: "3:45 PM" }, { venue: "Cambrian Library" }, { title: "Other workshop" },
    { url: row.url + "0" }, { url: row.url.replace(id, "6a83713669166f088b92df7f") }, { id: "sjpl-other" },
    { virtual: true }, { source: "Another library" }, { isCancelled: true }, { endTime: "5 PM" },
    { registration: "closed" }, { registration: "full" }, { registration: "appointment-only" }, { registration: null },
    { registrationClosesBy: "2026-12-21T19:00:00.000Z" }, { eventStatus: "EventCancelled" },
    { description: row.description.replace(optional, "Registration is required.") },
    { description: row.description + " No walk-ins." }, { attendanceNote: "The program is canceled." },
    { attendanceNote: "Join the waitlist." }, { attendanceNote: "Registration has closed." },
  ]) {
    const updated = { ...original, ...change };
    assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  }

  for (const instruction of ["You must register in advance.", "Join the waitlist."]) {
    session.definition.registrationInfo.instructions = instruction;
    const revised = publish((await sjpl.fn())[0]);
    assert.equal(revised.attendanceNote, instruction);
    assert.equal(revised.registration, "required");
    assert.ok(!requiresAttendanceConfirmation(revised));
  }
  const form = session.definition.registrationInfo;
  delete form.instructions;
  form.registrationEnd.ordinal = 30;
  const revised = publish((await sjpl.fn())[0]);
  assert.equal(revised.registrationClosesBy, date + "T22:45:00.000Z");
  assert.ok(!requiresAttendanceConfirmation(revised));
  form.registrationEnd.ordinal = 1;
  if (closesAt) {
    const originalEnd = form.registrationEnd;
    form.registrationEnd = { windowType: "STATIC", date, time: "T15:14" };
    const fixedDeadline = publish((await sjpl.fn())[0]);
    assert.equal(fixedDeadline.registration, "required");
    assert.equal(fixedDeadline.registrationClosesBy, original.registrationClosesBy);
    assert.ok(!requiresAttendanceConfirmation(fixedDeadline));
    form.registrationEnd = originalEnd;

    const originalDescription = session.definition.description;
    session.definition.description = originalDescription.replace(optional, "Registration is encouraged.");
    const changedDescription = publish((await sjpl.fn())[0]);
    assert.equal(changedDescription.registration, "required");
    assert.equal(changedDescription.registrationClosesBy, original.registrationClosesBy);
    assert.ok(!requiresAttendanceConfirmation(changedDescription));
    session.definition.description = originalDescription;

    session.definition.end = date + "T17:15";
    const changedHours = publish((await sjpl.fn())[0]);
    assert.equal(changedHours.endTime, "5:15 PM");
    assert.equal(changedHours.registrationClosesBy, original.registrationClosesBy);
    assert.ok(!requiresAttendanceConfirmation(changedHours));
    session.definition.end = date + "T16:15";
  }
  session.isFull = true;
  assert.equal(publish((await sjpl.fn())[0]).registration, "full");
  t.mock.timers.setTime(Date.parse(original.registrationClosesBy));
  if (date !== "2026-12-22") {
    const full = publish((await sjpl.fn())[0]);
    assert.equal(full.registration, "full");
    assert.equal(full.registrationClosesBy, undefined);
    assert.ok(!requiresAttendanceConfirmation(full));
  }
  session.isFull = false;
  assert.deepEqual(publish((await sjpl.fn())[0]), fixed);
  session.registrationClosed = true;
  const closed = publish((await sjpl.fn())[0]);
  assert.equal(closed.registration, "closed");
  if (date !== "2026-12-22") assert.equal(closed.registrationClosesBy, undefined);
  session.definition.isCancelled = true;
  assert.deepEqual(await sjpl.fn(), []);
}


test("January 5 Bascom Origami retains its reviewed craft copy and repairs stale signup copy", () => {
  const fixture = JSON.parse(readFileSync(new URL(
    "../lib/fixtures/reviewed-event-copy-2026-12-24-library-and-campus.json", import.meta.url,
  )));
  const listing = fixture.cases.find(row => row.events[0].id === "sjpl-6b0e2f2a213f6602f1f5c093");
  const row = { ...listing.events[0], source: listing.source, registration: "required" };
  const publish = event => polishReviewedEventCopy(applyVerifiedEventFacts(event));
  const fresh = publish({ ...row, description: listing.refreshed });
  assert.equal(fresh.description, listing.reviewed.replace("Registration recommended but not required. ", ""));
  assert.match(fresh.attendanceNote, /closes at 3:15 p\.m\..*signup is optional/);
  assert.deepEqual(publish(fresh), fresh);

  const retained = { firstSeenAt: "2026-12-23T22:11:37.472Z" };
  for (const signup of ["Registration is encouraged.", "Registration is recommended."]) {
    const prior = {
      ...row, ...retained,
      registrationClosesBy: "2027-01-05T23:14:00.000Z",
      description: fresh.description.replace("Related books include", signup + " Related books include"),
    };
    assert.deepEqual(publish(prior), { ...fresh, ...retained });
    const changed = { ...prior, description: prior.description + " Please register in advance." };
    assert.equal(applyVerifiedEventFacts(changed), changed);
  }
});

test("the January 7 Cambrian coloring listing flags conflicting signup through refresh and publication", () => {
  const { coloringRegistrationConflict: {
    event, refreshed, previouslyPublished, reviewed, attendanceNote,
  } } = JSON.parse(readFileSync(new URL(
    "../lib/fixtures/reviewed-event-copy-2027-01-02-calendar.json", import.meta.url,
  )));
  const now = Date.parse("2027-01-02T20:00:00Z");
  const publish = (row, at = now) =>
    registrationAtPublication(polishReviewedEventCopy(applyVerifiedEventFacts(row)), at);
  const expected = {
    ...event,
    description: reviewed,
    registration: null,
    registrationClosesBy: null,
    attendanceStatus: "needs-confirmation",
    attendanceNote,
  };

  assert.deepEqual(publish({ ...event, description: refreshed }), expected);
  const publicUrl = event.url.replace("/events/", "/v2/events/");
  assert.deepEqual(publish({ ...event, url: publicUrl, description: previouslyPublished }), {
    ...expected, url: publicUrl,
  });
  assert.deepEqual(publish(expected, Date.parse(event.registrationClosesBy)), expected);
  assert.equal(registrationLabel(expected), "");
  assert.equal(requiresAttendanceConfirmation(expected), true);

  for (const row of [
    { ...event, date: "2027-01-21", description: refreshed },
    { ...event, id: "sjpl-6ad945a5ad40276591549d81",
      url: event.url.replace(/.$/, "1"), description: refreshed },
    { ...event, registration: "none", registrationClosesBy: null, description: refreshed },
    { ...event, description: refreshed.replace("No registration required.", "Registration is required for this session.") },
    { ...event, description: refreshed + " Everyone must register for this session." },
    { ...event, registration: "full", description: refreshed },
  ]) {
    assert.deepEqual(applyVerifiedEventFacts(row), row);
  }
});
