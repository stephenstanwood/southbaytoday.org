import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { deriveBiblioRegistration, inferCategory, registrationAtPublication } from "../generate-events.mjs";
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

test("Milpitas college application planning is an education seminar", () => {
  assert.equal(inferCategory(
    "Extracurricular & Summer Planning Strategies",
    "An in-person seminar for teens and parents on planning for college applications.",
    "Subject Varies: Other Great Events", "Milpitas Library", ["Teens"],
  ), "education");
});

test("Sunnyvale's songbook performance is free with reminder-only signup", () => {
  const event = {
    source: "City Newsletter", city: "sunnyvale", date: "2026-12-22",
    url: "https://sunnyvale.libcal.com/event/17776604",
    title: "The Great American Songbook with Mark Russo and the Classy Cats",
    category: "education", venue: "Sunnyvale Main Library Program Room",
    description: "Mark Russo plays saxophone and Tom Tomasello plays piano. Registration is required.",
    time: "6:00 PM", endTime: "7:00 PM", registration: "required",
  };
  const result = applyVerifiedEventFacts(event);
  assert.equal(result.category, "music");
  assert.equal(result.cost, "free");
  assert.equal(result.venue, "Sunnyvale Main Library, Program Room");
  assert.equal(result.address, "665 W. Olive Ave., Sunnyvale, CA 94086");
  assert.equal(result.audienceAge, "adult");
  assert.equal(result.registration, "none");
  assert.equal(result.description, "Mark Russo plays saxophone and Tom Tomasello plays piano.");
  assert.match(result.attendanceNote, /optional.*email reminder/);
  assert.equal(result.time, event.time);
  assert.deepEqual(applyVerifiedEventFacts(result), result);
});

test("Rinconada's author spelling follows the event link when the library moves the time", () => {
  const event = {
    source: "Palo Alto City Library", venue: "Rinconada Library", date: "2027-02-18",
    url: "https://paloalto.bibliocommons.com/v2/events/6b25ccc5bcb4835af67b52b5",
    title: "Author talk: Daniele Archambault explains graphic novels",
    description: "Artist and writer Daniele Archambault teaches us about graphic novels.",
  };
  for (const time of ["6:00 PM", "6:30 PM"]) {
    const updated = polishReviewedEventCopy({ ...event, time });
    assert.match(updated.title, /Danièle Archambault/);
    assert.match(updated.description, /Danièle Archambault/);
    assert.equal(updated.time, time);
  }
});

test("Milpitas keeps the 6:30 start while its calendar and preschool storytime duration disagree", () => {
  for (const [date, id] of [
    ["2027-01-14", "6b05d52b614b8b0045f9f202"],
    ["2027-01-21", "6b05d52b614b8b0045f9f203"],
  ]) {
    const row = {
      source: "Santa Clara County Library", venue: "Milpitas Library", title: "Preschool Storytime for Ages 3-5",
      id: "sccl-" + id, url: "https://sccl.bibliocommons.com/events/" + id, date,
      time: "6:30 PM", endTime: "7:30 PM", description: "This thirty-minute story time is geared for preschoolers ages 3, 4, and 5.",
      attendanceNote: "Meet in the Children's Activity Room.", registration: "full",
    };
    const checked = applyVerifiedEventFacts(row);
    assert.deepEqual(checked, {
      ...row, endTime: null, attendanceStatus: "needs-confirmation",
      attendanceNote: row.attendanceNote + " Milpitas Library lists 6:30 to 7:30 PM on its calendar but describes a 30-minute storytime. Check with the library for the end time.",
    });
    assert.deepEqual(applyVerifiedEventFacts(checked), checked);
    const revised = {
      ...row, url: row.url.replace("/events/", "/v2/events/"), title: "Preschool Storytime for Ages 3–5",
      description: "This 30-minute storytime helps children ages 3–5 build early literacy skills.",
    };
    assert.equal(applyVerifiedEventFacts(revised).attendanceNote, checked.attendanceNote);
    for (const change of [
      { date: "2027-01-28" }, { url: row.url + "0" }, { id: "sccl-another" }, { venue: "Campbell Library" },
      { time: "7:00 PM" }, { endTime: "7:00 PM" }, { description: "This hour-long storytime is for preschoolers." },
    ]) {
      const updated = { ...row, ...change };
      assert.deepEqual(applyVerifiedEventFacts(updated), updated);
    }
  }
});

test("Tully tutoring follows its public drop-in description when no signup method is enabled", () => {
  const event = {
    id: "6b05ca77441702002cebb7fa",
    definition: {
      description: "Free. First come first served. No registration required.",
      registrationInfo: { instructions: "Register by contacting the library.", enabledMethods: [], maxSeats: 10 },
    },
  };
  assert.equal(registrationFromBiblioCommons(event), "none");
  assert.equal(registrationFromBiblioCommons({ ...event, id: "6b05ca77441702002cebb7fb" }), "none");
  assert.equal(registrationFromBiblioCommons({ ...event, id: "another-session" }), "required");
  const revised = { ...event, definition: { ...event.definition, description: "Registration is required." } };
  assert.equal(registrationFromBiblioCommons(revised), "required");
  const registrationInfo = { ...event.definition.registrationInfo, provider: "BIBLIO_EVENTS" };
  const booking = { ...event, definition: { ...event.definition, registrationInfo } };
  assert.equal(registrationFromBiblioCommons(booking), "required");
});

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

test("King and Vineland show the verified early signup cutoffs on fresh and retained listings", () => {
  const guardian = "Anyone under 15 must volunteer with a parent or guardian.";
  const king = {
    source, id: "sjpl-6b04cf823d5323298876772e", title: "AI Tech Night for Families",
    venue: "King Library", date: "2026-12-18", time: "4:00 PM", registration: "required",
    description: "Registration is required.", registrationClosesBy: "2026-12-17T08:00:00.000Z",
  };
  const vineland = {
    source, id: "sjpl-691e381d06078d360078c464", title: "Volunteer Away Your Fines - Vineland",
    venue: "Vineland Library", date: "2026-12-17", time: "5:00 PM", registration: "required",
    attendanceNote: "Space is limited. Registration required.", registrationClosesBy: "2026-12-17T20:00:00.000Z",
    description: guardian + " No experience or special skills are needed. Training and supplies will be provided. Space is limited. Registration required.",
  };
  for (const [listing, when] of [[king, "midnight between December 16 and 17"], [vineland, "noon on December 17"]]) {
    const deadline = Date.parse(listing.registrationClosesBy);
    const open = registrationAtPublication(listing, deadline - 1);
    assert.equal(open.registration, "required");
    assert.ok(open.attendanceNote.includes("Registration closes at " + when + "."));
    assert.ok(open.description.includes(open.attendanceNote));
    if (listing === vineland) assert.ok(open.attendanceNote.endsWith(guardian));
    for (const entry of [listing, open]) {
      assert.deepEqual(registrationAtPublication(entry, deadline - 1), open);
      const closed = registrationAtPublication(entry, deadline);
      assert.equal(closed.registration, "closed");
      assert.ok(closed.attendanceNote.includes("Registration closed at " + when + "."));
      assert.deepEqual(registrationAtPublication(closed, deadline + 1), closed);
    }
    for (const change of [
      { registration: "full" }, { registration: "closed" }, { registrationClosesBy: null },
      { registrationClosesBy: "2026-12-17T21:00:00.000Z" }, { attendanceStatus: "needs-confirmation" },
      { attendanceNote: "Call to register." }, { description: listing.description + " Registration ends at 3 PM." },
      { time: "10:00 AM" }, { date: "2026-12-22" }, { venue: "Another Library" }, { id: "other" },
    ]) {
      const changed = registrationAtPublication({ ...listing, ...change }, deadline);
      assert.equal(changed.registration, change.registration ?? listing.registration);
      assert.doesNotMatch(changed.attendanceNote || "", /Registration close[sd]/);
    }
  }
});

test("MakeSpace keeps the library's resolved cutoff before signup opens", async () => {
  const event = {
    id: "6b186ed745a1e71d79593c1f",
    definition: { registrationInfo: {
      provider: "BIBLIO_EVENTS", waitlistEnabled: true,
      registrationEnd: { windowType: "RELATIVE", unit: "days", ordinal: 1, time: "T23:00" },
    } },
  };
  const start = new Date("2027-01-22T16:00:00-08:00");
  const end = new Date("2027-01-22T17:30:00-08:00");
  const now = new Date("2026-12-20T21:07:05Z");
  const window = { status: "UPCOMING", window_end: "2027-01-21T00:00:00" };
  const withWindow = sourceWindow => ({
    fetchImpl: async () => Response.json({ event: sourceWindow }),
  });
  assert.deepEqual(await deriveBiblioRegistration(event, start, end, now, "sccl", withWindow(window)), {
    registration: "required",
    registrationClosesBy: "2027-01-21T08:00:00.000Z",
  });
  assert.deepEqual(await deriveBiblioRegistration(event, start, end, now, "sccl", withWindow({ status: "UPCOMING" })), {
    registration: "required",
    registrationClosesBy: "2027-01-22T07:00:00.000Z",
  });
});

test("Calabazas conversation club signup stays open until the January 4 session starts", async () => {
  const event = {
    id: "6b199e5149bff129dfdd9d16",
    definition: { registrationInfo: {
      provider: "BIBLIO_EVENTS",
      waitlistEnabled: true,
      registrationEnd: { windowType: "EVENT_START", unit: "hours", ordinal: 8 },
    } },
  };
  const start = new Date("2027-01-04T16:30:00-08:00");
  const end = new Date("2027-01-04T17:30:00-08:00");
  const beforeStart = new Date(start.getTime() - 1);
  assert.deepEqual(await deriveBiblioRegistration(event, start, end, beforeStart, "sjpl"), {
    registration: "required",
    registrationClosesBy: start.toISOString(),
  });
  assert.deepEqual(await deriveBiblioRegistration(event, start, end, start, "sjpl"), {
    registration: "closed",
    registrationClosesBy: start.toISOString(),
  });
  const otherSession = { ...event, id: "other" };
  assert.deepEqual(await deriveBiblioRegistration(otherSession, start, end, beforeStart, "sjpl"), {
    registration: "required",
    registrationClosesBy: "2027-01-04T16:30:00.000Z",
    attendanceStatus: "needs-confirmation",
  });
});

test("Educational Park's workshop uses the verified cutoff when the booking window is unavailable", async () => {
  const event = {
    id: "6b301b1a3c44772f5f58f299",
    definition: { registrationInfo: {
      provider: "BIBLIO_EVENTS", waitlistEnabled: true,
      registrationEnd: { windowType: "EVENT_START", unit: "hours", ordinal: 2 },
    } },
  };
  const start = new Date("2027-01-02T12:30:00-08:00");
  const end = new Date("2027-01-02T13:30:00-08:00");
  const beforeStart = new Date("2027-01-02T11:30:00-08:00");

  assert.deepEqual(await deriveBiblioRegistration(event, start, end, beforeStart, "sjpl"), {
    registration: "required",
    registrationClosesBy: start.toISOString(),
  });
  assert.deepEqual(await deriveBiblioRegistration(event, start, end, start, "sjpl"), {
    registration: "closed",
    registrationClosesBy: start.toISOString(),
  });

  const endedWindow = {
    sjplWindowSnapshots: { [event.id]: { event: { status: "ENDED", window_end: "2027-01-02T11:00:00" } } },
  };
  assert.deepEqual(await deriveBiblioRegistration(event, start, end, beforeStart, "sjpl", endedWindow), {
    registration: "closed",
    registrationClosesBy: "2027-01-02T19:00:00.000Z",
  });
});

test("King's confirmed closure replaces only the expired signup warning from the library feed", async () => {
  const fixture = new URL("../lib/fixtures/reviewed-event-copy-2026-12-15-library-dates-and-shows.json", import.meta.url);
  const id = "6b04cf823d5323298876772e";
  const copy = JSON.parse(readFileSync(fixture)).cases.find(entry =>
    entry.field === "description" && entry.events.some(event => event.id === "sjpl-" + id));
  const cutoff = Date.parse("2026-12-17T00:00:00-08:00");
  const feed = await deriveBiblioRegistration({
    id, definition: { registrationInfo: {
      provider: "BIBLIO_EVENTS", waitlistEnabled: true,
      registrationEnd: { windowType: "RELATIVE", unit: "days", ordinal: 1, time: null },
    } },
  }, new Date("2026-12-18T16:00:00-08:00"), new Date("2026-12-18T17:30:00-08:00"), new Date(cutoff), "sjpl");
  assert.equal(feed.attendanceStatus, "needs-confirmation");
  const warning = "Check the library’s event page to see whether you can still register or join the waitlist.";
  const fresh = polishReviewedEventCopy({
    ...copy.events[0], source, description: copy.refreshed, ...feed, attendanceNote: warning,
  });
  const closed = registrationAtPublication(fresh, cutoff);
  assert.equal(closed.registration, "closed");
  assert.equal(closed.attendanceStatus, undefined);
  assert.equal(closed.attendanceNote, "Registration closed at midnight between December 16 and 17.");
  assert.ok(closed.description.endsWith(closed.attendanceNote));
  assert.deepEqual(registrationAtPublication(closed, cutoff + 1), closed);
  assert.deepEqual(registrationAtPublication({ ...fresh, attendanceNote: warning.replace("’", "'") }, cutoff), closed);
  assert.deepEqual(registrationAtPublication(fresh, cutoff - 1), fresh);
  for (const change of [
    { id: "other" }, { registrationClosesBy: "2026-12-17T09:00:00.000Z" },
    { attendanceNote: "Call to join the waitlist." }, { registration: "full" },
    { description: fresh.description + " Registration has reopened." },
  ]) {
    const changed = { ...fresh, ...change };
    assert.deepEqual(registrationAtPublication(changed, cutoff + 1), changed);
  }
});

test("Alum Rock volunteer signup closes at the library's published midnight cutoff on fresh and retained rows", async () => {
  const fixture = new URL("../lib/fixtures/reviewed-event-copy-2026-12-16-library-crafts-and-books.json", import.meta.url);
  const id = "69556c831e64afd01e51af5b";
  const copy = JSON.parse(readFileSync(fixture)).cases.find(entry =>
    entry.field === "description" && entry.events.some(event => event.id === "sjpl-" + id));
  const [session] = copy.events;
  const start = new Date("2026-12-19T12:00:00-08:00");
  const end = new Date("2026-12-19T13:00:00-08:00");
  const cutoff = Date.parse("2026-12-18T00:00:00-08:00");
  const feed = await deriveBiblioRegistration({
    id, definition: { registrationInfo: {
      provider: "BIBLIO_EVENTS", waitlistEnabled: false,
      registrationEnd: { windowType: "RELATIVE", unit: "days", ordinal: 1, time: "T17:00", date: "2024-09-20" },
    } },
  }, start, end, new Date(cutoff - 1), "sjpl");
  const fresh = polishReviewedEventCopy({ ...session, source, description: copy.refreshed, ...feed });
  const open = registrationAtPublication(fresh, cutoff - 1);
  assert.equal(open.registration, "required");
  assert.equal(Date.parse(open.registrationClosesBy), cutoff);
  assert.equal(open.attendanceNote, "Registration closes at midnight between December 17 and 18.");
  assert.ok(open.description.includes(open.attendanceNote));
  assert.match(open.description, /Anyone under 13 must volunteer with a parent or guardian/);
  const afterFeedCutoff = { ...fresh, registration: "closed" };
  const later = Date.parse(fresh.registrationClosesBy);
  assert.deepEqual(registrationAtPublication(afterFeedCutoff, later), registrationAtPublication(fresh, cutoff));
  assert.deepEqual(registrationAtPublication(afterFeedCutoff, later - 1), afterFeedCutoff);
  for (const row of [fresh, open]) {
    assert.deepEqual(registrationAtPublication(row, cutoff - 1), open);
    const closed = registrationAtPublication(row, cutoff);
    assert.equal(closed.registration, "closed");
    assert.match(closed.attendanceNote, /^Registration closed at midnight/);
    assert.ok(closed.description.includes(closed.attendanceNote));
    assert.deepEqual(registrationAtPublication(closed, cutoff + 1), closed);
  }
  for (const change of [
    { id: "other" }, { source: "Other" }, { date: "2026-12-26" }, { time: "1:00 PM" }, { venue: "King Library" },
    { registration: "full" }, { registration: "closed" }, { registrationClosesBy: "2026-12-18T20:00:00.000Z" },
    { attendanceNote: "Call to register." }, { description: fresh.description + " Walk-ins welcome." },
  ]) {
    const updated = { ...fresh, ...change };
    assert.deepEqual(registrationAtPublication(updated, cutoff), updated);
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
    assert.deepEqual(registrationAtPublication(listing, cutoff), {
      ...corrected, registration: "closed", attendanceNote: "Registration closed at midnight between December 17 and 18.",
    });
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

test("King Library's Saturday walk-ins keep the grade range and sign-in cutoff beside the booking status", () => {
  const session = {
    source, id: "sjpl-6ac40913de300e0045186d96", venue: "King Library",
    title: "Everyone Can Create: Winter Holidays Vision Board", date: "2026-12-19", time: "3:00 PM",
    registration: "required", registrationClosesBy: "2026-12-18T20:00:00.000Z",
    description: "Registration closes at 12 PM the day before class. However, if seats are still available, students in grades 3-6 can walk in on Saturday if they arrive before 3 PM to sign in.",
  };
  const now = Date.parse("2026-12-16T01:24:32Z");
  const reviewed = polishReviewedEventCopy(session);
  assert.match(reviewed.description, /If space remains, students in grades 3–6/);
  for (const registration of ["required", "full", "closed"]) {
    const event = { ...reviewed, registration, attendanceNote: "Room 225." };
    const result = registrationAtPublication(event, now);
    assert.deepEqual(result, { ...event,
      attendanceNote: "Room 225. If space remains, students in grades 3–6 can walk in on Saturday and sign in before 3 PM.",
    });
    assert.deepEqual(registrationAtPublication(result, now), result);
  }
  for (const change of [
    { virtual: true }, { source: "Another library" }, { description: "No walk-ins." },
    { description: reviewed.description.replace("can walk in", "cannot walk in") },
  ]) {
    const event = { ...reviewed, ...change };
    assert.deepEqual(registrationAtPublication(event, now), event);
  }
});

test("Mitchell Park's child-only registration survives a new blurb and respects full or closed sessions", () => {
  // https://paloalto.bibliocommons.com/v2/events/6ac5b316c6cddb004595e445
  const note = "Only children need to register.";
  const session = {
    source: "Palo Alto City Library", venue: "Mitchell Park Library", registration: "required",
    title: "STEAM Lab Saturday: Diffusion Art!", blurb: "Make colorful diffusion art.",
    description: "Kids will use ink, water, and coffee filters. Registration required for children only. Adults do not need to register.",
  };
  const reviewed = polishReviewedEventCopy(session);
  assert.ok(reviewed.description.endsWith(note));
  for (const registration of ["required", "full", "closed"]) {
    const event = { ...reviewed, registration };
    const result = registrationAtPublication(event, 0);
    assert.deepEqual(result, { ...event, attendanceNote: note });
    assert.deepEqual(registrationAtPublication(result, 0), result);
  }
  for (const change of [
    { registration: "none" }, { virtual: true }, { source }, { blurb: "Make art. " + note },
    { description: "Adults and children must register." },
  ]) {
    const event = { ...reviewed, ...change };
    assert.deepEqual(registrationAtPublication(event, 0), event);
  }
});

test("caregiver requirements stay with the occurrence that states them", () => {
  const county = "Santa Clara County Library";
  for (const [library, note] of [
    [source, "Anyone under 15 must volunteer with a parent or guardian."],
    [source, "Children age 10 or younger must be accompanied by their parents."],
    [source, "Caregivers must remain in the Children's Area during the program."],
    [county, "Parents and caregivers must stay in the Children's Room while their children participate."],
    [county, "Parents, grandparents, and caregivers must stay in the room with children under ten."],
  ]) {
    const event = { source: library, description: "Program details. " + note, attendanceNote: "Space is limited." };
    const result = registrationAtPublication(event, 0);
    assert.deepEqual(result, { ...event, attendanceNote: "Space is limited. " + note });
    assert.deepEqual(registrationAtPublication(result, 0), result);
    for (const change of [{ virtual: true }, { source: "Other" }, { description: note.replace("must", "may") }]) {
      const other = { ...event, ...change };
      assert.deepEqual(registrationAtPublication(other, 0), other);
    }
  }
});

test("San José cards keep the signer, first-visit rules, capacity and ticket instructions", () => {
  const examples = [
    ["6aa49028101eb7003f2f6e05", "First-time participants must sign a waiver."],
    ["6b0f0b9414ad16002cb78c2e", "A parent or legal guardian must sign the Exercise Program Waiver."],
    ["69f53d6c24bd39b0b5e92c3a", "New participants must complete the Exercise Waiver before their first day in the program."],
    ["6b0f0c2f14ad16002cb78c79", "The first 25 participants to arrive will be admitted. All attendees must sign an Exercise Program Waiver and Release of Liability form."],
  ];
  for (const [id, terms] of examples) {
    const event = {
      source, id: "sjpl-" + id, description: "Class details. " + terms + " More details.",
      attendanceNote: "Pick up tickets at the desk.",
    };
    const result = registrationAtPublication(event, 0);
    assert.deepEqual(result, { ...event, attendanceNote: event.attendanceNote + " " + terms });
    assert.deepEqual(registrationAtPublication(result, 0), result);
  }
  const unrelated = { source, description: "Participants can request a fee waiver. No waiver is required." };
  assert.equal(registrationAtPublication(unrelated, 0), unrelated);
});

test("Berryessa and Vineland keep related entry instructions together after the card note is complete", () => {
  const ticket = "Pick up tickets at the information desk 20 minutes before class starts.";
  const signer = "A parent or legal guardian must sign the Exercise Program Waiver.";
  const forms = "You can pick up a form at the information desk 3 days before the event or before class starts. Bring the signed form to class.";
  const capacity = "The first 32 participants to arrive will be admitted.";
  const waiver = "All attendees must sign an Exercise Program Waiver and Release of Liability form.";
  const walkIn = "No registration is available or required.";
  const signup = "Space is limited. Registration required.";
  const parent = "Anyone under 15 must volunteer with a parent or guardian.";
  const training = "No experience or special skills are needed. Training and supplies will be provided.";
  for (const [initial, original, ordered, note] of [
    [ticket, [signer, forms, ticket], [ticket, signer, forms], [ticket, signer]],
    [undefined, [capacity, walkIn, waiver], [walkIn, capacity, waiver], [capacity, waiver]],
    [signup, [parent, training, signup], [training, signup, parent], [signup, parent]],
  ]) {
    const event = { source, description: original.join(" "), attendanceNote: initial };
    const published = registrationAtPublication(event, 0);
    assert.deepEqual(published, { source, description: ordered.join(" "), attendanceNote: note.join(" ") });
    assert.ok(published.description.includes(published.attendanceNote));
    assert.deepEqual(registrationAtPublication(published, 0), published);
    const changed = { ...event, attendanceNote: "Check in upstairs." };
    const separate = registrationAtPublication(changed, 0);
    assert.equal(separate.description, event.description);
    assert.ok(separate.attendanceNote.startsWith(changed.attendanceNote));
  }
});

test("volunteer signups show the guardian rule once and preserve different branch instructions", () => {
  const { volunteers } = JSON.parse(readFileSync(new URL("../lib/fixtures/reviewed-event-copy-2026-12-16-volunteers-and-shows.json", import.meta.url)));
  const guardian = "Anyone under 15 must volunteer with a parent or guardian.";
  for (const { event, refreshed, reviewed } of volunteers) {
    // The original signup note has no guardian rule until publication.
    const original = { ...event, description: refreshed, attendanceNote: event.attendanceNote.replace(" " + guardian, "") };
    const expected = { ...event, description: reviewed };
    for (const listing of [original, { ...event, description: refreshed }, expected]) {
      assert.deepEqual(registrationAtPublication(listing, 0), expected);
    }
    assert.ok(!reviewed.includes(guardian) && event.attendanceNote.includes(guardian));
    const changed = { ...original, description: refreshed.replace("under 15", "under 16") };
    assert.deepEqual(registrationAtPublication(changed, 0), changed);
    const noSignup = registrationAtPublication({ ...original, attendanceNote: undefined }, 0);
    assert.equal(noSignup.description, refreshed);
    assert.equal(noSignup.attendanceNote, guardian);
    if (event.venue === "Edenvale Library") {
      const earlier = { ...original, description: refreshed.replace("4:45", "4:30") };
      const updated = registrationAtPublication(earlier, 0);
      assert.match(updated.description, /4:30 p\.m\./);
      assert.match(updated.attendanceNote, /4:45 p\.m\./);
    }
  }
});

test("Evergreen's closed signup keeps the guardian rule and removes the registration invitation", () => {
  const { volunteers } = JSON.parse(readFileSync(new URL("../lib/fixtures/reviewed-event-copy-2026-12-16-volunteers-and-shows.json", import.meta.url)));
  const { event, refreshed, reviewed } = volunteers.find(row => row.event.venue === "Evergreen Library");
  const guardian = "Anyone under 15 must volunteer with a parent or guardian.";
  const publish = listing => registrationAtPublication(
    polishReviewedEventCopy(applyVerifiedEventFacts(listing)), Date.parse(event.registrationClosesBy),
  );
  const retained = { ...event, description: reviewed };
  const fresh = {
    ...event, description: refreshed, url: event.url.replace("/events/", "/v2/events/"),
    attendanceNote: event.attendanceNote.replace(" " + guardian, "").replace("'", "’"),
  };
  for (const listing of [fresh, retained]) {
    const result = publish(listing);
    assert.equal(result.registration, "closed");
    assert.equal(result.attendanceStatus, null);
    assert.equal(result.attendanceNote, "Registration closed on December 16. " + guardian);
    assert.equal(result.description, reviewed.replace("Register to help clean Evergreen Library as a Branch Buddy.", "Branch Buddies help clean Evergreen Library."));
    assert.deepEqual(publish(result), result);
  }
  for (const change of [
    { date: "2026-12-17" }, { venue: "Seven Trees Library" }, { url: event.url + "a" },
    { registrationClosesBy: "2026-12-16T21:00:00.000Z" }, { attendanceNote: "Call to join the waitlist." },
    { description: reviewed + " Registration has reopened." },
  ]) {
    const changed = { ...retained, ...change };
    assert.deepEqual(publish(changed), changed);
  }
});

test("Cupertino's December clubs keep the signup desk after the opening date passes", () => {
  const desk = "Register in person at Cupertino Library's children's reference desk.";
  const now = Date.parse("2026-12-16T15:07:00Z");
  for (const [date, id, opening] of [
    ["2026-12-28", "6afe83a38b254c003ada6a08", "In-person signup opens Tuesday, December 1, at the Cupertino Library Children's Reference Desk."],
    ["2026-12-29", "6afe842e22b92c0041aae375", "In-person registration is required and opens on Tuesday, December 1, at the children's reference desk."],
    ["2026-12-30", "6afe0a7c8b254c003ada4dbf", "Register in person at the Children's Reference Desk beginning December 1."],
  ]) {
    const club = {
      date, id: "sccl-" + id, source: "Santa Clara County Library", venue: "Cupertino Library",
      registration: "required", description: "Book club. " + opening + " Bring your book.", attendanceNote: opening,
    };
    assert.equal(registrationAtPublication(club, Date.parse("2026-12-01T06:00:00Z")), club);
    const listing = registrationAtPublication(club, now);
    assert.deepEqual(listing, { ...club, description: "Book club. " + desk + " Bring your book.", attendanceNote: desk });
    assert.deepEqual(registrationAtPublication(listing, now), listing);
    const otherNote = { ...club, attendanceNote: "Ask about a waiting list." };
    assert.equal(registrationAtPublication(otherNote, now).attendanceNote, otherNote.attendanceNote);
    for (const change of [
      { date: "2027-01-28" }, { id: "sccl-other" }, { venue: "Campbell Library" }, { registration: "full" },
      { description: opening.replace("December 1", "December 20"), attendanceNote: "New signup date." },
    ]) {
      const revised = { ...club, ...change };
      assert.equal(registrationAtPublication(revised, now), revised);
    }
  }
});

test("Cupertino clubs keep the book, current grade requirement and in-person signup together", () => {
  const now = Date.parse("2026-12-16T15:37:05Z");
  const desk = "Register in person at Cupertino Library's children's reference desk.";
  const club = {
    source: "Santa Clara County Library", venue: "Cupertino Library", registration: "required",
    id: "sccl-6afe842e22b92c0041aae375", date: "2026-12-29",
  };
  const signup = "In-person registration is required and opens on Tuesday, December 1, at the children's reference desk.";
  const book = '"The Shark Prince" by Malia Maunakea. Discuss the book and make a craft.';
  const grades = "Children must currently be in grades 5–8 to join the Freedom Readers Book Club.";
  const description = `This month's Freedom Readers Book Club pick for grades 5–8 is ${book} ${desk} ${grades} Snacks provided.`;
  const expected = { ...club, attendanceNote: desk, description: `${grades} This month's pick is ${book} ${desk} Snacks provided.` };
  for (const note of [signup, desk]) {
    const event = { ...club, attendanceNote: note, description: description.replace(desk, note) };
    assert.deepEqual(registrationAtPublication(event, now), expected);
  }
  assert.deepEqual(registrationAtPublication(expected, now), expected);
  const changed = { ...club, attendanceNote: desk, description: description.replace("5–8", "6–8") };
  assert.deepEqual(registrationAtPublication(changed, now), changed);
  const voyagers = {
    ...club, id: "sccl-6afe83a38b254c003ada6a08", date: "2026-12-28", attendanceNote: desk,
    description: desk + " A copy of the book will be provided. Please read the book before the meeting and bring it with you.",
  };
  const updated = registrationAtPublication(voyagers, now);
  assert.deepEqual(updated, { ...voyagers,
    description: desk + " You'll receive a copy of the book. Please read it before the meeting and bring it with you.",
  });
  assert.deepEqual(registrationAtPublication(updated, now), updated);
});

test("Alviso's waiver supplements its midnight deadline on fresh and retained listings", () => {
  const workshop = {
    source, id: "sjpl-6b0f0c3e2c76170041d02b2b", venue: "Alviso Library",
    title: "Robotics Workshop: Presented by Power Beans Foundation", date: "2026-12-19", time: "10:00 AM",
    registration: "required", registrationClosesBy: "2026-12-19T01:00:00.000Z",
    description: "Participants need a signed waiver before taking part. Registration is required.",
  };
  const cutoff = Date.parse("2026-12-18T08:00:00Z");
  const result = registrationAtPublication(workshop, cutoff - 1);
  assert.equal(result.attendanceNote, "Registration closes at midnight between December 17 and 18. Participants need a signed waiver before taking part.");
  const opening = " Registration opens December 5, 2026, at 10:00 a.m.";
  const listed = { ...workshop, description: workshop.description + opening };
  const opensAt = Date.parse("2026-12-05T10:00:00-08:00");
  assert.equal(registrationAtPublication(listed, opensAt - 1).description, listed.description);
  assert.deepEqual(registrationAtPublication(listed, opensAt), result);
  const revised = { ...listed, description: listed.description.replace("December 5", "December 15") };
  assert.equal(registrationAtPublication(revised, opensAt).description, revised.description);
  assert.equal(Date.parse(result.registrationClosesBy), cutoff);
  const closedNote = "Registration closed at midnight between December 17 and 18. Participants need a signed waiver before taking part.";
  assert.deepEqual(registrationAtPublication(result, cutoff), { ...result, registration: "closed", attendanceNote: closedNote });
  const instructions = "Lunch is from noon to 12:30 p.m. Please bring your own lunch. Participants need a signed waiver before taking part. You'll receive a copy by email. Copies will also be available when you arrive.";
  const full = { ...workshop, description: instructions + " Registration is required." + opening };
  const reviewed = registrationAtPublication(full, cutoff - 1);
  assert.deepEqual(reviewed, { ...result,
    description: "Bring your own lunch for the break from noon to 12:30 p.m. Participants need a signed waiver before taking part. You'll receive the form by email and can also pick up a copy when you arrive. Registration is required.",
  });
  assert.deepEqual(registrationAtPublication(reviewed, cutoff), { ...reviewed, registration: "closed", attendanceNote: closedNote });
  const later = { ...full, description: full.description.replace("12:30", "12:45").replace("by email", "by mail") };
  assert.equal(registrationAtPublication(later, cutoff - 1).description, later.description.replace(opening, ""));
  const changed = { ...workshop, attendanceNote: "Call to register." };
  assert.equal(registrationAtPublication(changed, cutoff), changed);
});

test("Cambrian's conflicting yoga durations do not override the library's calendar slot", () => {
  const session = {
    source, id: "sjpl-69f53d6c24bd39b0b5e92c3a", venue: "Cambrian Library",
    title: "Community Yoga and Heartfulness Meditation", time: "10:30 AM", endTime: "12:00 PM",
    description: "The program lasts 75 minutes and is designed for adults and seniors. It includes 5 minutes for introductions, 35 minutes of yoga and pranayama (such as hatha or arkaya yoga), 5 minutes to change positions, and 25 minutes of hands-on Heartfulness relaxation and meditation.",
  };
  const result = registrationAtPublication(session, 0);
  assert.deepEqual(result, { ...session, description: session.description.replace("lasts 75 minutes and ", "") });
  const revised = { ...session, description: session.description.replace("25 minutes", "30 minutes") };
  assert.equal(registrationAtPublication(revised, 0), revised);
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
    assert.deepEqual(registrationAtPublication(entry, deadline), {
      ...listed, registration: "closed", attendanceNote: "Registration closed at 2 PM on December 19.",
    });
  }
  for (const change of [
    { registration: "full" }, { registration: "closed" }, { date: "2026-12-20" },
    { attendanceStatus: "needs-confirmation" }, { registrationClosesBy: "2026-12-19T22:30:00.000Z" },
    { description: "Registration closes at 2:30 PM. Registration required." },
    { description: "No registration required." }, { description: "Registration is optional." },
    { description: "Walk-ins welcome. Registration is required." }, { virtual: true },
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
