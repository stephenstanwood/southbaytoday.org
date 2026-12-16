import assert from "node:assert/strict";
import test from "node:test";

import { deduplicateEventSlots, deduplicateEventTitles } from "../lib/event-url-dedup.mjs";
import { parseSantanaRowOccurrences } from "../lib/official-event-sources.mjs";
import { normalizePlaywrightEvent, scrapeSantanaRow } from "../playwright-scrapers.mjs";

const calendar = "https://www.santanarow.com/events/";
const title = "Spirit of The Row";
const link = "https://santanarow.com/event/spirit-of-the-row/";
const sharedHours = "The first 3 Tuesdays in December from 6pm-8pm.";
const lineup = "Line-Up:Tuesday, December 1• Local dancersTuesday, December 8• Local choirTuesday, December 15• Local band";

function calendarPage(cards) {
  return {
    goto: async (url) => assert.equal(url, calendar),
    waitForTimeout: async () => {},
    evaluate: async () => cards.map(({ date, title, link, excerpt }) => ({
      date, title, link, excerpt, text: `${date} ${title} ${excerpt} Learn More`,
    })),
  };
}

function pageFor(excerpt, date = "December 1, 2026") {
  return calendarPage([{ date, title, link, excerpt }]);
}

test("Santana Row limits named weekdays to the inclusive calendar range", () => {
  const hours = { time: "6:00 PM", endTime: "8:00 PM" };
  assert.deepEqual(parseSantanaRowOccurrences(
    "December 1 - December 29, 2026", "Every Tuesday &amp; Saturday from 6PM-8PM in December!",
  ), [1, 5, 8, 12, 15, 19, 22, 26, 29].map((day) => ({
    date: `2026-12-${String(day).padStart(2, "0")}`, ...hours,
  })));
  assert.deepEqual(parseSantanaRowOccurrences(
    "March 6–16, 2026", "Every Sunday from 6 to 8 pm.",
  ), [{ date: "2026-03-08", ...hours }, { date: "2026-03-15", ...hours }]);
  assert.deepEqual(parseSantanaRowOccurrences(
    "November 30 - December 6, 2026", "Every Tuesday and Saturday from 6PM-8PM.",
  ), [{ date: "2026-12-01", ...hours }, { date: "2026-12-05", ...hours }]);
  assert.deepEqual(parseSantanaRowOccurrences(
    "December 1 - December 29, 2026",
    "Every Tuesday and Saturday from 6PM-8PM. Saturday, December 19 from 5 PM to 7 PM.",
  ), [{ date: "2026-12-19", time: "5:00 PM", endTime: "7:00 PM" }]);
});

test("Santana Row skips incomplete, conflicting and unsupported weekly schedules", () => {
  const header = "December 1 - December 29, 2026";
  const rule = "Every Tuesday from 6PM-8PM";
  for (const body of [
    "Every Tuesday", "Every Tuesday from 6 PM", "Every Tuesday from 11–1 pm",
    "Every Tuesday from 6 PM to 25 PM", "Every Tuesday from 8 PM to 6 PM",
    "Every Tuesday from 6 PM to 6 PM", "Every Tuesday through Saturday from 5–9 pm",
    "Every other Tuesday from 6PM-8PM", "Every 30 minutes from 6PM-8PM",
    `${rule} and 9PM-10PM.`, `${rule} starting December 15.`, `${rule}. No shows December 22.`,
    `${rule} except December 22.`, `${rule} in November.`, `${rule}. Every Saturday from 3PM-5PM.`,
  ]) assert.deepEqual(parseSantanaRowOccurrences(header, body), [], body);
  for (const range of [
    "December 22 - December 1, 2026", "December 1 - December 32, 2026",
    "February 29 - March 5, 2026", "December 1 - December 29",
    "December 1 through December 29, 2026", "December 1, 2026 - ongoing",
  ]) {
    assert.deepEqual(parseSantanaRowOccurrences(range, rule), [], range);
  }
  assert.deepEqual(parseSantanaRowOccurrences(
    "November 27 - January 17, 2027",
    "Beginning November 27, join us Tuesday through Saturday from 5:00–9:00 pm at Cielo Rooftop.",
  ), []);
});

test("Santana Row publishes one Snow Showers event per remaining evening", async () => {
  const snow = {
    date: "December 1 - December 29, 2026",
    title: "Snow Showers",
    link: "https://santanarow.com/event/snow-showers/",
    excerpt: "It’s snowing on The Row every Tuesday & Saturday from 6PM-8PM in December!" +
      "Snow showers every 30 minutes from 6PM-8PM in Park Valencia.",
  };
  const page = calendarPage([
    snow,
    { ...snow, title: "Work On The Row" },
    {
      title: "New Year's Eve on The Row", date: "December 31, 2026",
      link: "https://santanarow.com/event/new-years-eve-on-the-row/",
      excerpt: "Restaurant parties until midnight.",
    },
  ]);
  const scrape = async (today) => (await scrapeSantanaRow(page, { today })).map(normalizePlaywrightEvent);
  const events = await scrape("2026-12-16");
  assert.deepEqual(events.map(({ date }) => date), ["2026-12-19", "2026-12-22", "2026-12-26", "2026-12-29"]);
  assert.deepEqual(deduplicateEventTitles(deduplicateEventSlots(events)), events);
  assert.equal(new Set(events.map(({ id }) => id)).size, 4);
  for (const event of events) {
    assert.equal(event.title, snow.title);
    assert.equal(event.url, snow.link);
    assert.equal(event.time, "6:00 PM");
    assert.equal(event.endTime, "8:00 PM");
    assert.equal(event.occurrenceEvidence.date, event.date);
    assert.equal(event.occurrenceEvidence.sourceUrl, calendar);
  }
  assert.deepEqual((await scrape("2026-12-29")).map(({ id }) => id), [events.at(-1).id]);
  assert.deepEqual(await scrape("2026-12-30"), []);
});

test("Santana Row keeps the verified series dates after the opening night", async () => {
  const excerpt = sharedHours + lineup;
  const page = pageFor(excerpt);
  const events = (await scrapeSantanaRow(page, { today: "2026-11-28" })).map(normalizePlaywrightEvent);
  assert.deepEqual(events.map(({ date }) => date), ["2026-12-01", "2026-12-08", "2026-12-15"]);
  assert.deepEqual(deduplicateEventTitles(deduplicateEventSlots(events)), events);
  assert.equal(new Set(events.map(({ id }) => id)).size, 3);
  for (const event of events) {
    assert.equal(event.time, "6:00 PM");
    assert.equal(event.endTime, "8:00 PM");
    assert.equal(event.description, excerpt);
    assert.equal(event.occurrenceEvidence.sourceUrl, calendar);
    assert.equal(event.occurrenceEvidence.date, event.date);
  }

  const afterOpening = (await scrapeSantanaRow(page, { today: "2026-12-02" })).map(normalizePlaywrightEvent);
  assert.deepEqual(afterOpening.map(({ id }) => id), events.slice(1).map(({ id }) => id));

  const rolledCard = pageFor(excerpt, "December 8, 2026");
  const rolled = (await scrapeSantanaRow(rolledCard, { today: "2026-12-02" })).map(normalizePlaywrightEvent);
  assert.deepEqual(rolled.map(({ id }) => id), afterOpening.map(({ id }) => id));
  assert.ok(rolled.every(({ time, endTime }) => time === "6:00 PM" && endTime === "8:00 PM"));
});

test("Santana Row uses the card date when the lineup does not confirm the shared schedule", async () => {
  const unconfirmed = pageFor(sharedHours + lineup.replace("December 15", "December 16"));
  const events = await scrapeSantanaRow(unconfirmed, { today: "2026-11-28" });
  assert.deepEqual(events.map(({ date, time, endTime }) => ({ date, time, endTime })), [
    { date: "2026-12-01", time: "6:00 PM", endTime: "8:00 PM" },
  ]);
  const unrelatedDate = await scrapeSantanaRow(pageFor(sharedHours + lineup, "December 22, 2026"), { today: "2026-12-02" });
  assert.deepEqual(unrelatedDate.map(({ date }) => date), ["2026-12-22"]);
});
