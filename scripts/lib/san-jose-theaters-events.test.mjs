import { test } from "node:test";
import assert from "node:assert/strict";
import { fuzzyDedupEvents } from "../../src/lib/south-bay/eventFuzzyDedup.mjs";
import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { buildEventSlugs } from "../../src/lib/south-bay/eventSlug.ts";
import { resolveEventBlurbs } from "../../src/lib/south-bay/eventBlurbs.mjs";
import {
  assertIcalCalendar,
  fetchSanJoseTheatersEvents,
} from "../generate-events.mjs";
import {
  SAN_JOSE_THEATERS_LISTINGS_URL,
  VALLEY_CHRISTIAN_CHRISTMAS,
  applyValleyChristianChristmasProgram,
  isTheaterListing,
  parsePerformanceLines,
  parseTheaterEventPage,
  parseTheaterListings,
  resolveTheaterVenue,
  theaterPerformances,
} from "./san-jose-theaters-events.mjs";
import {
  buildSourceHealth,
  sourceProblems,
  sourceRegressionProblems,
} from "./event-source-health.mjs";

test("a cancellation heading overrides the old Visit San Jose showtime", () => {
  const item = {
    title: "Jamey Johnson – Traveling Truebadour Tour",
    venue: "San Jose Civic",
    start_date: "12/9/2026",
    end_date: "12/9/2026",
  };
  const detail = {
    descriptionHtml: "<p><strong>SHOW CANCELLED</strong></p><p>Due to a family emergency, the December 9 performance has been cancelled.</p>",
    whenTimes: ["8:00 PM"],
  };
  assert.deepEqual(theaterPerformances(item, detail).performances, []);
  assert.deepEqual(theaterPerformances(item, {
    ...detail, descriptionHtml: "<p>If the show is canceled, the box office will notify ticket holders.</p>",
  }).performances, [{ date: "2026-12-09", time: "8:00 PM" }]);
});

test("the 2026 California Theatre Christmas run uses the presenter's verified starts", () => {
  const listing = {
    title: "Christmas at the California",
    link: "/theaters/events/christmas-california",
    venue: "California Theatre",
    start_date: "12/7/2026",
    end_date: "12/10/2026",
  };
  const detail = {
    whereVenue: "California Theatre",
    descriptionHtml: "<p>Monday, December 7 - Joyfully Adore</p>",
    whenTimes: [],
  };
  assert.deepEqual(theaterPerformances(listing, detail), {
    performances: [
      { date: "2026-12-07", time: "6:00 PM" },
      { date: "2026-12-08", time: "7:00 PM" },
      { date: "2026-12-09", time: "6:00 PM" },
      { date: "2026-12-10", time: "7:00 PM" },
    ],
    skip: null,
    verifiedSource: {
      url: VALLEY_CHRISTIAN_CHRISTMAS.programUrl,
      checkedAt: VALLEY_CHRISTIAN_CHRISTMAS.checkedAt,
    },
  });
  assert.equal(theaterPerformances({ ...listing, start_date: "12/8/2026" }, detail).performances.length, 0);
  assert.equal(theaterPerformances(listing, { ...detail, whereVenue: "Montgomery Theater" }).performances.length, 0);
  assert.equal(theaterPerformances({ ...listing, title: "Cancelled: Christmas at the California" }, detail).performances.length, 0);
  assert.equal(theaterPerformances(listing, { ...detail, descriptionHtml: "<p>This event has been postponed.</p>" }).performances.length, 0);
  assert.deepEqual(theaterPerformances(listing, {
    ...detail, descriptionHtml: "<p>December 7, 2026 @ 8:00 PM</p>",
  }).performances, [{ date: "2026-12-07", time: "8:00 PM" }]);
});

// sanjosetheaters.org folded into sanjose.org (Visit San Jose) in September
// 2026. The old All-in-One Event Calendar iCal export started answering HTTP
// 200 with the ~166 KB theaters landing page, the adapter parsed zero VEVENTs
// as a healthy empty season, and the per-source regression guard blocked the
// 2026-09-22 refresh: "fetchSanJoseTheatersEvents lost 59 still-upcoming
// source records". The fixtures below are the real shapes sanjose.org serves:
// the `/event-listings` JSON its theaters page loads, and the Drupal detail
// page each listing links to.

const dayPT = (offsetDays) =>
  new Date(Date.now() + offsetDays * 86_400_000).toLocaleDateString("en-CA", {
    timeZone: "America/Los_Angeles",
  });
const TODAY = dayPT(0);

function mdy(iso) {
  const [y, m, d] = iso.split("-");
  return `${m}/${Number(d)}/${y}`;
}

function longDate(iso) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function listing({ title, slug, start, end = start, dates = [start], venue, categories = "Stage &amp; Theater", flag = "On" }) {
  return {
    title,
    start_date: mdy(start),
    end_date: mdy(end),
    image: `/sites/default/files/styles/grid_listing/public/${slug}.jpg.webp?itok=x`,
    categories,
    venue,
    city: "San Jose",
    neighborhood: "Downtown",
    link: `/theaters/events/${slug}`,
    events_date: dates.join("|"),
    field_mcenery_convention_center: "Off",
    field_team_san_jose_theater: flag,
    field_hide_event_from_search: "Off",
    field_show_as_virtaul: "Off",
    field_vir: "",
    field_event_organization: "",
    field_event_description: "",
  };
}

function detailPage({ focus, time = "", venue, street, copy, bookable = true }) {
  return `<!DOCTYPE html><html><body><div role="main">
<div class="listing-detail--primary">
  <img loading="lazy" src="/sites/default/files/styles/listing_detail_image/public/show.jpg.webp?itok=Ge8D01bL" width="767" height="767" />
  <div class="listing-detail--content">
    <div class="listing-detail--content--block">
      ${copy}
    </div>
    <div class="listing-detail--content--block content-disclaimer">
      <p>PLEASE CONFIRM DETAILS DIRECTLY WITH EVENT ORGANIZER OR BOX OFFICE FOR UPDATES</p>
    </div>
  </div>
</div>
<div class="listing-detail--secondary">
  <div class="listing-detail--secondary--details">
    <div class="listing-detail--secondary--section">
      <h3>When</h3>
      <ul class="listing-detail--secondary--section--toolbar">
        <script type="text/javascript">cal_single = ics(); cal_single.addEvent('Show', '', '${venue}    ', 'x', 'y');</script>
      </ul>
      <div class="listing-detail--secondary--section--focus">${focus}
      </div>
      <div class="listing-detail--secondary--ticket-info">
        ${time ? `<p>${time}</p>` : ""}
      </div>
      <div class="listing-detail--secondary--ticket-info"></div>
    </div>
    <a href="https://sanjosetheaters.org/event/show/" target="_blank" id="event-btn--visitwebsite" class="btn event-btn">Website</a>
    ${bookable ? '<a href="https://www.ticketmaster.com/event/1C00649EF9B8E336" target="_blank" id="event-btn--booknow" class="btn event-btn">Ticket</a>' : ""}
    <div class="listing-detail--secondary--section" itemprop="address" itemscope itemtype="http://schema.org/PostalAddress">
      <h3>Where</h3>
      <div class="listing-detail--secondary--section--focus">${venue}</div>
      <span itemprop="streetAddress">${street}, </span>
      <span itemprop="addressLocality">San Jose</span>, <span itemprop="addressRegion">CA</span> <span itemprop="postalCode">95113</span>
    </div>
    <div class="listing-detail--secondary--section"><h3>Neighborhood</h3>Downtown</div>
  </div>
</div>
</div></body></html>`;
}

const LANDING_PAGE = `<!DOCTYPE html>
<html lang="en" dir="ltr"><head><meta charset="utf-8" />
<link rel="canonical" href="https://www.sanjose.org/theaters" />
<title>San Jose Theaters | Visit San Jose</title></head>
<body><div ng-app="TheaterEventListingApp"></div></body></html>`;

async function runWith(routes, options) {
  const original = globalThis.fetch;
  const requested = [];
  globalThis.fetch = async (url) => {
    const key = String(url);
    requested.push(key);
    const body = routes[key];
    if (body === undefined) return new Response("not found", { status: 404 });
    if (body instanceof Error) throw body;
    const json = key === SAN_JOSE_THEATERS_LISTINGS_URL && String(body).startsWith("[");
    return new Response(body, {
      status: 200,
      headers: { "content-type": json ? "application/json" : "text/html; charset=UTF-8" },
    });
  };
  try {
    return { events: await fetchSanJoseTheatersEvents(options), requested };
  } finally {
    globalThis.fetch = original;
  }
}

const newHopeListing = listing({
  title: "Star Wars: A New Hope [In Concert]",
  slug: "star-wars-new-hope-concert",
  start: "2027-04-10", end: "2027-04-11", dates: ["2027-04-10", "2027-04-11"],
  venue: "California Theatre", categories: "Music, Stage &amp; Theater",
});
const oldNewHopeListing = {
  ...newHopeListing,
  title: newHopeListing.title + " – Symphony San Jose",
  link: newHopeListing.link + "-symphony-san-jose",
  venue: "Center for the Performing Arts",
};
const newHopeUrl = "https://www.sanjose.org" + newHopeListing.link;
const newHopeProgram = "https://www.symphonysanjose.org/attend/2026-2027-season/concerts/star-wars-a-new-hope/";
const newHopeCopy = "<p>Symphony San Jose performs at the San Jose Center for the Performing Arts.</p>"
  + "<p>Saturday, April 10, 2027 at 2:30 p.m.<br>Saturday, April 10, 2027 at 7:30 p.m.<br>Sunday, April 11, 2027 at 2:30 p.m.</p>";
const newHopePage = (copy = newHopeCopy) => detailPage({
  focus: "Sat, Apr 10, 2027 to Sun, Apr 11, 2027", copy,
  venue: "California Theatre", street: "345 South 1st Street",
});

test("Symphony San Jose's three New Hope performances override the conflicting Where block, including the old alias", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-14T14:00:00Z") });
  const expected = [
    ["sanjosetheaters-c63176bf39888596", "2027-04-10", "2:30 PM"],
    ["sanjosetheaters-abf7910e878af9ab", "2027-04-10", "7:30 PM"],
    ["sanjosetheaters-7a74f9be20656387", "2027-04-11", "2:30 PM"],
  ];
  const oldUrl = "https://www.sanjose.org" + oldNewHopeListing.link;
  const routes = { [newHopeUrl]: newHopePage(), [oldUrl]: newHopePage() };
  for (const items of [[newHopeListing], [oldNewHopeListing], [oldNewHopeListing, newHopeListing]]) {
    const { events } = await runWith({ ...routes, [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify(items) });
    assert.deepEqual(events.map(e => [e.id, e.date, e.time]), expected);
    assert.equal(fuzzyDedupEvents(events).kept.length, 3);
    for (const event of events) {
      assert.equal(event.venue, "Center for the Performing Arts");
      assert.equal(event.address, "255 South Almaden Boulevard, San Jose, CA 95113");
      assert.equal(event.url, newHopeProgram);
      assert.deepEqual(event.occurrenceEvidence, {
        kind: "first-party-occurrence-page", sourceUrl: newHopeProgram,
        date: event.date, time: event.time, checkedAt: "2026-12-14T13:48:00.000Z",
      });
    }
  }

  const other = { ...newHopeListing, link: "/theaters/events/other-show", title: "Another concert" };
  const changed = await runWith({
    [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify([oldNewHopeListing, newHopeListing, other]),
    ...routes,
    [newHopeUrl]: newHopePage(newHopeCopy.replace("Saturday, April 10, 2027 at 7:30 p.m.<br>", "")),
    ["https://www.sanjose.org" + other.link]: newHopePage("<p>April 10, 2027 at 7:30 p.m.</p>"),
  });
  assert.deepEqual(changed.events.filter(e => e.url === newHopeProgram).map(e => e.time), ["2:30 PM", "2:30 PM"]);
  assert.equal(changed.events.length, 3);
  assert.equal(changed.events.find(e => e.title === other.title).venue, "California Theatre");
  const withdrawn = await runWith({
    [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify([oldNewHopeListing, newHopeListing, other]),
    ...routes,
    [newHopeUrl]: newHopePage("<p>SHOW CANCELLED.</p>" + newHopeCopy),
    ["https://www.sanjose.org" + other.link]: newHopePage("<p>April 10, 2027 at 7:30 p.m.</p>"),
  });
  assert.deepEqual(withdrawn.events.map(e => e.title), [other.title]);
});

test("another time, venue or season cannot inherit the April concert evidence", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-14T14:00:00Z") });
  const routes = { [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify([newHopeListing]) };
  const { events } = await runWith({
    ...routes, [newHopeUrl]: newHopePage("<p>Saturday, April 10, 2027 at 8:00 p.m.</p>"),
  });
  assert.equal(events.length, 1);
  assert.equal(events[0].time, "8:00 PM");
  assert.equal(events[0].occurrenceEvidence.sourceUrl, newHopeUrl);
  const moved = await runWith({
    ...routes, [newHopeUrl]: newHopePage().replaceAll("California Theatre", "San Jose Civic"),
  });
  assert.equal(moved.events.length, 3);
  assert.ok(moved.events.every(e => e.venue === "San Jose Civic" && e.url === newHopeUrl));
  const later = await runWith({
    [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify([newHopeListing]).replaceAll("04/", "05/").replaceAll("2027-04-", "2027-05-"),
    [newHopeUrl]: newHopePage(newHopeCopy.replaceAll("April", "May")),
  });
  assert.equal(later.events.length, 3);
  assert.ok(later.events.every(e => e.venue === "California Theatre" && e.url === newHopeUrl));
});

test("a theater detail timeout keeps only confirmed New Hope clocks still in the index", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-14T14:00:00Z") });
  const { events } = await runWith({
    [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify([newHopeListing]),
    [newHopeUrl]: newHopePage(),
  });
  const others = Array.from({ length: 4 }, (_, i) => listing({
    title: "Other concert " + i, slug: "other-" + i, start: "2027-04-09", venue: "San Jose Civic",
  }));
  const partial = { ...newHopeListing, field_event_description: newHopeCopy.replace("Saturday, April 10, 2027 at 7:30 p.m.<br>", "") };
  const routes = {
    [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify([partial, ...others]),
    [newHopeUrl]: new Error("request timeout"),
  };
  for (const item of others) {
    routes["https://www.sanjose.org" + item.link] = detailPage({ focus: "April 9, 2027", time: "7:00 PM", venue: item.venue });
  }
  const stale = { ...events[0], venue: "California Theatre", url: newHopeUrl,
    occurrenceEvidence: { ...events[0].occurrenceEvidence, sourceUrl: newHopeUrl } };
  const unlisted = { ...stale, time: "8:00 PM", occurrenceEvidence: { ...stale.occurrenceEvidence, time: "8:00 PM" } };
  const recovered = await runWith(routes, { previousEvents: [...events, stale, unlisted] });
  assert.deepEqual(recovered.events.filter(e => e.title === newHopeListing.title), [events[0], events[2]]);
});

test("verified Christmas programs survive blurb resolution without changing the performances", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-11-23T23:00:00Z") });
  const item = listing({
    title: "Christmas at the California",
    slug: "christmas-california",
    start: "2026-12-07",
    end: "2026-12-10",
    venue: "California Theatre",
  });
  const { events } = await runWith({
    [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify([item]),
    [VALLEY_CHRISTIAN_CHRISTMAS.venueUrl]: detailPage({
      focus: "December 7–10, 2026",
      venue: item.venue,
      street: "345 South 1st Street",
      copy: "<p>The Conservatory of the Arts welcomes you to Christmas at the California.</p>",
    }),
  });
  const programs = [
    ["sanjosetheaters-29fb9a2b36a0a574", "2026-12-07", "6:00 PM", "Joyfully Adore"],
    ["sanjosetheaters-e612fad939373834", "2026-12-08", "7:00 PM", "Proclaim His Glory"],
    ["sanjosetheaters-dea4be9aada6ba3e", "2026-12-09", "6:00 PM", "The Promised King"],
    ["sanjosetheaters-ce949e6801a735fa", "2026-12-10", "7:00 PM", "BEHOLD! A Conservatory Christmas Finale"],
  ];
  assert.equal(events.length, programs.length);

  const enriched = events.map((event) => applyValleyChristianChristmasProgram({
    ...event, blurb: "Hear seasonal music at California Theatre.",
  }));
  const stats = await resolveEventBlurbs(enriched, { enabled: false });
  assert.equal(stats.preexisting, programs.length);

  for (const [index, [id, date, time, program]] of programs.entries()) {
    const { description, blurb, ...occurrence } = enriched[index];
    assert.equal(occurrence.id, id);
    assert.equal(occurrence.date, date);
    assert.equal(occurrence.time, time);
    assert.equal(occurrence.url, VALLEY_CHRISTIAN_CHRISTMAS.programUrl);
    const { description: _description, ...originalOccurrence } = events[index];
    assert.deepEqual(occurrence, originalOccurrence);
    assert.ok(description.includes(`"${program}"`), description);
    assert.ok(blurb.includes(`"${program}"`), blurb);
  }

  for (const change of [
    { date: "2027-12-07" },
    { time: "8:00 PM" },
    { url: VALLEY_CHRISTIAN_CHRISTMAS.venueUrl },
    { description: "This event has been postponed." },
  ]) {
    const unrelated = { ...events[0], ...change };
    assert.equal(applyValleyChristianChristmasProgram(unrelated), unrelated);
  }
});

test("a detail timeout preserves only previously verified performances still listed by the venue", async () => {
  const date = dayPT(5);
  const venue = "California Theatre";
  const listings = Array.from({ length: 5 }, (_, i) => listing({
    title: `Concert ${i}`, slug: `concert-${i}`, start: date, venue,
  }));
  const url = "https://www.sanjose.org/theaters/events/concert-0";
  const routes = { [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify(listings) };
  for (const item of listings.slice(1)) {
    routes[`https://www.sanjose.org${item.link}`] = detailPage({
      focus: longDate(date), time: "7:30 PM", venue,
    });
  }
  const verified = {
    id: "previous-concert", date, time: "7:30 PM", title: listings[0].title, venue, url,
    source: "San Jose Theaters",
    occurrenceEvidence: {
      kind: "first-party-occurrence-page", date, time: "7:30 PM", sourceUrl: url,
      checkedAt: "2026-11-21T13:27:14.382Z",
    },
  };
  const options = { previousEvents: [
    verified,
    { ...verified, id: "different-date", date: dayPT(6) },
    { ...verified, id: "unverified-clock", occurrenceEvidence: undefined },
  ] };
  const recovered = await runWith({ ...routes, [url]: new Error("request timeout") }, options);
  assert.equal(recovered.events.length, 5);
  assert.deepEqual(recovered.events.filter((event) => event.url === url), [verified]);

  const removed = await runWith(routes, options);
  assert.equal(removed.events.length, 4);
  assert.equal(removed.events.some((event) => event.url === url), false);

  const cancelled = await runWith({
    ...routes,
    [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify([
      { ...listings[0], title: "Concert 0 (Canceled)" }, ...listings.slice(1),
    ]),
    [url]: new Error("request timeout"),
  }, options);
  assert.equal(cancelled.events.some((event) => event.url === url), false);
});

test("published matinee and evening clocks survive downstream deduplication", async () => {
  const start = dayPT(30);
  const end = dayPT(31);
  const url = "https://www.sanjose.org/theaters/events/bodyguard";
  const item = listing({ title: "The Bodyguard", slug: "bodyguard", start, end,
    dates: [start, end], venue: "Center for the Performing Arts" });
  const { events } = await runWith({
    [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify([item]),
    [url]: detailPage({ focus: `${longDate(start)} to ${longDate(end)}`,
      venue: item.venue, street: "255 South Almaden Boulevard",
      copy: `<p>${longDate(start)} @ 2pm, 7:30pm<br>${longDate(end)} @ 1pm, 6:30pm</p>` }),
  });
  assert.equal(events.length, 4, "all explicit curtain times are parsed");
  assert.equal(fuzzyDedupEvents(events).kept.length, 4,
    "a shared production URL does not merge separately sourced performances");
  for (const event of events) assert.equal(event.occurrenceEvidence.time, event.time);
  assert.equal(fuzzyDedupEvents([...events, { ...events[0], id: "copied-matinee" }]).kept.length, 4,
    "a copy of the same performance is still removed");
  const unconfirmed = events.map(({ occurrenceEvidence, ...event }) => ({
    ...event, occurrenceEvidence: { ...occurrenceEvidence, time: undefined },
  }));
  assert.equal(fuzzyDedupEvents(unconfirmed).kept.length, 2,
    "unsourced clocks do not establish extra performances");
});

test("the landing page served in place of the feed is an error, never an empty season", async () => {
  assert.throws(
    () => parseTheaterListings(LANDING_PAGE),
    /returned an HTML page titled "San Jose Theaters \| Visit San Jose", not the JSON event listing/,
  );
  await assert.rejects(
    runWith({ [SAN_JOSE_THEATERS_LISTINGS_URL]: LANDING_PAGE }),
    /HTML page/,
  );
});

test("a thrown adapter is skipped by the regression guard; an empty one blocks the refresh", () => {
  // This is the whole reason the adapter throws. Yesterday's healthy run had
  // 59 upcoming shows; an empty success reads as all of them vanishing.
  const previous = [{
    id: "fetchSanJoseTheatersEvents",
    label: "fetchSanJoseTheatersEvents",
    critical: false,
    status: "ok",
    count: 59,
    dateCounts: { [dayPT(3)]: 30, [dayPT(40)]: 29 },
    error: null,
  }];
  const definitions = [{ id: "fetchSanJoseTheatersEvents", label: "fetchSanJoseTheatersEvents", critical: false }];

  const empty = buildSourceHealth(definitions, [{ status: "fulfilled", value: [] }]);
  assert.deepEqual(
    sourceRegressionProblems({ previousSourceHealth: previous, nextSourceHealth: empty, today: TODAY }),
    ["fetchSanJoseTheatersEvents lost 59 still-upcoming source records"],
  );

  const thrown = buildSourceHealth(definitions, [{
    status: "rejected",
    reason: new Error("sanjose.org /event-listings returned an HTML page, not the JSON event listing"),
  }]);
  assert.deepEqual(
    sourceRegressionProblems({ previousSourceHealth: previous, nextSourceHealth: thrown, today: TODAY }),
    [],
  );
  const { blocking, tolerated } = sourceProblems(thrown);
  assert.deepEqual(blocking, []);
  assert.equal(tolerated.length, 1);
});

test("the listing filter is the one the sanjose.org theaters page applies", () => {
  const start = dayPT(10);
  const civic = listing({ title: "Bronco", slug: "bronco", start, venue: "San Jose Civic" });
  assert.equal(isTheaterListing(civic), true);
  // Flagged theater shows count even when the venue field names the presenter.
  assert.equal(isTheaterListing({ ...civic, venue: "Symphony San Jose" }), true);
  // Unflagged listings count only at one of the four houses.
  assert.equal(isTheaterListing({ ...civic, field_team_san_jose_theater: "Off" }), true);
  assert.equal(
    isTheaterListing({ ...civic, field_team_san_jose_theater: "Off", venue: "San Jose City Hall Plaza" }),
    false,
  );
  assert.equal(isTheaterListing({ ...civic, field_hide_event_from_search: "On" }), false);
  assert.equal(isTheaterListing({ ...civic, field_show_as_virtaul: "On" }), false);

  assert.throws(() => parseTheaterListings("[{oops"), /malformed JSON/);
  assert.throws(
    () => parseTheaterListings(JSON.stringify([{ ...civic, field_team_san_jose_theater: "Off", venue: "Sonic Runway" }])),
    /returned 1 listings but none at the four city theaters/,
  );
});

test("performance lists parse in every shape the presenters publish", () => {
  const range = { start: "2026-10-07", end: "2026-10-18" };
  const phantom = `<p><strong>Performances:</strong><br>Weds., October 7, 2026 @ 7:30pm<br>
Thurs., October 8, 2026 @ 1pm, 7:30pm<br>Sun., October 18, 2026 @ 1pm, 6:30pm</p>`;
  assert.deepEqual(parsePerformanceLines(phantom, range), [
    { date: "2026-10-07", time: "7:30 PM" },
    { date: "2026-10-08", time: "1:00 PM" },
    { date: "2026-10-08", time: "7:30 PM" },
    { date: "2026-10-18", time: "1:00 PM" },
    { date: "2026-10-18", time: "6:30 PM" },
  ]);

  // Symphony / ballet copy: "at 2 p.m. & 7 p.m."
  assert.deepEqual(
    parsePerformanceLines("<p>Saturday, December 19, 2026 at 2 p.m. &amp; 7 p.m.</p>", {
      start: "2026-12-19",
      end: "2026-12-27",
    }),
    [
      { date: "2026-12-19", time: "2:00 PM" },
      { date: "2026-12-19", time: "7:00 PM" },
    ],
  );

  // No year: taken from the listing's own run.
  assert.deepEqual(
    parsePerformanceLines("<p>Saturday, December 12th @ 2:00 PM<br>Sunday, December 13th @ 6:00 PM</p>", {
      start: "2026-12-12",
      end: "2026-12-13",
    }),
    [
      { date: "2026-12-12", time: "2:00 PM" },
      { date: "2026-12-13", time: "6:00 PM" },
    ],
  );

  // An on-sale sentence right above the list, and a doors time, are not shows.
  // stripHtml collapses newlines, so the split has to happen on the markup.
  assert.deepEqual(
    parsePerformanceLines(
      "<p><em>Tickets are on sale as of September 15, 2026.</em></p>"
        + "<p><strong>Performances</strong><br>Sat., December 26, 2026 @ 7:30pm (doors 6:30pm)"
        + "<br>Mon., December 28, 2026 @ 2pm</p>"
        + "<p>Season announced March 3, 2026 at 10am.</p>",
      { start: "2026-12-26", end: "2026-12-28" },
    ),
    [
      { date: "2026-12-26", time: "7:30 PM" },
      { date: "2026-12-28", time: "2:00 PM" },
    ],
  );
});

test("presenter mailing addresses never become venues", () => {
  // Symphony San Jose listings name the orchestra and its P.O. box as the venue.
  assert.equal(
    resolveTheaterVenue({
      whereVenue: "Symphony San Jose",
      whereAddress: "P.O. Box 790, San Jose , CA 95106",
      listingVenue: "Symphony San Jose",
      description: "Celebrate the holidays by seeing the Holiday Spectacular at the California Theatre!",
    }),
    "California Theatre",
  );
  // Broadway San Jose listings carry the CPA's street without the house name.
  assert.equal(
    resolveTheaterVenue({
      whereVenue: "Broadway San Jose",
      whereAddress: "255 Almaden Boulevard, San Jose , CA 95113",
      listingVenue: "Broadway San Jose",
      description: "",
    }),
    "Center for the Performing Arts",
  );
  assert.equal(
    resolveTheaterVenue({
      whereVenue: "Symphony San Jose",
      whereAddress: "P.O. Box 790, San Jose , CA 95106",
      listingVenue: "Symphony San Jose",
      description: "A concert somewhere downtown.",
    }),
    null,
  );
});

test("single nights take the structured show time; runs take the presenter's list", () => {
  const night = dayPT(12);
  const single = listing({ title: "Bronco", slug: "bronco", start: night, venue: "San Jose Civic" });
  const detail = parseTheaterEventPage(detailPage({
    focus: longDate(night),
    time: "08:00 PM",
    venue: "San Jose Civic",
    street: "135 West San Carlos Street",
    copy: "<p>After 35 years of playing and touring the world together…</p>",
  }));
  assert.equal(detail.whereVenue, "San Jose Civic");
  assert.deepEqual(detail.whenTimes, ["8:00 PM"]);
  assert.match(detail.image, /^https:\/\/www\.sanjose\.org\/sites\/default\/files\/styles\/listing_detail_image\//);
  assert.deepEqual(theaterPerformances(single, detail), {
    performances: [{ date: night, time: "8:00 PM" }],
    skip: null,
  });

  // A doors time in the structured block is not the curtain time.
  const withDoors = parseTheaterEventPage(detailPage({
    focus: longDate(night), time: "Doors 6:30 PM / Show 7:30 PM", venue: "San Jose Civic",
    street: "135 West San Carlos Street", copy: "<p>Bronco.</p>",
  }));
  assert.deepEqual(withDoors.whenTimes, ["7:30 PM"]);

  const noTime = parseTheaterEventPage(detailPage({
    focus: longDate(night), venue: "Center for the Performing Arts",
    street: "255 South Almaden Boulevard", copy: "<p>Regresa el fenómeno de la comedia.</p>",
  }));
  assert.deepEqual(theaterPerformances(single, noTime), {
    performances: [],
    skip: "no published show time",
  });

  // Opera San José and Broadway San Jose runs come from their own feeds.
  const run = listing({
    title: "Phantom of The Opera – Broadway San Jose",
    slug: "phantom-opera-broadway-san-jose",
    start: dayPT(20),
    end: dayPT(22),
    dates: [dayPT(20), dayPT(21), dayPT(22)],
    venue: "Center for the Performing Arts",
    categories: "Broadway San Jose, Stage &amp; Theater: Musicals",
  });
  assert.deepEqual(theaterPerformances(run, detail).skip, "presenter-owned run (dedicated source)");
});

test("San Jose Civic's two February 26 shows keep distinct starts, tickets and event links", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-15T04:00:00Z") });
  const item = listing({
    title: "Max Amini Live in San Jose!", slug: "max-amini-live-san-jose",
    start: "2027-02-26", venue: "San Jose Civic", categories: "Comedy, Stage &amp; Theater",
  });
  const url = "https://www.sanjose.org" + item.link;
  const page = (time) => detailPage({
    focus: "Fri, Feb 26, 2027", time, venue: item.venue, street: "135 West San Carlos Street",
    copy: "<p>Max Amini brings his stand-up tour to San Jose for 2 shows.</p>",
  });
  const { events } = await runWith({
    [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify([item]),
    [url]: page("6:00 PM, 9:00 PM"),
  });
  assert.deepEqual(events.map(e => [e.time, e.occurrenceEvidence.time, e.occurrenceEvidence.sourceUrl]), [
    ["6:00 PM", "6:00 PM", url], ["9:00 PM", "9:00 PM", url],
  ]);
  assert.equal(fuzzyDedupEvents(events).kept.length, 2);
  const reviewed = events.map(e => applyVerifiedEventFacts(e));
  const pages = buildEventSlugs(fuzzyDedupEvents(reviewed).kept);
  assert.equal(pages.size, 2);
  assert.equal(pages.get("2027-02-26-max-amini-live-in-san-jose")?.time, "6:00 PM");
  assert.equal(reviewed[0].url, url);
  assert.match(reviewed[1].url, /\/event\/1C00658DBC35A5DF$/);
  for (const event of reviewed) {
    assert.equal(event.attendanceNote, "Ages 13 and up.");
    assert.deepEqual(applyVerifiedEventFacts(event), event);
  }
  for (const other of [{ date: "2027-02-27" }, { venue: "California Theatre" }, { time: "8:00 PM" }]) {
    assert.equal(applyVerifiedEventFacts({ ...events[1], ...other }).url, url);
  }
  for (const time of ["6 PM &amp; 9 PM", "6 PM and 9 PM"]) {
    assert.deepEqual(parseTheaterEventPage(page(time)).whenTimes, ["6:00 PM", "9:00 PM"], time);
  }
  for (const time of ["6:00 PM", "6 PM – 9 PM", "6 PM, doors at 5 PM", "6 PM, ends at 9 PM", "6 PM, 6:00 PM"]) {
    assert.deepEqual(theaterPerformances(item, parseTheaterEventPage(page(time))).performances,
      [{ date: item.events_date, time: "6:00 PM" }], time);
  }
});

test("upcoming shows publish in the event shape the refresh expects", async () => {
  const night = dayPT(5);
  const runStart = dayPT(30);
  const runEnd = dayPT(31);
  const listings = [
    listing({ title: "Bronco", slug: "bronco", start: night, venue: "San Jose Civic", categories: "Music, Stage &amp; Theater" }),
    listing({
      title: "Matilda The Musical",
      slug: "matilda-musical",
      start: runStart,
      end: runEnd,
      dates: [runStart, runEnd],
      venue: "Montgomery Theater",
      categories: "Children&#039;s Musical Theater (CMT), Kids &amp; Family, Stage &amp; Theater",
    }),
    listing({
      title: "Fiddler on the Roof – Opera San José",
      slug: "fiddler-roof-opera-san-jose",
      start: runStart,
      end: runEnd,
      dates: [runStart, runEnd],
      venue: "California Theatre",
    }),
    listing({ title: "Last Season's Show", slug: "old-show", start: dayPT(-30), venue: "San Jose Civic" }),
    { ...listing({ title: "Sonic Runway", slug: "sonic-runway", start: night, venue: "San Jose City Hall Plaza" }), field_team_san_jose_theater: "Off" },
  ];
  const { events, requested } = await runWith({
    [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify(listings),
    "https://www.sanjose.org/theaters/events/bronco": detailPage({
      focus: longDate(night),
      time: "08:00 PM",
      venue: "San Jose Civic",
      street: "135 West San Carlos Street",
      copy: "<p>After 35 years of playing and touring the world together, Bronco is one of the most legendary groups in Mexican music history.</p>",
    }),
    "https://www.sanjose.org/theaters/events/matilda-musical": detailPage({
      focus: `${longDate(runStart)} to ${longDate(runEnd)}`,
      venue: "Montgomery Theater",
      street: "271 South Market Street",
      copy: `<p>CMT San Jose presents Matilda.</p><p>${longDate(runStart)} @ 7pm<br>${longDate(runEnd)} @ 2pm, 7pm</p>`,
    }),
  });

  // Past and non-theater listings are never fetched, and neither is the opera
  // run, which fetchOperaSanJoseEvents reads from operasj.org itself.
  assert.deepEqual(requested.sort(), [
    SAN_JOSE_THEATERS_LISTINGS_URL,
    "https://www.sanjose.org/theaters/events/bronco",
    "https://www.sanjose.org/theaters/events/matilda-musical",
  ].sort());

  assert.deepEqual(
    events.map((e) => `${e.date} ${e.time} ${e.title}`),
    [
      `${night} 8:00 PM Bronco`,
      `${runStart} 7:00 PM Matilda The Musical`,
      `${runEnd} 2:00 PM Matilda The Musical`,
      `${runEnd} 7:00 PM Matilda The Musical`,
    ],
  );
  const [bronco, matilda] = events;
  assert.equal(bronco.source, "San Jose Theaters");
  assert.equal(bronco.city, "san-jose");
  assert.equal(bronco.venue, "San Jose Civic");
  assert.equal(bronco.address, "135 West San Carlos Street, San Jose, CA 95113");
  assert.equal(bronco.url, "https://www.sanjose.org/theaters/events/bronco");
  assert.equal(bronco.cost, "paid");
  assert.equal(bronco.endTime, null);
  assert.match(bronco.id, /^sanjosetheaters-[0-9a-f]{16}$/);
  assert.match(bronco.description, /^After 35 years/);
  assert.equal(bronco.occurrenceEvidence.kind, "first-party-occurrence-page");
  assert.equal(bronco.occurrenceEvidence.sourceUrl, bronco.url);
  assert.equal(bronco.occurrenceEvidence.date, night);
  assert.equal(bronco.kidFriendly, false);
  // Visit San Jose tags nearly every booking "Stage & Theater"; a concert is
  // still music, the way the old sanjosetheaters.org rows were filed.
  assert.equal(bronco.category, "music");
  assert.equal(matilda.venue, "Montgomery Theater");
  assert.equal(matilda.address, "271 South Market Street, San Jose, CA 95113");
  assert.equal(matilda.kidFriendly, true);
  assert.equal(new Set(events.map((e) => e.id)).size, events.length);
});

test("a biographical show title is not a storytime or a Kids and Family listing", async () => {
  const start = dayPT(5);
  const venue = "Center for the Performing Arts";
  const shows = [
    ["The Simon & Garfunkel Story", "simon-garfunkel-story", "Broadway San Jose, Stage &amp; Theater: Musicals"],
    ["Storytime Onstage", "storytime", "Stage &amp; Theater"],
    ["A Winter Story", "winter-story", "Kids &amp; Family"],
  ];
  const routes = {
    [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify(shows.map(([title, slug, categories]) =>
      listing({ title, slug, start, venue, categories }))),
  };
  for (const [title, slug] of shows) {
    routes["https://www.sanjose.org/theaters/events/" + slug] = detailPage({
      focus: longDate(start), time: "04:00 PM", venue, street: "255 South Almaden Boulevard", copy: "<p>" + title + "</p>",
    });
  }
  const { events } = await runWith(routes);
  assert.deepEqual(shows.map(([title]) => events.find(e => e.title === title)?.kidFriendly), [false, true, true]);
});

test("theater listings retain explicit admission ages beyond the short description", async () => {
  const night = dayPT(5);
  const venue = "Center for the Performing Arts";
  const categories = "Comedy, Kids &amp; Family";
  const listings = [
    listing({ title: "Allexcited", slug: "allexcited-0", start: night, venue, categories }),
    listing({ title: "Family Improv", slug: "family-improv", start: night, venue, categories }),
  ];
  const details = {
    focus: longDate(night),
    time: "04:00 PM",
    venue,
    street: "255 South Almaden Boulevard",
  };
  const { events } = await runWith({
    [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify(listings),
    "https://www.sanjose.org/theaters/events/allexcited-0": detailPage({
      ...details,
      copy: `<p>${"Alex returns with a musical stand-up special. ".repeat(6)}</p><p>Strictly for audiences aged 13 and above!</p>`,
    }),
    "https://www.sanjose.org/theaters/events/family-improv": detailPage({
      ...details,
      copy: "<p>Recommended for audiences aged 13 and above.</p>",
    }),
  });
  const [allexcited, familyImprov] = events;
  assert.doesNotMatch(allexcited.description, /13 and above/);
  assert.equal(allexcited.attendanceNote, "Admission is limited to ages 13 and up.");
  assert.equal(allexcited.kidFriendly, false);
  assert.equal(familyImprov.attendanceNote, undefined);
  assert.equal(familyImprov.kidFriendly, true);
});

test("a stage monologue tagged Music retains the venue's 18+ admission rule", async () => {
  const night = dayPT(5);
  const venue = "Montgomery Theater";
  const slug = "alpha-centauri-starring-andrey-burkovskiy";
  const item = listing({
    title: "Alpha Centauri starring Andrey Burkovskiy",
    slug,
    start: night,
    venue,
    categories: "Music, Stage &amp; Theater",
  });
  const { events: [event] } = await runWith({
    [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify([item]),
    ["https://www.sanjose.org/theaters/events/" + slug]: detailPage({
      focus: longDate(night),
      time: "07:30 PM",
      venue,
      street: "271 South Market Street",
      copy: `<p>${"A story of history's forgotten people. ".repeat(8)}</p>`
        + "<p>Alpha Centauri is a monologue. Please note: Ages 18+ only.</p>",
    }),
  });
  assert.equal(event.category, "arts");
  assert.equal(event.attendanceNote, "Admission is limited to ages 18 and up.");
  assert.deepEqual(event.sourceAudiences, ["Adults, ages 18+"]);
  assert.equal(event.kidFriendly, false);
});

test("announced theater performances omit unverified offers until the booking link appears", async () => {
  const night = dayPT(5);
  const venue = "San Jose Civic";
  const item = listing({ title: "Jess Lee Radiant Tour", slug: "jess-lee-radiant", start: night, venue });
  const url = "https://www.sanjose.org/theaters/events/jess-lee-radiant";
  const details = {
    focus: longDate(night),
    time: "08:00 PM",
    venue,
    street: "135 West San Carlos Street",
    copy: `<p>${"Jess Lee brings her tour to San Jose Civic. ".repeat(7)}</p><p>Please note: A ticketing link is coming soon!</p>`,
  };
  const routes = { [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify([item]) };
  const { events: [pending] } = await runWith({ ...routes, [url]: detailPage({ ...details, bookable: false }) });
  assert.equal(pending.cost, null);
  assert.equal(pending.attendanceNote, "The venue says a ticket link is coming soon.");
  assert.equal(pending.time, "8:00 PM");
  assert.equal(pending.occurrenceEvidence.sourceUrl, url);

  const { events: [noticeFirst] } = await runWith({ ...routes, [url]: detailPage({
    ...details, bookable: false,
    copy: "<p><strong>Please Note:</strong> A ticketing link is coming soon!</p>" +
      "<p>Jess Lee brings her tour to San Jose Civic.</p>" + "<p>Additional program details.</p>".repeat(8),
  }) });
  assert.match(noticeFirst.description, /^Jess Lee brings her tour/);
  assert.equal(noticeFirst.attendanceNote, pending.attendanceNote);
  assert.equal(noticeFirst.cost, null);
  assert.equal(noticeFirst.id, pending.id);

  const { events: [bookable] } = await runWith({ ...routes, [url]: detailPage(details) });
  assert.equal(bookable.id, pending.id);
  assert.equal(bookable.cost, "paid");
  assert.equal(bookable.attendanceNote, undefined);
});

test("specific theater source categories survive generic stage tags and incidental prose", async () => {
  const night = dayPT(5);
  const cases = [
    { title: "Marisela: Eterna Tour 2026", categories: "Music, Music: Latin, Stage &amp; Theater", copy: "Her latest tour visits the Civic.", expected: "music" },
    { title: "Álvaro Díaz – Omakase Tour", categories: "Music, Music: Latin, Sports: 2026, Stage &amp; Theater", copy: "A rapper and artist performs on stage.", expected: "music" },
    { title: "Candlelight: Tribute to Adele", categories: "Music, Stage &amp; Theater", copy: "A performance at the California Theatre.", expected: "music" },
    { title: "Professor Brian Cox – Emergence", categories: "Educational, Lecture, Music, Stage &amp; Theater, Visual Arts", copy: "A presentation about the universe.", expected: "education" },
    { title: "Dan and Phil: Hard Launch World Tour", categories: "Comedy, Stage &amp; Theater", copy: "Two friends visit the Civic.", expected: "arts" },
    { title: "Be Like Blippi", categories: "Kids &amp; Family, Stage &amp; Theater", copy: "Blippi visits the Civic.", expected: "family" },
    { title: "Dog Man: The Musical", categories: "Sports: 2026, Stage &amp; Theater, Stage &amp; Theater: Musicals", copy: "A musical production with a live orchestra.", expected: "arts" },
    { title: "Love Actually in Concert", categories: "Broadway San Jose, Music, Stage &amp; Theater: Musicals", copy: "A film-score concert.", expected: "music" },
    { title: "The Legend of Korra in Concert - Broadway San Jose", categories: "Broadway San Jose, Stage &amp; Theater: Musicals", copy: "An orchestra concert.", expected: "music" },
    { title: "Matilda The Musical", categories: "Children&#039;s Musical Theater (CMT), Kids &amp; Family, Stage &amp; Theater", copy: "A musical for families.", expected: "family" },
    { title: "The San Jose Nutcracker", categories: "Music, Stage &amp; Theater", copy: "A ballet production.", expected: "arts" },
    { title: "The Sleeping Beauty", categories: "Music, SJ250, Stage &amp; Theater", copy: "Symphony San Jose presents a classic alongside New Ballet. The Sleeping Beauty ballet comes alive on stage.", expected: "arts" },
    { title: "The Sleeping Beauty in Concert", categories: "Music, Stage &amp; Theater", copy: "Hear the score of The Sleeping Beauty ballet.", expected: "music" },
    { title: "Tchaikovsky: Orchestral Suites", categories: "Music, Stage &amp; Theater", copy: "Music from The Sleeping Beauty ballet.", expected: "music" },
    { title: "The Nutcracker in Concert", categories: "Music, Music: Classical, Stage &amp; Theater", copy: "An orchestra concert.", expected: "music" },
    { title: "My Very First Nutcracker – New Ballet & Symphony San Jose", categories: "Kids &amp; Family, Stage &amp; Theater", copy: "A ballet production.", expected: "arts" },
    { title: "Dance for the Holidays", categories: "Dance, Kids &amp; Family, Music, Stage &amp; Theater", copy: "A dance performance.", expected: "arts" },
    { title: "My Very First Symphony – Symphony San Jose", categories: "Kids &amp; Family", copy: "An orchestra concert for families.", expected: "music" },
    { title: "A Community Gathering", categories: "Stage &amp; Theater, Sports: 2026", copy: "Neighbors gather at the Civic.", expected: "community" },
  ];
  const routes = {};
  const listings = cases.map((item, i) => {
    const slug = `category-${i}`;
    routes[`https://www.sanjose.org/theaters/events/${slug}`] = detailPage({
      focus: longDate(night), time: "08:00 PM", venue: "San Jose Civic",
      street: "135 West San Carlos Street", copy: `<p>${item.copy}</p>`,
    });
    return listing({ ...item, slug, start: night, venue: "San Jose Civic" });
  });
  routes[SAN_JOSE_THEATERS_LISTINGS_URL] = JSON.stringify(listings);
  const { events } = await runWith(routes);
  assert.equal(events.length, cases.length);
  for (const item of cases) {
    assert.equal(events.find((event) => event.title === item.title)?.category, item.expected, item.title);
  }
});

test("a site change that breaks most detail pages is an error, not a short season", async () => {
  const listings = [1, 2, 3, 4, 5].map((n) =>
    listing({ title: `Show ${n}`, slug: `show-${n}`, start: dayPT(n + 3), venue: "San Jose Civic" }));
  await assert.rejects(
    runWith({
      [SAN_JOSE_THEATERS_LISTINGS_URL]: JSON.stringify(listings),
      "https://www.sanjose.org/theaters/events/show-1": detailPage({
        focus: longDate(dayPT(4)), time: "07:00 PM", venue: "San Jose Civic",
        street: "135 West San Carlos Street", copy: "<p>Show one.</p>",
      }),
    }),
    /4\/5 sanjose\.org theater pages failed/,
  );
});

test("iCal adapters reject a non-calendar body instead of parsing it as empty", () => {
  assert.throws(
    () => assertIcalCalendar(LANDING_PAGE, "San Jose Theaters"),
    /San Jose Theaters iCal feed returned an HTML page titled "San Jose Theaters \| Visit San Jose", not a calendar/,
  );
  assert.throws(() => assertIcalCalendar("", "Town of Los Gatos"), /0 bytes that do not open a VCALENDAR/);
  const empty = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n";
  assert.equal(assertIcalCalendar(empty, "Town of Los Gatos"), empty);
  assert.equal(assertIcalCalendar(`\uFEFF${empty}`, "Town of Los Gatos"), `\uFEFF${empty}`);
});
