import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { chromium } from "playwright";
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
const polarRange = { ...publicEvent, date: "December 2, 2026 10:00AM - January 3, 2027 5:00PM" };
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
  fetchBooking = () => assert.fail("IMAX must not request the ticket host"),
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
    evaluate: async fn => {
      const value = pages.get(current);
      return typeof value === "function" ? value(fn) : value;
    },
  };
  const result = await runScraper({ newPage: async () => page }, name, (p, coverage) =>
    scrapeTheTechUpcoming(p, { ...coverage, today: date, fetchBooking }));
  return {
    ...collectPlaywrightSourceResults({ tasks: [{ name }], results: [result], previous, today: date }),
    requests,
  };
}

test("the Daily Schedule reads each film's own ticket across paragraphs", async t => {
  // Actions runners have Chrome installed. The Mini uses Playwright's Chromium.
  const browser = await chromium.launch(process.env.GITHUB_ACTIONS ? { channel: "chrome" } : {});
  t.after(() => browser.close());
  const page = await browser.newPage();
  const dune = {
    title: "Dune: Part Three", link: "https://tickets.thetech.org/events/3a7103f8-b895-1016-ff22-236b306b04af",
    date: "December 17, 2026 4:30PM - December 31, 2026 2:30PM",
  };
  const panel = (label, body) => `<div class="accordion-split">
    <div class="accordion-description"><h2>${label}</h2></div>
    <div class="accordion-item"><h3>IMAX</h3><div class="accordion-panel-content">${body}</div></div>
  </div>`;
  const link = url => `<a href="${url}">here</a>`;
  const tickets = `<p><em>Tickets can be purchased ${link(dune.link)}.</em></p>`;
  const film = clock => `<h4>${dune.title}</h4><p><strong>${clock}</strong><br>Synopsis</p>`;
  async function read(html, previous) {
    await page.setContent(`<main>${html}</main>`);
    return scrape({
      date: "2026-12-17", cards: [dune], films: [dune], days: fn => page.evaluate(fn), previous,
    });
  }

  const labels = ["Thursday, December 17", "Friday, December 18", "Saturday, December 19", "Sunday, December 20"];
  const result = await read(labels.map((label, i) => panel(label, `
    <p>Admission ${link(ticket)}</p>
    ${film(i < 2 ? "3:30 p.m. | 6:30 p.m." : "5 p.m. | 8 p.m.")}${tickets}
    <h4>Penguins</h4><p><strong>12:30 p.m.</strong> ${link(ticket)}</p>
  `)).join(""));
  assert.deepEqual(result.requests, [TECH_INTERACTIVE_CALENDAR_URL, imaxUrl, TECH_INTERACTIVE_SCHEDULE_URL]);
  assert.match(result.sourceHealth[0].error, /incomplete date coverage/);
  assert.equal(result.sourceHealth[0].liveCount, 8);
  assert.deepEqual(result.events.map(e => [e.date, e.time]), [
    ["2026-12-17", "3:30PM"], ["2026-12-17", "6:30PM"],
    ["2026-12-18", "3:30PM"], ["2026-12-18", "6:30PM"],
    ["2026-12-19", "5:00PM"], ["2026-12-19", "8:00PM"],
    ["2026-12-20", "5:00PM"], ["2026-12-20", "8:00PM"],
  ]);
  assert.ok(result.events.every(e => e.url === dune.link && e.occurrenceEvidence.sourceUrl === TECH_INTERACTIVE_SCHEDULE_URL));

  const inline = await read(panel(labels[0], `
    <h4>${dune.title}</h4><p><strong>3:30 p.m.</strong> ${link(dune.link)}</p>
    <h4>Different film</h4><p><strong>8 p.m.</strong></p>${tickets}`));
  assert.deepEqual(inline.events.map(e => e.id), [result.events[0].id]);

  const showing = film("3:30 p.m.");
  const changed = await read([
    panel(labels[0], `<p>${link(dune.link)}</p>${showing}<h4>Penguins</h4>${tickets}`),
    panel(labels[1], `${showing}${tickets}${link(ticket)}`),
    panel(labels[2], `${showing}<p>${link(ticket)}</p>`),
    panel(labels[3], `${film("Cancelled")}${tickets}`),
  ].join(""), { events: result.events, _meta: { sourceHealth: result.sourceHealth } });
  assert.equal(changed.sourceHealth[0].liveCount, 0);
  assert.equal(changed.sourceHealth[0].retainedCount, 6);
  assert.deepEqual(changed.events.map(e => e.id), result.events.slice(0, 6).map(e => e.id));
});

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

test("an IMAX source failure preserves source-verified Girl Scout sessions", async () => {
  const badge = {
    title: "Girl Scout Program: Roller Coaster Design Challenge (Daisies)",
    date: "January 16, 2027 10:30AM - April 18, 2027 10:30AM",
    link: "https://tickets.thetech.org/events/019b8b06-fc50-53d6-b671-2a493024a4d0",
  };
  const film = { ...run, date: "January 2, 2027 5:00PM - January 10, 2027 8:00PM" };
  const { events, sourceHealth: [health] } = await scrape({
    date: "2027-01-02", cards: [film, badge], refused: imaxUrl,
    fetchBooking: async (url) => {
      assert.equal(url.href, "https://tickets.thetech.org/api/events/019b8b06-fc50-53d6-b671-2a493024a4d0/sessions?_sort=start_datetime");
      return { event_session: { _total: 2, _data: [
        { start_datetime: "2027-01-16T18:30:00Z", end_datetime: "2027-01-17T06:45:00Z", sold_out: false },
        { start_datetime: "2027-04-18T17:30:00Z", end_datetime: "2027-04-18T19:30:00Z", sold_out: true },
      ] } };
    },
  });
  assert.match(health.error, /IMAX film index.*HTTP 403/);
  assert.deepEqual(events.map(({ date, time, endTime, registration, category }) =>
    [date, time, endTime, registration, category]), [
    ["2027-01-16", "10:30AM", null, "required", "education"],
    ["2027-04-18", "10:30AM", null, "full", "education"],
  ]);
  assert.ok(events.every(({ occurrenceEvidence }) => occurrenceEvidence.sourceUrl === badge.link));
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

test("Polar Play Days uses dated public entry hours and preserves the existing weekend listings", async t => {
  const browser = await chromium.launch(process.env.GITHUB_ACTIONS ? { channel: "chrome" } : {});
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(readFileSync(new URL("../lib/fixtures/tech-polar-holiday-schedule.html", import.meta.url), "utf8"));
  const saturday = { ...publicEvent, date: "December 26, 2026 10:00AM" };
  const sunday = { ...publicEvent, date: "December 27, 2026 11:00AM" };
  const { events, sourceHealth: [health], requests } = await scrape({
    cards: [
      polarRange, saturday, sunday, saturday,
      { ...publicEvent, date: "December 25, 2026 10:00AM" },
      { ...publicEvent, date: "January 3, 2027 10:00AM" },
      { ...publicEvent, date: "January 4, 2027 10:00AM" },
    ],
    days: fn => page.evaluate(fn), date: "2026-12-22",
  });
  assert.deepEqual(requests, [TECH_INTERACTIVE_CALENDAR_URL, TECH_INTERACTIVE_SCHEDULE_URL]);
  assert.equal(health.status, "ok");
  assert.deepEqual(events.map(({ date, time, endTime }) => [date, time, endTime]), [
    ["2026-12-22", "10:00AM", "5:00 PM"],
    ["2026-12-23", "10:00AM", "5:00 PM"],
    ["2026-12-24", "10:00AM", "3:00 PM"],
    ["2026-12-26", "10:00AM", "5:00 PM"],
    ["2026-12-27", "11:00AM", "5:00 PM"],
    ["2026-12-28", "11:00AM", "5:00 PM"],
    ["2026-12-29", "10:00AM", "5:00 PM"],
    ["2026-12-30", "10:00AM", "5:00 PM"],
    ["2026-12-31", "10:00AM", "3:00 PM"],
    ["2027-01-01", "11:00AM", "5:00 PM"],
    ["2027-01-02", "10:00AM", "5:00 PM"],
    ["2027-01-03", "11:00AM", "5:00 PM"],
  ]);
  const previous = await scrape({ cards: [saturday, sunday], date: "2026-12-22" });
  assert.deepEqual(events.slice(3, 5).map(event => event.id), previous.events.map(event => event.id));
  assert.ok(events.every(event => event.category === "family" && event.kidFriendly && event.cost === "paid"
    && event.url === publicEvent.link && event.occurrenceEvidence.sourceUrl === TECH_INTERACTIVE_SCHEDULE_URL
    && event.occurrenceEvidence.date === event.date && showtimeEvidenceMatchesUrl(event)));
  assert.equal(buildEventSlugs(deduplicateEventSlots(events)).size, 12);
});

test("Polar Play Days refuses stale seasons and unconfirmed hours without inventing an opening", async () => {
  const validDay = { label: "Wednesday, December 23", hours: "10 a.m. - 5 p.m.", films: [] };
  const stale = await scrape({ cards: [polarRange], days: [validDay], date: "2027-12-23" });
  assert.deepEqual(stale.events, []);
  assert.deepEqual(stale.requests, [TECH_INTERACTIVE_CALENDAR_URL]);

  for (const days of [
    [{ ...validDay, label: "Tuesday, December 23" }],
    [{ ...validDay, label: "Wednesday, December 23, 2020" }],
    [{ ...validDay, hours: "10 a.m. - 1 a.m." }],
    [validDay, { ...validDay, hours: "11 a.m. - 5 p.m." }],
  ]) {
    const result = await scrape({ cards: [polarRange], days, date: "2026-12-23" });
    assert.deepEqual(result.events, []);
    assert.match(result.sourceHealth[0].error, /Polar Play Days Daily Schedule/);
  }
  const unreadable = await scrape({
    cards: [{ ...polarRange, date: "December 23, 2026 10:00AM - January 3 5:00PM" }],
    date: "2026-12-23",
  });
  assert.deepEqual(unreadable.events, []);
  assert.match(unreadable.sourceHealth[0].error, /unreadable season range/);
});

test("Polar Play Days and IMAX share one request for the Daily Schedule", async () => {
  const { events, requests } = await scrape({
    cards: [polarRange, { ...run, date: "December 23, 2026 4:30PM - December 25, 2026 4:30PM" }],
    date: "2026-12-23",
    days: [
      { label: "Wednesday, December 23", hours: "10 a.m. - 5 p.m.", films: [{ title, clock: "4:30 p.m.", links: [ticket] }] },
      { label: "Thursday, December 24", hours: "10 a.m. - 3 p.m.", films: [{ title, clock: "1:30 p.m.", links: [ticket] }] },
      { label: "Friday, December 25", hours: "Closed", closed: true, films: [] },
    ],
  });
  assert.deepEqual(requests, [TECH_INTERACTIVE_CALENDAR_URL, imaxUrl, TECH_INTERACTIVE_SCHEDULE_URL]);
  assert.deepEqual(events.filter(event => event.title === title).map(event => event.time), ["4:30PM", "1:30PM"]);
  assert.deepEqual(events.filter(event => event.title === publicEvent.title).map(event => event.time), ["10:00AM", "10:00AM"]);
});

test("a refused Daily Schedule keeps verified prior program hours while a fresh closure supersedes them", async () => {
  const days = [
    { label: "Wednesday, December 23", hours: "10 a.m. - 5 p.m.", films: [] },
    { label: "Thursday, December 24", hours: "10 a.m. - 3 p.m.", films: [] },
    { label: "Saturday, December 26", hours: "10 a.m. - 5 p.m.", films: [] },
  ];
  const args = { cards: [polarRange], date: "2026-12-23" };
  const first = await scrape({ ...args, days });
  const historical = first.events.map(row => row.date === "2026-12-26"
    ? { ...row, occurrenceEvidence: { ...row.occurrenceEvidence, sourceUrl: TECH_INTERACTIVE_CALENDAR_URL } }
    : row);
  const previous = { _meta: { sourceHealth: first.sourceHealth }, events: historical };
  const refused = await scrape({ ...args, previous, refused: TECH_INTERACTIVE_SCHEDULE_URL });
  assert.equal(refused.sourceHealth[0].retainedCount, 2);
  assert.match(refused.sourceHealth[0].error, /HTTP 403/);
  assert.deepEqual(refused.events.map(event => event.date), ["2026-12-23", "2026-12-24"]);

  const changed = await scrape({ ...args, previous, days: [
    { ...days[0], hours: "Closed", closed: true },
    { ...days[2], hours: "Hours to be confirmed" },
  ] });
  assert.equal(changed.sourceHealth[0].retainedCount, 1);
  assert.deepEqual(changed.events.map(event => event.date), ["2026-12-24"]);
});
