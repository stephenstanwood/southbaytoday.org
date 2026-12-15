import assert from "node:assert/strict";
import test from "node:test";
import {
  collectPlaywrightSourceResults, runScraper, scrapeLevisStadium, yearAwareDate,
} from "../playwright-scrapers.mjs";
import { cleanTitle } from "../generate-events.mjs";
import { polishReviewedEventCopy } from "../../src/lib/south-bay/eventCopyEdits.mjs";
import { eventSlugBase } from "../../src/lib/south-bay/eventSlug.ts";
import { deduplicateEventSlots } from "../lib/event-url-dedup.mjs";

const today = "2026-12-15";
const stadium = "Levi's Stadium";
const calendar = "https://levisstadium.com/events/";

// Archive cards and their respective .date .text labels captured December 15.
// The Eagles URL identifies the season. Only the event page gives the year.
const listings = [
  ["Jan", "03", "PHILADELPHIA EAGLES VS. SAN FRANCISCO 49ERS", "eagles-vs-49ers-week-17-2026", "January 3, 2027 - 5:20 pm (PT)"],
  ["May", "19", "Noah Kahan | The Last of the Bugs", "noah-kahan-the-last-of-the-bugs", "May 19, 2027"],
  ["May", "22", "Stray Kids World Tour", "stray-kids-world-tour", "May 22, 2027"],
  ["Aug", "08", "SAN JOSE EARTHQUAKES vs. CLUB AMÉRICA", "san-jose-earthquakes-vs-club-america", "August 8, 2027"],
  ["Oct", "15", "U2 – The Greatest Show On Earth World Tour 2027", "u2-the-greatest-show-on-earth-world-tour-2027", "October 15, 2027"],
].map(([month, day, title, slug, label]) => ({
  month, day, title, url: `https://levisstadium.com/event/${slug}/`, label,
}));

function fixture(rows) {
  let current;
  return {
    on() {}, close() {}, waitForTimeout() {},
    goto(url) {
      current = url;
      return { status: () => 200 };
    },
    evaluate() {
      if (current === calendar) return rows.map(({ label, ...card }) => card);
      return rows.find(row => row.url === current)?.label;
    },
  };
}

test("all five yearless stadium cards resolve to their dated 2027 occurrences", async () => {
  const rows = await scrapeLevisStadium(fixture([...listings, listings[0]]), { today });
  assert.deepEqual(rows.map(row => row.date), [
    "2027-01-03", "2027-05-19", "2027-05-22", "2027-08-08", "2027-10-15",
  ]);
  assert.deepEqual(rows.map(row => row.url), listings.map(row => row.url));
  assert.deepEqual(rows.map(row => row.time), ["5:20 PM", null, null, null, null]);
  assert.equal(rows[1].title, "Noah Kahan: The Last of the Bugs");

  const game = rows[0];
  assert.deepEqual(rows.map(row => row.category), ["sports", "music", "music", "sports", "music"]);
  assert.equal(rows[2].kidFriendly, false);
  const ticket = {
    source: "Ticketmaster", title: "San Francisco 49ers vs. Philadelphia Eagles - Kyle Juszczyk Bobblehead",
    date: "2027-01-03", venue: stadium, time: "5:20 PM", category: "sports",
    url: "https://www.ticketmaster.com/event/1C006463D0B74533",
  };
  assert.deepEqual(deduplicateEventSlots([ticket, game]), [game]);
});

test("the stadium keeps today but never rolls an expired game into another season", async () => {
  const [game] = listings;
  const past = { ...game, label: "January 3, 2026 - 5:20 pm (PT)" };
  assert.deepEqual(await scrapeLevisStadium(fixture([past]), { today }), []);
  assert.equal((await scrapeLevisStadium(fixture([game]), { today: "2027-01-03" })).length, 1);
  assert.deepEqual(await scrapeLevisStadium(fixture([game]), { today: "2027-01-04" }), []);
});

test("missing, invalid or conflicting detail dates cannot silently replace future coverage", async () => {
  const [game, show] = listings;
  for (const label of [null, "May 19", "May 32, 2027", "May 20, 2027"]) {
    const browser = { newPage: () => fixture([game, { ...show, label }]) };
    const result = await runScraper(browser, stadium, page => scrapeLevisStadium(page, { today }));
    assert.match(result.error, /event date/);
    const retained = { id: "prior", date: "2027-05-19", source: stadium };
    const previous = {
      _meta: { sourceHealth: [{ id: "levi-s-stadium", sources: [stadium] }] },
      events: [retained, { id: "expired", date: "2026-12-13", source: stadium }],
    };
    const { events, sourceHealth: [health] } = collectPlaywrightSourceResults({
      tasks: [{ name: stadium }], results: [result], previous, today,
    });
    assert.equal(health.status, "error");
    assert.equal(health.liveCount, 0);
    assert.deepEqual(events, [retained]);
  }
});

test("mixed calendars parse yearless dates in Pacific calendar years and honor explicit years", () => {
  for (const [label, expected] of [
    ["JAN 03", "2027-01-03"], ["Wednesday, May 19", "2027-05-19"], ["AUG 08", "2027-08-08"],
    ["DEC 13", "2026-12-13"], ["Dec 31st", "2026-12-31"], ["February 30", null],
    ["January 3, 2026 | 5:20 PM", "2026-01-03"], ["2025-01-03", "2025-01-03"],
    ["2027-01-04T01:20:00Z", "2027-01-03"],
  ]) assert.equal(yearAwareDate(label, { today }), expected, label);
});

test("reviewed stadium matchup names survive title cleanup without changing the public URL", () => {
  for (const [index, expected] of [
    [0, "Philadelphia Eagles vs. San Francisco 49ers"],
    [3, "San Jose Earthquakes vs. Club América"],
  ]) {
    const raw = listings[index];
    const event = { source: stadium, title: cleanTitle(cleanTitle(raw.title)), date: yearAwareDate(raw.label), url: raw.url };
    const reviewed = polishReviewedEventCopy(event);
    assert.deepEqual(reviewed, { ...event, title: expected });
    assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
    assert.equal(eventSlugBase(reviewed), eventSlugBase(event));
  }
});
