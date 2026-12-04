import assert from "node:assert/strict";
import test from "node:test";
import {
  collectPlaywrightSourceResults,
  normalizePlaywrightEvent,
  runScraper,
  scrapeTheTechUpcoming,
} from "../playwright-scrapers.mjs";
import { fetchPlaywrightEvents } from "../generate-events.mjs";
import { deduplicateEventSlots, deduplicateEventTitles, deduplicateEventUrls } from "../lib/event-url-dedup.mjs";
import { fuzzyDedupEvents } from "../../src/lib/south-bay/eventFuzzyDedup.mjs";
import { buildEventSlugs } from "../../src/lib/south-bay/eventSlug.ts";
import {
  showtimeEvidenceMatchesUrl,
  TECH_INTERACTIVE_CALENDAR_URL,
  TECH_INTERACTIVE_SCHEDULE_URL,
} from "../../src/lib/south-bay/eventOccurrence.mjs";
import { normalizeClockTime } from "../lib/clock-time.mjs";

const name = "The Tech Upcoming";
const today = "2026-11-29";
const imaxUrl = "https://www.thetech.org/explore/imax-dome-theater/";
const ticket = "https://tickets.thetech.org/events/01a0f8a9-e4e2-59f2-90c5-8daebe40da6e";
const title = "Hunger Games: Sunrise on the Reaping";
const run = { title, link: ticket, date: "November 18, 2026 6:00PM - December 3, 2026 4:30PM" };
const memberParty = {
  title: "Mini Member Holiday Party", date: "December 6, 2026 10:00AM",
  link: "https://tickets.thetech.org/events/01a183c5-8cb3-f7bb-f423-48c4449a9667?tg=01a183c5-8cba-f7f0-cf6e-3b66897ee577",
};
const memberHour = {
  title: "Member-Only Hour", date: "December 6, 2026 10:00AM",
  link: TECH_INTERACTIVE_SCHEDULE_URL,
};
const publicEvent = {
  title: "Polar Play Days", date: "December 6, 2026 11:00AM",
  link: "https://tickets.thetech.org/events/f4a8a127-14ee-4150-ca58-24df1287e87c",
};
const sunday = {
  label: "Sunday, November 29", closed: false,
  films: [{ title, clock: "5:30 p.m. | 8:15 p.m.", links: [ticket] }],
};
const schedule = [
  { label: "Wednesday, November 25", closed: false, films: [{ title, clock: "4:30 p.m.", links: [ticket] }] },
  sunday,
  { label: "Monday, November 30", closed: true, films: [] },
  { label: "Tuesday, December 1", closed: true, films: [] },
];

async function scrape({
  cards = [run, memberParty, memberHour, publicEvent], films = [{ title, link: ticket }], days = schedule, refused = null,
  previous = null, date = today,
} = {}) {
  const requests = [];
  const pages = new Map([
    [TECH_INTERACTIVE_CALENDAR_URL, cards],
    [imaxUrl, films],
    [TECH_INTERACTIVE_SCHEDULE_URL, days],
  ]);
  let current;
  const page = {
    on() {},
    close: async () => {},
    goto: async (url) => {
      assert.ok(pages.has(url), url);
      requests.push(url);
      current = url;
      return { ok: () => url !== refused, status: () => url === refused ? 403 : 200, url: () => url };
    },
    url: () => current,
    waitForTimeout: async () => {},
    evaluate: async () => pages.get(current),
  };
  const result = await runScraper({ newPage: async () => page }, name, (p, coverage) =>
    scrapeTheTechUpcoming(p, { ...coverage, today: date, fetchBooking: () => assert.fail("IMAX must not request the ticket host") }));
  return {
    ...collectPlaywrightSourceResults({ tasks: [{ name }], results: [result], previous, today: date }),
    requests,
  };
}

test("the actual Nov 29 listing retains both historical IDs and distinct public slugs", async () => {
  const { events, sourceHealth: [health], requests } = await scrape();
  assert.deepEqual(requests, [TECH_INTERACTIVE_CALENDAR_URL, imaxUrl, TECH_INTERACTIVE_SCHEDULE_URL]);
  assert.equal(health.status, "error");
  assert.match(health.error, /incomplete date coverage/);
  assert.equal(health.liveCount, 3);
  assert.equal(events.filter(event => event.title === publicEvent.title).length, 1);
  assert.equal(events.some(event => event.title === memberParty.title || event.title === memberHour.title), false);
  const shows = fetchPlaywrightEvents({ events, today }).filter(event => event.title === title)
    .map(event => ({ ...event, time: normalizeClockTime(event.time) })).reverse();
  assert.deepEqual(deduplicateEventUrls(shows), shows);
  assert.deepEqual(deduplicateEventSlots(shows), shows);
  assert.deepEqual(deduplicateEventTitles(shows), shows);
  assert.equal(fuzzyDedupEvents(shows).kept.length, 2);
  assert.deepEqual([...buildEventSlugs(shows)].map(([slug, event]) => [slug, event.id, event.time]), [
    ["2026-11-29-hunger-games-sunrise-on-the-reaping", "ea42c37c66db", "5:30 PM"],
    ["2026-11-29-hunger-games-sunrise-on-the-reaping-2", "317f80ca6c39", "8:15 PM"],
  ]);
  for (const event of shows) {
    assert.equal(event.url, ticket);
    assert.equal(event.occurrenceEvidence.sourceUrl, TECH_INTERACTIVE_SCHEDULE_URL);
    assert.equal(event.occurrenceEvidence.date, event.date);
    assert.equal(event.occurrenceEvidence.time, event.time);
    assert.equal(showtimeEvidenceMatchesUrl(event), true);
    assert.equal(showtimeEvidenceMatchesUrl({ ...event, url: "https://example.org/events/other" }), false);
  }
});

test("a partial weekly schedule retains only verified prior screenings on dates it could not read", async () => {
  const first = await scrape();
  const [earlier, later] = first.events.filter(event => event.title === title);
  const next = normalizePlaywrightEvent({
    ...later, date: "2026-12-02", occurrenceEvidence: { ...later.occurrenceEvidence, date: "2026-12-02" },
  });
  const rangeGuess = normalizePlaywrightEvent({
    ...later, date: "2026-12-03",
    occurrenceEvidence: { ...later.occurrenceEvidence, date: "2026-12-03", sourceUrl: TECH_INTERACTIVE_CALENDAR_URL },
  });
  const previous = { _meta: { sourceHealth: first.sourceHealth }, events: [...first.events, next, rangeGuess] };
  const changedSunday = { ...sunday, films: [{ ...sunday.films[0], clock: "8:15 p.m." }] };
  const result = await scrape({ days: [changedSunday, ...schedule.slice(2)], previous });
  assert.deepEqual(result.events.filter(event => event.title === title).map(event => event.id), [later.id, next.id]);
  assert.ok(!result.events.some(event => event.id === earlier.id));
  assert.equal(result.sourceHealth[0].liveCount, 2);
  assert.equal(result.sourceHealth[0].retainedCount, 1);
  assert.equal(result.sourceHealth[0].count, 3);
});

test("date and ticket mismatches and refused requests never produce a substitute screening", async () => {
  const wrongDate = { ...sunday, label: "Saturday, November 29" };
  const wrongTicket = {
    ...sunday, films: [{ ...sunday.films[0], links: ["https://tickets.thetech.org/events/0123456789"] }],
  };
  for (const args of [
    { days: [wrongDate] },
    { days: [wrongTicket] },
    { days: [{ ...sunday, films: [{ ...sunday.films[0], clock: "5:30 to 8:15 p.m." }] }] },
    { refused: TECH_INTERACTIVE_SCHEDULE_URL },
    { refused: imaxUrl },
  ]) {
    const future = { ...run, date: "November 29, 2026 6:00PM - December 3, 2026 4:30PM" };
    const result = await scrape({ ...args, cards: [future, memberParty, publicEvent] });
    assert.deepEqual(result.events.map(event => event.title), [publicEvent.title]);
    assert.equal(result.sourceHealth[0].status, "error");
    if (args.refused) assert.match(result.sourceHealth[0].error, /HTTP 403/);
  }
});

test("a completely covered run is healthy and the schedule resolves the Pacific New Year boundary", async () => {
  const dates = { ...run, date: "December 31, 2026 8:00PM - January 1, 2027 8:00PM" };
  const days = [
    { label: "Thursday, December 31", closed: true, films: [] },
    { label: "Friday, January 1", closed: false, films: [{ title, clock: "8 p.m.", links: [ticket] }] },
  ];
  const result = await scrape({ cards: [dates], date: "2026-12-31", days });
  assert.equal(result.sourceHealth[0].status, "ok");
  assert.deepEqual(result.events.map(({ date, time }) => [date, time]), [["2027-01-01", "8:00PM"]]);
});
