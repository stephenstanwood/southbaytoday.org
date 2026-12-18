import assert from "node:assert/strict";
import test from "node:test";
import { filterClosedLibraryEvents, shouldDropLibraryEventOnClosure } from "../../src/lib/south-bay/libraryClosures.mjs";
import { applyVerifiedEventFacts, verifiedExhibitSchedule } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { biblioEventOccurrence } from "../lib/library-event-details.mjs";
import { fetchSjsuEvents } from "../generate-events.mjs";

const lego = {
  source: "Palo Alto City Library", city: "palo-alto", venue: "Downtown Library",
  title: "LEGO Tuesdays!", date: "2026-12-29", time: "4:00 PM", endTime: "5:00 PM",
  url: "https://paloalto.bibliocommons.com/events/68afa7b0022de53d00d27187",
};
const taiChi = {
  source: "Palo Alto City Library", city: "palo-alto", venue: "Rinconada Library",
  title: "Tai Chi with Nelson Ng", date: "2027-03-28", time: "10:00 AM", endTime: "12:00 PM",
  url: "https://paloalto.bibliocommons.com/events/6afe4de68b254c003ada60a2",
};

const kwanzaa = "https://events.sjsu.edu/event/kwanzaa-a-celebration-of-culture-and-tradition-7863";

test("King Library keeps the final weekend of the Kwanzaa exhibit as the campus feed rolls forward", async t => {
  const dates = ["Sat, 02 Jan 2027", "Sun, 03 Jan 2027"];
  t.mock.method(globalThis, "fetch", async input => {
    if (String(input) === "https://events.sjsu.edu/calendar.xml") {
      const items = dates.map(day => `<item><title>Kwanzaa: A Celebration of Culture and Tradition at King Library</title>
        <link>${kwanzaa}</link><pubDate>${day} 00:00:00 -0800</pubDate>
        <description>An exhibition at the AAACNA Studies Center.</description></item>`).join("");
      return new Response(`<rss><channel>${items}</channel></rss>`);
    }
    return Response.json({ page: { total: 1 }, events: [
      { event: { localist_url: kwanzaa, location_name: "King Library", room_number: "AAACNA Studies Center, 5th Floor" } },
    ] });
  });
  for (const date of ["2027-01-02", "2027-01-03"]) {
    const events = await fetchSjsuEvents();
    assert.equal(events.length, 1);
    const exhibit = applyVerifiedEventFacts(events[0]);
    assert.equal(exhibit.ongoing, true);
    assert.deepEqual([exhibit.date, exhibit.startDate, exhibit.endDate, exhibit.time],
      [date, "2026-12-19", "2027-01-03", null]);
    assert.match(exhibit.attendanceNote, /through January 3, 2027/);
    dates.shift();
  }
});

test("San José library visits skip Christmas closures and keep New Year's Eve", () => {
  const exhibit = {
    source: "SJSU Events", venue: "King Library, AAACNA Studies Center, 5th Floor",
    url: kwanzaa, ongoing: true, time: null, date: "2026-12-19",
  };
  const kits = {
    source: "San Jose Public Library", city: "san-jose", venue: "Berryessa Library",
    url: "https://sjpl.bibliocommons.com/events/6b2096566c2ff6003a151ee9",
    attendanceNote: "Ask at the information desk.",
    ...biblioEventOccurrence({ start: "2026-12-14", end: "2026-12-31" }, new Date("2026-12-18T19:00Z")).fields,
  };
  for (const row of [exhibit, kits]) {
    const current = applyVerifiedEventFacts(row);
    assert.match(current.attendanceNote, /closed December 24/);
    assert.deepEqual(applyVerifiedEventFacts(current), current);
    for (const date of ["2026-12-24", "2026-12-25"]) {
      const next = applyVerifiedEventFacts({ ...row, date });
      assert.deepEqual([next.date, next.displayDate], ["2026-12-26", "Sat, Dec 26"]);
      assert.deepEqual(verifiedExhibitSchedule(next, date).hours, {});
      assert.equal(shouldDropLibraryEventOnClosure(next), false);
      assert.deepEqual(applyVerifiedEventFacts(next), next);
    }
    assert.equal(shouldDropLibraryEventOnClosure({ ...current, date: "2026-12-31" }), false);
    for (const change of [{ virtual: true }, { time: "3:30 PM" }, { ongoing: false }, { source: "Unrelated" }, { venue: "Another Library" }]) {
      const other = { ...row, date: "2026-12-24", ...change };
      assert.deepEqual(applyVerifiedEventFacts(other), other);
    }
  }
  assert.match(applyVerifiedEventFacts(kits).attendanceNote, /^Ask at the information desk\./);
  assert.doesNotMatch(applyVerifiedEventFacts(kits).attendanceNote, /January/);
  assert.match(applyVerifiedEventFacts(exhibit).attendanceNote, /December 24–25 and January 1/);
  assert.equal(applyVerifiedEventFacts({ ...exhibit, date: "2027-01-01" }).date, "2027-01-02");
  assert.equal(shouldDropLibraryEventOnClosure({ ...kits, date: "2027-01-01" }), true);
  assert.equal(shouldDropLibraryEventOnClosure({ ...kits, date: "2026-12-31", source: "Another Library" }), true);
});

test("Milpitas Winter Reading Bingo stays available on both short days and skips Christmas visits", () => {
  const run = { start: "2026-12-01", end: "2026-12-31" };
  const listing = {
    id: "sccl-6b05d51e3377ce00332d53ce", title: "Winter Reading Bingo",
    source: "Santa Clara County Library", venue: "Milpitas Library",
    url: "https://sccl.bibliocommons.com/events/6b05d51e3377ce00332d53ce",
    attendanceNote: "Pick up your prize January 2–10, 2027.",
  };
  for (const day of ["18", "24", "25", "26", "31"]) {
    const date = "2026-12-" + day;
    const occurrence = biblioEventOccurrence(run, new Date(date + "T19:00Z"));
    const raw = { ...listing, ...occurrence.fields };
    const visit = applyVerifiedEventFacts(raw);
    assert.equal(visit.date, day === "25" ? "2026-12-26" : date);
    assert.deepEqual([visit.startDate, visit.endDate, visit.time], [run.start, run.end, null]);
    assert.equal(shouldDropLibraryEventOnClosure(visit), false);
    assert.ok(visit.attendanceNote.startsWith(listing.attendanceNote));
    assert.match(visit.attendanceNote, /10 AM to 5 PM on December 24 and 31/);
    assert.deepEqual(applyVerifiedEventFacts(visit), visit);
    if (day === "25") {
      assert.equal(shouldDropLibraryEventOnClosure(raw), true);
      assert.deepEqual(verifiedExhibitSchedule(visit, date).hours, {});
      assert.equal(visit.displayDate, "Sat, Dec 26");
      assert.equal(verifiedExhibitSchedule(visit).hours.sat, "10:00 AM-7:00 PM");
    }
    if (day !== "24" && day !== "31") continue;
    assert.equal(verifiedExhibitSchedule(visit).hours.thu, "10:00 AM-5:00 PM");
    for (const change of [
      { venue: "Los Altos Library" }, { source: "Another publisher" }, { id: "sccl-other" },
      { title: "Another event" }, { ongoing: false }, { endDate: "2027-01-05" }, { time: "5:00 PM" }, { endTime: "5:01 PM" },
    ]) {
      const other = { ...raw, ...change };
      assert.equal(verifiedExhibitSchedule(other), null);
      assert.equal(shouldDropLibraryEventOnClosure(other), true);
    }
    assert.equal(verifiedExhibitSchedule({ ...raw, virtual: true }), null);
  }
});

test("Palo Alto closure dates remove only the affected meetings of recurring programs", () => {
  const neighbors = [
    { ...lego, date: "2026-12-22" },
    { ...taiChi, date: "2027-03-21" },
    { ...taiChi, date: "2027-04-04" },
  ];
  const result = filterClosedLibraryEvents([lego, ...neighbors, taiChi]);
  assert.deepEqual(result, { kept: neighbors, dropped: [lego, taiChi] });
});

test("the extended winter break is specific to three Palo Alto branches", () => {
  for (const venue of ["Downtown Library", "College Terrace Library", "Children's Library", "Children’s Library"]) {
    for (const date of ["2026-12-24", "2026-12-29", "2027-01-01", "2027-03-28"]) {
      assert.equal(shouldDropLibraryEventOnClosure({ ...lego, venue, date }), true, venue + " " + date);
    }
    for (const date of ["2026-12-23", "2027-01-02"]) {
      assert.equal(shouldDropLibraryEventOnClosure({ ...lego, venue, date }), false);
    }
  }
  for (const row of [
    { ...lego, source: "Another Library", city: "another-city" },
    { ...lego, venue: "Rinconada Library" },
    { ...lego, venue: "Mitchell Park Library" },
    { ...lego, venue: "Mitchell Park Community Center (Adobe Room)" },
    { ...taiChi, venue: "Mitchell Park (Mitchell Park Bowl)" },
    { ...taiChi, virtual: true },
  ]) assert.equal(shouldDropLibraryEventOnClosure(row), false);
});

test("Mitchell Park and Rinconada close at 5 PM on both eves", () => {
  for (const venue of ["Mitchell Park Library", "Rinconada Library"]) {
    for (const date of ["2026-12-24", "2026-12-31"]) {
      const row = { ...lego, venue, date };
      assert.equal(shouldDropLibraryEventOnClosure(row), false);
      assert.equal(shouldDropLibraryEventOnClosure({ ...row, time: "5:00 PM", endTime: null }), true);
      assert.equal(shouldDropLibraryEventOnClosure({ ...row, endTime: "5:30 PM" }), true);
    }
    for (const date of ["2026-12-25", "2027-01-01", "2027-03-28"]) {
      assert.equal(shouldDropLibraryEventOnClosure({ ...lego, venue, date }), true);
    }
  }
});

const countyPrograms = [
  // The two dates in each series have separate, active calendar records.
  ["2026-12-24", "6abbf8bb7c8c150075766cfc", "Los Altos", "Toddler Storytime", "10:30 AM", "11:00 AM"],
  ["2026-12-31", "6abbf8bb7c8c150075766cfd", "Los Altos", "Toddler Storytime", "10:30 AM", "11:00 AM"],
  ["2026-12-24", "6aa04ff74995480655edf449", "Los Altos", "Preschool Storytime", "3:30 PM", "4:00 PM"],
  ["2026-12-31", "6aa04ff74995480655edf44a", "Los Altos", "Preschool Storytime", "3:30 PM", "4:00 PM"],
  ["2026-12-24", "6a037111c7d3cd580058b599", "Saratoga", "Family Storytime", "11:00 AM", "11:30 AM"],
  ["2026-12-31", "6a037111c7d3cd580058b59a", "Saratoga", "Family Storytime", "11:00 AM", "11:30 AM"],
  ["2026-12-24", "6aff9cab22b92c0041ab1a92", "Cupertino", "Winter Holiday Movie: Home Alone", "2:00 PM", "3:45 PM"],
].map(([date, id, branch, title, time, endTime]) => ({
  source: "Santa Clara County Library", venue: branch + " Library", date, title, time, endTime,
  url: "https://sccl.bibliocommons.com/events/" + id,
}));

test("county libraries keep the seven confirmed programs before both 5 PM holiday closings", () => {
  assert.deepEqual(filterClosedLibraryEvents(countyPrograms), { kept: countyPrograms, dropped: [] });
});

test("county early closings follow branch hours even for holiday programs", () => {
  for (const date of ["2026-12-24", "2026-12-31"]) {
    const event = { ...countyPrograms[0], date, venue: "Campbell Library", time: "4:00 PM", endTime: "5:00 PM" };
    assert.equal(shouldDropLibraryEventOnClosure(event), false);
    const holiday = { ...event, title: date === "2026-12-24" ? "Christmas Stories" : "New Year's Eve" };
    assert.equal(shouldDropLibraryEventOnClosure({ ...holiday, time: "5:00 PM", endTime: null }), true);
    assert.equal(shouldDropLibraryEventOnClosure({ ...holiday, endTime: "5:01 PM" }), true);
    assert.equal(shouldDropLibraryEventOnClosure({ ...event, time: null, endTime: null }), true);
    assert.equal(shouldDropLibraryEventOnClosure({ ...event, source: "San Jose Public Library" }), true);
    assert.equal(shouldDropLibraryEventOnClosure({ ...event, venue: "Santa Clara City Library" }), true);
    assert.equal(shouldDropLibraryEventOnClosure({ ...event, virtual: true, time: "6:00 PM", endTime: null }), false);
  }
  for (const [date, title] of [["2026-12-25", "Christmas Stories"], ["2027-01-01", "New Year's Day"]]) {
    assert.equal(shouldDropLibraryEventOnClosure({ ...countyPrograms[0], date, title }), true);
  }
  const regular = { ...countyPrograms[0], date: "2026-12-17", time: "5:30 PM", endTime: "6:00 PM" };
  assert.equal(shouldDropLibraryEventOnClosure(regular), false);
});
