import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { backfillVerifiedEventTimes, capUpcomingEventSources } from "../generate-events.mjs";
import { briefingEventContext, briefingEventWhen, hasAmbiguousBriefingWeekday, isBriefingEventAvailable } from "../lib/city-briefing-integrity.mjs";
import { polishReviewedEventCopy } from "../../src/lib/south-bay/eventCopyEdits.mjs";
import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";

test("a weekday that appears at both ends of a briefing window needs a calendar date", () => {
  const start = "2026-11-30";
  const end = "2026-12-07";
  assert.equal(hasAmbiguousBriefingWeekday("The tree lighting is at Civic Center Plaza Monday.", start, end), true);
  assert.equal(hasAmbiguousBriefingWeekday("The tree lighting is Mon, Dec. 7.", start, end), false);
  assert.equal(hasAmbiguousBriefingWeekday("The tree lighting is Monday, December 7.", start, end), false);
  assert.equal(hasAmbiguousBriefingWeekday("The open house is Wednesday.", start, end), false);
  assert.equal(hasAmbiguousBriefingWeekday("The open house is Monday.", "2026-12-02", "2026-12-07"), false);
  const events = [{ title: "Monday Night Crochet" }];
  assert.equal(hasAmbiguousBriefingWeekday("Monday Night Crochet meets at the library.", start, end, events), false);
  assert.equal(hasAmbiguousBriefingWeekday("Monday Night Crochet meets at the library on Monday.", start, end, events), true);
});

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

// https://sjpl.bibliocommons.com/events/6a7e0a15d4b10d0030064537
test("the briefing distinguishes a public rehearsal from the performance it prepares for", () => {
  const event = {
    title: "Chinese Orchestra", venue: "Calabazas Library", city: "san-jose",
    category: "music", date: "2026-12-15", time: "1:30 PM", source: "San Jose Public Library",
  };
  for (const description of [
    "Chinese Orchestra This is an Open Rehearsal featuring the Chinese Erhu.",
    "The open rehearsal features the erhu. The public can watch the group prepare for an upcoming performance.",
  ]) {
    assert.match(briefingEventContext({ ...event, description }), /format: open rehearsal/);
  }
  const concert = { ...event, description: "The concert follows an open rehearsal last week." };
  assert.doesNotMatch(briefingEventContext(concert), /open rehearsal/);
});

// https://sjpl.bibliocommons.com/events/6b18b8eb14ad16002cb97b36
test("moving the Calabazas rehearsal invitation into the preview preserves the briefing format", () => {
  const fixture = new URL("../lib/fixtures/reviewed-event-copy-2026-12-17-library-sessions.json", import.meta.url);
  const sessions = JSON.parse(readFileSync(fixture, "utf8"));
  const { event } = sessions.find(row => row.event.title === "Chinese Orchestra");
  const original = { ...event, city: "san-jose", category: "music" };
  const edited = polishReviewedEventCopy(original);
  assert.match(edited.blurb, /open rehearsal/);
  assert.doesNotMatch(edited.description, /open rehearsal/);
  assert.match(briefingEventContext(edited), /format: open rehearsal/);
  assert.equal(briefingEventContext(edited), briefingEventContext(original));
  assert.equal(briefingEventContext({ ...edited, blurb: original.blurb }), briefingEventContext(original));
  assert.doesNotMatch(briefingEventContext({ ...edited, blurb: "Hear the erhu in concert." }), /format: open rehearsal/);

  // A cached preview alone cannot turn a later concert into a rehearsal.
  const concert = { ...edited, description: "The concert follows an open rehearsal last week." };
  assert.doesNotMatch(briefingEventContext(concert), /format: open rehearsal/);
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

// https://sccl.bibliocommons.com/v2/events/69fa6349caf93436005a0360
// https://sccl.bibliocommons.com/v2/events/6af8f561e4f7a1002c07f432
test("briefing input carries library eligibility beyond the signup note", () => {
  const source = "Santa Clara County Library";
  const chess = "Attendees are expected to know the rules of chess and must be able to play independently.";
  const signup = "Registration is not required, but space is limited.";
  const chessClub = {
    source, title: "Milpitas Children's Chess Club", venue: "Milpitas Library",
    description: signup + " " + chess, attendanceNote: signup,
  };
  assert(briefingEventContext(chessClub).endsWith("attendance details: " + signup + " " + chess));
  assert.equal(briefingEventContext({ ...chessClub, attendanceNote: signup + " " + chess }),
    briefingEventContext(chessClub));

  const limit = "Space is limited to 30 children ages 2–5.";
  const miniMakers = {
    source, title: "Mini Makers", venue: "Cupertino Library",
    description: limit + " No registration is required.",
  };
  assert(briefingEventContext(miniMakers).endsWith("attendance details: " + limit));

  const babyEligibility = "The storytime is for babies ages 0–1 who aren't walking yet and their caregivers.";
  const storytime = {
    source, title: "Baby Storytime & Stay and Play", venue: "Los Altos Library",
    description: babyEligibility + " The 20-minute program includes songs and rhymes.",
  };
  assert(briefingEventContext(storytime).endsWith("attendance details: " + babyEligibility));

  // https://sccl.bibliocommons.com/v2/events/6b075f4f614b8b0045fa4781
  const boardGames = {
    source, title: "Board Game Day", venue: "Saratoga Library",
    description: "The games are for ages 6 and up.",
  };
  assert.match(briefingEventContext(boardGames), /attendance details: The games are for ages 6 and up\./);
});

// https://sccl.bibliocommons.com/v2/events/6b19ac31c3c08a00336ac969
test("briefing input retains an adult audience alongside a library's participation limit", () => {
  const event = {
    title: "Lunar New Year Teacup Art",
    venue: "Milpitas Library",
    source: "Santa Clara County Library",
    audienceAge: "adult",
    sourceAudiences: ["Adults"],
    attendanceNote: "First come, first served while supplies last. One session per person across all branches.",
  };
  const context = briefingEventContext(event);
  assert.match(context, /listed audience: Adults;/);
  assert(context.endsWith(event.attendanceNote));
  assert.doesNotMatch(briefingEventContext({ ...event, audienceAge: "all" }), /listed audience/);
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

test("Frosty's ticket slots prove the date without becoming the published start time", async () => {
  const slot = {
    title: "Frosty's Christmas Bar - San Jose, CA", date: "2026-11-29",
    displayDate: "Sun, Nov 29", time: "10:00 PM", endTime: "10:15 PM",
    venue: "The Continental Bar - Lounge and Patio", city: "san-jose",
    url: "https://www.universe.com/events/frostys-christmas-bar-san-jose-ca-tickets-PDBG10?ref=ticketmaster",
    category: "community", source: "Ticketmaster",
    attendanceNote: "Ages 21+. Bring a physical government-issued photo ID.",
  };
  const candidates = [
    { ...slot, id: "tm-late" },
    { ...slot, id: "tm-early", time: "4:00 PM", endTime: "4:15 PM" },
  ].map(event => applyVerifiedEventFacts(event, { preserveTicketSlotTime: true }));
  await backfillVerifiedEventTimes(candidates, { backfill: async () => {} });
  assert.deepEqual(candidates.map(event => event.time), ["10:00 PM", "4:00 PM"]);
  const kept = capUpcomingEventSources(candidates, "2026-11-29");
  assert.equal(kept.length, 1);
  const verified = applyVerifiedEventFacts(kept[0]);
  assert.equal(verified.time, null);
  assert.equal(verified.endTime, null);
  assert.equal(verified.timedEntry, true);
  assert.equal(verified.attendanceNote, "Ages 21+. Bring a physical government-issued photo ID. Choose an arrival time when you book. Walk-up tickets depend on availability.");
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  assert.equal(briefingEventWhen(verified), "Sun, Nov 29");
  assert.equal(isBriefingEventAvailable(slot), false);
  assert.equal(isBriefingEventAvailable(verified), false);
  const context = briefingEventContext(slot);
  assert.doesNotMatch(context, /10:00 PM|Reserve ahead/);
  assert.match(context, /Choose an arrival time when you book/);
});

test("briefings distinguish a booked appointment from a public event with a start time", () => {
  const listing = { title: "Vintage Media Lab", time: "10:00 AM", date: "2026-12-22" };
  const now = Date.parse("2026-12-22T13:07:07Z");
  assert.equal(isBriefingEventAvailable({ ...listing, registration: "appointment-only" }, now), false);
  assert.equal(isBriefingEventAvailable({ ...listing, registration: "required" }, now), true);
  assert.equal(isBriefingEventAvailable({ ...listing, timedEntry: true }, now), true);
});
