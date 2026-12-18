import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

import { scrapeChildrensDiscoveryMuseum, normalizePlaywrightEvent } from "../playwright-scrapers.mjs";
import { fetchInboundEvents, fetchPlaywrightEvents, isEventTimeBackfillCandidate } from "../generate-events.mjs";
import { polishReviewedEventCopy } from "../../src/lib/south-bay/eventCopyEdits.mjs";
import { applyVerifiedEventFacts, isVerifiedExhibitReopening, verifiedExhibitSchedule } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { SOUTH_BAY_EVENTS } from "../../src/data/south-bay/events-data.ts";
import { isEventPublishable } from "../../src/lib/south-bay/eventOccurrence.mjs";
import { resolveRetired, retireSlugs, snapshotEvent } from "../../src/lib/south-bay/eventSlugLedger.mjs";
import { parseCdmExhibitRange, parseCdmOccurrenceDate } from "./cdm-events.mjs";

const programs = [
  { title: "Toddler Storytime", date: "Every Wednesday through Sunday", time: "11:30 am in the Wonder Cabinet", type: "Ongoing" },
  { title: "All Ages Storytime", date: "Every Tuesday", time: "11:30 am in the Theatre", type: "Ongoing" },
];

function calendarPage(rows) {
  return {
    setExtraHTTPHeaders: async () => {},
    goto: async (url) => assert.equal(url, "https://www.cdm.org/calendar/"),
    waitForTimeout: async () => {},
    evaluate: async () => rows,
  };
}

test("museum weekly programs publish only on the organizer's stated weekdays", async () => {
  for (const [today, expectedTitles] of [
    ["2026-10-15", ["Toddler Storytime"]],
    ["2026-10-18", ["Toddler Storytime"]],
    ["2026-10-19", []],
    ["2026-10-20", ["All Ages Storytime"]],
    ["2026-10-21", ["Toddler Storytime"]],
  ]) {
    const events = await scrapeChildrensDiscoveryMuseum(calendarPage(programs), { today });
    assert.deepEqual(events.map((event) => event.title), expectedTitles, today);
    for (const event of events) {
      const normalized = normalizePlaywrightEvent(event);
      assert.equal(normalized.date, today);
      assert.equal(normalized.time, "11:30 am");
      assert.equal(normalized.cost, "paid");
      assert.equal(normalized.venue, "Children's Discovery Museum");
    }
  }
});

test("the museum's Christmas closure overrides weekly labels and retained toddler storytimes", async () => {
  const curated = SOUTH_BAY_EVENTS.find(event => event.id === "cdm-toddler-storytime");
  const [raw] = await scrapeChildrensDiscoveryMuseum(calendarPage(programs), { today: "2026-12-24" });
  for (const today of ["2026-12-24", "2026-12-25", "2026-12-26", "2027-01-01"]) {
    const open = today !== "2026-12-25";
    assert.equal(curated.excludedDates?.includes(today) ?? false, !open, today);
    assert.equal((await scrapeChildrensDiscoveryMuseum(calendarPage(programs), { today })).length, Number(open), today);
    for (const url of [raw.url, "https://www.cdm.org/recurring-event/toddler-storytime/"]) {
      const checked = applyVerifiedEventFacts({ ...raw, date: today, url });
      assert.equal(isEventPublishable(checked), open, today);
      assert.deepEqual(applyVerifiedEventFacts(checked), checked);
    }
  }
  const other = { ...raw, date: "2026-12-25", source: "Another library" };
  assert.deepEqual(applyVerifiedEventFacts(other), other);
  assert.equal(parseCdmOccurrenceDate("Weekdays", "2026-12-25"), null);
  assert.equal(parseCdmOccurrenceDate("Saturday, December 26", "2026-12-25"), "2026-12-26");
});

test("the iceless rink skips Christmas without changing the exhibit run or losing the previous link", async () => {
  const calendar = calendarPage([{
    type: "Special Exhibit", title: "Iceless Skating Rink", date: "November 21 - January 10", time: "Museum Hours",
  }]);
  const rink = async today => normalizePlaywrightEvent((await scrapeChildrensDiscoveryMuseum(calendar, { today }))[0]);
  const eve = await rink("2026-12-24");
  assert.equal(eve.date, "2026-12-24");
  assert.match(eve.attendanceNote, /closed December 25/);
  const [retained] = fetchPlaywrightEvents({ events: [eve], today: "2026-12-25" });
  const next = applyVerifiedEventFacts(retained);
  assert.deepEqual(next, applyVerifiedEventFacts(await rink("2026-12-25")));
  assert.deepEqual([next.id, next.date, next.displayDate, next.startDate, next.endDate, next.time],
    [eve.id, "2026-12-26", "Sat, Dec 26", "2026-11-21", "2027-01-10", null]);
  assert.deepEqual(verifiedExhibitSchedule(eve, "2026-12-25").hours, {});
  assert.equal(verifiedExhibitSchedule(eve, "2026-12-24").hours.thu, "9:30 AM-1:00 PM");
  assert.equal(verifiedExhibitSchedule(next, "2026-12-26").hours.sat, "9:30 AM-4:30 PM");
  assert.equal(verifiedExhibitSchedule(next, "2026-12-28").hours.mon, "9:30 AM-4:30 PM");
  assert.equal(verifiedExhibitSchedule(next, "2027-01-01").hours.fri, "9:30 AM-4:30 PM");
  assert.equal(verifiedExhibitSchedule(next, "2027-01-04"), null);
  assert.equal(isVerifiedExhibitReopening(next, "2026-12-25"), true);
  assert.deepEqual(applyVerifiedEventFacts(next), next);
  assert.equal((await rink("2026-12-26")).date, next.date);
  assert.equal(verifiedExhibitSchedule({ ...eve, endDate: "2026-12-25" }, "2026-12-25").nextVisit, null);
  assert.equal(verifiedExhibitSchedule({ ...eve, virtual: true }, "2026-12-25"), null);
  assert.equal(verifiedExhibitSchedule({ ...eve, url: "https://www.cdm.org/calendar/" }, "2026-12-25"), null);
  const ledger = retireSlugs({}, [retained], [next], "2026-12-25");
  const { redirects } = resolveRetired(ledger, [next], [], "2026-12-25");
  assert.equal(redirects.get("2026-12-25-iceless-skating-rink"), "2026-12-26-iceless-skating-rink");
});

test("museum keeps dated special events and rejects unrecognized recurrence", async () => {
  const rows = [
    { title: "Mars Expedition with VEX Robotics", date: "Saturday, October 17", time: "10:30 am – 12:00 pm", type: "Special Event" },
    { title: "Unresolved Recurring Program", date: "Every other Wednesday", time: "11:30 am", type: "Ongoing" },
  ];
  const events = await scrapeChildrensDiscoveryMuseum(calendarPage(rows), { today: "2026-10-15" });
  assert.deepEqual(events.map(({ title, date, time, endTime }) => ({ title, date, time, endTime })), [
    { title: "Mars Expedition with VEX Robotics", date: "2026-10-17", time: "10:30 am", endTime: "12:00 pm" },
  ]);
});

test("the dated Nowruz celebration gets the museum's full schedule", async () => {
  const url = "https://www.cdm.org/event/nowruz/";
  const [row] = await scrapeChildrensDiscoveryMuseum(calendarPage([{
    celebration: true, title: "Nowruz around the World", date: "Saturday, March 27", url,
  }]), { today: "2026-12-16" });
  const raw = normalizePlaywrightEvent(row);
  const reviewed = applyVerifiedEventFacts(raw);
  assert.deepEqual([reviewed.date, reviewed.time, reviewed.endTime], ["2027-03-27", "10:00 AM", "3:00 PM"]);
  const old = { ...raw, id: "af9c17b39fff", date: "2027-03-20", time: "10:00 AM", endTime: "2:00 PM" };
  assert.equal(isEventPublishable(old), false);
  assert.equal(isEventPublishable(reviewed), true);
  const ledger = retireSlugs({}, [old], [reviewed], "2026-12-16");
  const { redirects } = resolveRetired(ledger, [reviewed], [], "2026-12-16");
  assert.equal(redirects.get("2027-03-20-nowruz-around-the-world"), "2027-03-27-nowruz-around-the-world");
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const revised = { ...raw, time: "11:00 AM", endTime: "3:00 PM" };
  assert.deepEqual(applyVerifiedEventFacts(revised), revised);
  const anotherYear = { ...raw, date: "2028-03-20" };
  assert.deepEqual(applyVerifiedEventFacts(anotherYear), anotherYear);
});

test("the Purple Museum's holiday season cannot become a timed opening on December 12", () => {
  const newsletter = {
    id: "purple-museum-holiday-newsletter",
    title: '"Discover the Holidays" at the Purple Museum',
    startsAt: "2026-12-12T00:00:00-08:00",
    cityKey: "san-jose",
    location: "Children's Discovery Museum of San Jose, 180 Woz Way, San Jose, CA 95110",
    sourceUrl: "https://www.cdm.org/recurring-event/discover-the-holidays-at-the-purple-museum/",
  };
  const [event] = fetchInboundEvents({ events: [newsletter], today: "2026-11-26" });
  assert.equal(isEventTimeBackfillCandidate(event), false);
  const misdatedOpening = { ...event, time: "9:30 AM" };
  assert.equal(isEventPublishable(misdatedOpening), false);
  const retired = snapshotEvent(misdatedOpening);
  assert.equal(retired.time, undefined);
  assert.match(retired.description, /December 12 through January 10/);
  assert.equal(retired.url, newsletter.sourceUrl);
  assert.equal(isEventPublishable({ ...misdatedOpening, title: "Holiday craft session" }), true);
});

test("December 1 Polar Bear storytime keeps its all-ages audience and named book", () => {
  const listing = {
    date: "2026-12-01",
    title: "Polar Bear, Polar Bear, What Do You Hear? All Ages Storytime",
    url: "https://www.cdm.org/recurring-event/all-ages-storytime/",
    time: "11:30 AM",
    kidFriendly: true,
    audienceAge: "kids",
    description: "Weekly all-ages storytime featuring Bill Martin Jr.'s book. Children make animal sounds.",
  };
  const reviewed = applyVerifiedEventFacts(listing);
  assert.equal(reviewed.audienceAge, "all");
  assert.equal(reviewed.kidFriendly, true);
  assert.equal(reviewed.time, "11:30 AM");
  assert.equal(reviewed.description, "The December 1 all-ages storytime features Bill Martin Jr.'s book. Children make animal sounds.");
  const later = { ...listing, date: "2026-12-08" };
  assert.deepEqual(applyVerifiedEventFacts(later), {
    ...later,
    audienceAge: "all",
    cost: "paid",
    costNote: "Included with museum admission.",
    attendanceNote: "Included with museum admission.",
  });
});

test("two December museum newsletter listings retain paid admission", () => {
  const base = { cost: null, category: "family", source: "City Newsletter" };
  const career = applyVerifiedEventFacts({
    ...base, date: "2026-12-13", url: "https://www.cdm.org/event/career-pathways/",
  });
  assert.equal(career.cost, "paid");
  assert.equal(career.costNote, "Included with museum admission.");
  const sweater = applyVerifiedEventFacts({
    ...base, date: "2026-12-18", title: "Ugly Sweater Day at the Purple Museum",
    url: "https://www.cdm.org/recurring-event/discover-the-holidays-at-the-purple-museum/",
    blurb: "Wear a holiday sweater and save $2 on museum admission.",
  });
  assert.equal(sweater.cost, "paid");
  assert.equal(sweater.kidFriendly, true);
  assert.equal(sweater.costNote, "Museum admission required.");
  assert.match(sweater.blurb, /save \$2/);
  assert.deepEqual(applyVerifiedEventFacts(sweater), sweater);
});

test("December 17 museum newsletter variants retain admission, audience, clocks and book credit", () => {
  const { cases } = JSON.parse(readFileSync(new URL(
    "./fixtures/reviewed-event-copy-2026-12-17-museum-programs.json", import.meta.url,
  )));
  const starts = { "2026-12-18": "09:30", "2026-12-19": "10:00", "2026-12-22": "11:30", "2026-12-31": "00:00" };
  const events = cases.map(({ events: [row], refreshed }) => ({
    id: row.id, title: row.title, cityKey: "san-jose", sourceUrl: row.url,
    location: row.venue + ", 180 Woz Way, San Jose, CA 95110", description: refreshed,
    startsAt: row.date + "T" + starts[row.date] + ":00-08:00",
  }));
  const listings = fetchInboundEvents({ events, today: "2026-12-17" });
  assert.equal(listings.length, 4);
  for (const listing of listings) {
    const verified = applyVerifiedEventFacts(listing);
    const reviewed = polishReviewedEventCopy(verified);
    assert.equal(reviewed.cost, "paid", listing.title);
    assert.equal(reviewed.kidFriendly, true, listing.title);
    assert.equal(reviewed.description, cases.find(row => row.events[0].date === listing.date).reviewed);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
    if (listing.date === "2026-12-31") {
      assert.equal(reviewed.time, "12:00 PM");
      assert.match(reviewed.attendanceNote, /Doors open at 9:30 AM/);
      assert.match(reviewed.description, /Choo Choo Soul/);
    } else {
      assert.equal(reviewed.time, listing.time);
    }
    if (listing.date === "2026-12-22") {
      assert.match(verified.description, /Kazuno Kohara/);
      const cached = { ...reviewed, blurb: "Read Kazuna Kahara's book." };
      assert.equal(applyVerifiedEventFacts(cached).blurb, "Read Kazuno Kohara's book.");
    } else {
      const other = { ...listing, url: "https://www.cdm.org/calendar/" };
      assert.deepEqual(applyVerifiedEventFacts(other), other);
      const later = { ...listing, date: "2027-12-31" };
      assert.deepEqual(applyVerifiedEventFacts(later), later);
    }
  }
});

test("the iceless rink stays listed as an exhibit during its confirmed run", () => {
  const events = [{
    id: "rink-newsletter", title: "Sock Skating at the Children's Discovery Museum",
    startsAt: "2026-11-21T09:30:00-08:00", cityKey: "san-jose",
    location: "Children's Discovery Museum of San Jose, 180 Woz Way, San Jose, CA 95110",
    sourceUrl: "https://secure2.convio.net/cdm/site/R?i=newsletter-link",
  }];
  const [opening] = fetchInboundEvents({ events, today: "2026-11-19" });
  const exhibit = applyVerifiedEventFacts(opening);
  assert.deepEqual([exhibit.date, exhibit.time, exhibit.endTime, exhibit.ongoing], ["2026-11-21", null, null, true]);
  assert.equal(exhibit.venue, "Children's Discovery Museum, Traveling Exhibit Hall");
  assert.equal(exhibit.url, "https://www.cdm.org/event/iceless-skating-rink/2026-11-21/");
  const [active] = fetchInboundEvents({ events, today: "2027-01-10" });
  assert.equal(active.id, opening.id);
  assert.equal(active.date, "2027-01-10");
  assert.equal(active.startDate, exhibit.date);
  assert.equal(applyVerifiedEventFacts(active).title, exhibit.title);
  assert.deepEqual(fetchInboundEvents({ events, today: "2027-01-11" }), []);
  assert.equal(isEventTimeBackfillCandidate(exhibit), false);
});

test("the museum calendar supplies the rink throughout its public run without a newsletter occurrence", async () => {
  // https://www.cdm.org/calendar/ and https://www.cdm.org/hours-pricing/
  const document = {
    body: { innerText: [
      "Special Exhibit", "Iceless Skating Rink", "November 21 - January 10", "Museum Hours",
      "Art Activity", "Autumn Still Life", "November 10 - December 5", "Daily in the Art Studio",
    ].join("\n") },
    querySelectorAll: () => [],
  };
  const calendar = {
    ...calendarPage([]),
    evaluate: async (extract) => runInNewContext(`(${extract})()`, { document }),
  };
  const first = Array.from(
    await scrapeChildrensDiscoveryMuseum(calendar, { today: "2026-11-24" }),
    normalizePlaywrightEvent,
  );
  assert.equal(first.length, 1);
  assert.equal(first[0].url, "https://www.cdm.org/event/iceless-skating-rink/2026-11-21/");
  assert.equal(first[0].time, null);
  assert.equal(first[0].attendanceNote, "The museum is closed Thursday, November 26, for Thanksgiving.");
  const [rolled] = fetchPlaywrightEvents({ events: first, today: "2026-11-25" });
  assert.equal(rolled.date, "2026-11-25");
  assert.equal(rolled.displayDate, "Wed, Nov 25");
  assert.equal(rolled.id, first[0].id);
  const [last] = (await scrapeChildrensDiscoveryMuseum(calendar, { today: "2027-01-10" })).map(normalizePlaywrightEvent);
  assert.deepEqual([last.id, last.date, last.startDate, last.endDate, last.ongoing], [
    first[0].id, "2027-01-10", "2026-11-21", "2027-01-10", true,
  ]);
  assert.equal(last.attendanceNote, undefined);
  assert.equal((await scrapeChildrensDiscoveryMuseum(calendar, { today: "2027-01-11" })).length, 0);
  assert.deepEqual(fetchPlaywrightEvents({ events: first, today: "2027-01-11" }), []);
});

test("museum exhibit ranges preserve written years and reject expired or impossible dates", () => {
  assert.deepEqual(parseCdmExhibitRange("November 21 – January 10, 2027", "2026-11-20"), {
    startDate: "2026-11-21",
    endDate: "2027-01-10",
  });
  for (const label of ["November 31 - January 10", "June 18 - June 1", "September through November", "November 21, 2025 - January 10, 2026"]) {
    assert.equal(parseCdmExhibitRange(label, "2026-11-25"), null, label);
  }
});

test("the December robotics demo cannot borrow museum opening time from the newsletter link", () => {
  const events = [{
    id: "robotics-newsletter", title: "Robotics Demonstration with Team Quixilver",
    startsAt: "2026-12-13T00:00:00-08:00", cityKey: "san-jose",
    location: "Children's Discovery Museum of San Jose, 180 Woz Way, San Jose, CA 95110",
    description: "The newsletter gives no start time.",
    sourceUrl: "https://secure2.convio.net/cdm/site/R?i=newsletter-link",
  }];
  const [row] = fetchInboundEvents({ events, today: "2026-11-19" });
  assert.equal(row.url, "");
  const unconfirmed = applyVerifiedEventFacts({ ...row, time: "10:00 AM" });
  assert.equal(unconfirmed.time, null);
  assert.equal(unconfirmed.attendanceStatus, "needs-confirmation");
  assert.equal(isEventTimeBackfillCandidate(unconfirmed), false);
});

test("both timed Quixilver newsletters keep the Kids filter and the museum's noon finish", () => {
  const demo = {
    title: "Robotics Demonstration with Team Quixilver", cityKey: "san-jose",
    location: "Children's Discovery Museum of San Jose, 180 Woz Way, San Jose, CA 95110",
    startsAt: "2026-12-13T10:00:00-08:00", sourceUrl: "https://www.cdm.org/event/team-quixilver-robotics/",
  };
  const rows = fetchInboundEvents({ today: "2026-12-13", events: [
    { ...demo, id: "dec3", endsAt: "2026-12-13T12:00:00-08:00",
      description: "High school robotics team Quixilver demonstrates a competition robot. Young visitors can take the controls and drive the robot." },
    { ...demo, id: "dec10", endsAt: "2026-12-13T14:00:00-08:00",
      description: "Meet FTC Robotics Team Quixilver 8404. Kids can drive the robot themselves." },
  ] });
  assert.equal(rows.length, 2);
  for (const row of rows) {
    const event = applyVerifiedEventFacts(row);
    assert.deepEqual([event.category, event.kidFriendly, event.time, event.endTime],
      ["family", true, "10:00 AM", "12:00 PM"]);
    assert.deepEqual(applyVerifiedEventFacts(event), event);
  }
  for (const change of [{ date: "2026-12-14" }, { url: "https://www.cdm.org/calendar/" }, { time: "1:00 PM" }]) {
    const other = { ...rows[1], ...change };
    assert.equal(applyVerifiedEventFacts(other).endTime, "2:00 PM");
  }
});

test("the dated Quixilver calendar listing links to the museum's event page", async () => {
  const [row] = await scrapeChildrensDiscoveryMuseum(calendarPage([{
    title: "Team Quixilver Robotics",
    date: "Sunday, December 13",
    time: "10:00 am – 12:00 pm",
    type: "Special Event",
  }]), { today: "2026-12-01" });
  const [retained] = fetchPlaywrightEvents({ events: [normalizePlaywrightEvent(row)], today: "2026-12-01" });
  const event = applyVerifiedEventFacts(retained);
  assert.equal(event.url, "https://www.cdm.org/event/team-quixilver-robotics/");
  assert.equal(event.time, "10:00 AM");
  assert.match(event.endTime, /^12:00 pm$/i);
  assert.match(event.description, /Quixilver 8404/);
  assert.deepEqual(applyVerifiedEventFacts(event), event);
});

test("the museum's holiday events use its public schedule and links", () => {
  const holidayRows = [
    ["Noon Year's Eve Celebration", "2026-12-31", "12:00 PM", null, "noon-years-eve"],
    ["El Día de los Tres Reyes Magos", "2027-01-09", "10:00 AM", "3:30 PM", "el-dia-de-los-tres-reyes-magos"],
  ];
  const events = holidayRows.map(([title, date], index) => ({
    id: `holiday-${index}`, title, startsAt: `${date}T00:00:00-08:00`, cityKey: "san-jose",
    location: "Children's Discovery Museum of San Jose, 180 Woz Way, San Jose, CA 95110",
    sourceUrl: "https://secure2.convio.net/cdm/site/R?i=newsletter-link",
    description: "The newsletter gives no start time.",
  }));
  const result = fetchInboundEvents({ events, today: "2026-11-19" }).map(applyVerifiedEventFacts);
  assert.deepEqual(result.map(({ title, date, time, endTime, url, kidFriendly }) => [title, date, time, endTime, url, kidFriendly]),
    holidayRows.map(([title, date, time, endTime, slug]) => [title, date, time, endTime, `https://www.cdm.org/event/${slug}/`, true]));
  const [noonYearsEve, threeKingsDay] = result;
  assert.equal(noonYearsEve.cost, "paid");
  assert.match(noonYearsEve.attendanceNote, /Doors open at 9:30 AM.*museum admission/);
  assert.deepEqual(applyVerifiedEventFacts(noonYearsEve), noonYearsEve);
  assert.equal(threeKingsDay.cost, null);
});

test("museum date labels reject stale, impossible and contradictory dates without annual rollover", () => {
  const today = "2026-10-15";
  for (const label of ["Every other Tuesday", "Every day", "Every Tuesday in summer", "October 10 - November 6", "February 30, 2027", "Friday, October 17", "October 14", "January 17"]) {
    assert.equal(parseCdmOccurrenceDate(label, today), null, label);
  }
  assert.equal(parseCdmOccurrenceDate("Saturday, October 17", today), "2026-10-17");
  assert.equal(parseCdmOccurrenceDate("October 17, 2027", today), "2027-10-17");
  assert.equal(parseCdmOccurrenceDate("Every Tuesday", "2026-02-30"), null);
  assert.equal(parseCdmOccurrenceDate("Weekdays", today), today);
  assert.equal(parseCdmOccurrenceDate("Weekends", today), null);
  assert.equal(parseCdmOccurrenceDate("Weekends", "2026-10-18"), "2026-10-18");
  assert.equal(parseCdmOccurrenceDate("Every Saturday through Tuesday", "2026-10-18"), "2026-10-18");
  assert.equal(parseCdmOccurrenceDate("Every Saturday through Tuesday", "2026-10-21"), null);
});
