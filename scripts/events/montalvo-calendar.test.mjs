import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { fetchPlaywrightEvents } from "../generate-events.mjs";
import { collectPlaywrightSourceResults, scrapeMontalvo } from "../playwright-scrapers.mjs";

const today = "2026-12-17";
const source = "Montalvo Arts Center";
const concert = {
  id: "f2209239b273", source, date: "2027-01-21", title: "Five for Fighting with String Quartet",
  url: "https://montalvoarts.org/experience/carriage-house-concerts/five-for-fighting/",
};
const banner = {
  id: "775228cf177e", source, date: concert.date, title: "We value your privacy", url: "https://montalvoarts.org/",
};

test("Montalvo's calendar reads individual cards without borrowing their dates for the page header", async () => {
  // The enclosing page also matches [class*='event']. A different heading
  // there must stay out even if the consent message changes.
  const card = row => ({
    querySelector(selector) {
      if (selector.includes("date")) return { textContent: "Thu\n2027/01/21", getAttribute: () => null };
      if (selector.includes("title") || selector.includes("h3")) return { textContent: row.title };
      if (selector.includes("a")) return { href: row.url };
    },
  });
  const document = {
    querySelectorAll(selector) {
      if (selector.startsWith("script")) return [];
      const cards = [card(concert), card({ ...concert, url: null })];
      return selector === ".main-block__event" ? cards : [card({ ...banner, title: "Cookie settings" }), ...cards];
    },
  };
  const events = await scrapeMontalvo({
    goto: async () => {}, waitForTimeout: async () => {},
    evaluate: read => runInNewContext(`(${read})()`, { document }),
  }, { today });
  assert.equal(events.length, 1);
  assert.equal(events[0].title, concert.title);
  assert.equal(events[0].date, concert.date);
  assert.equal(events[0].url, concert.url);
  assert.equal(events[0].category, "music");
});

test("the previous Montalvo snapshot cannot publish or carry forward the privacy heading", () => {
  const events = [banner, concert, { ...banner, id: "program", url: "https://montalvoarts.org/experience/program/" }];
  const previous = { events, _meta: { sourceHealth: [{ id: "montalvo-arts-center", sources: [source] }] } };
  const before = structuredClone(previous);
  assert.deepEqual(fetchPlaywrightEvents({ events, today }), before.events.slice(1));
  const retained = collectPlaywrightSourceResults({
    tasks: [{ name: source }], results: [{ events: [], error: "timeout" }], previous, today,
  });
  assert.deepEqual(retained.events, before.events.slice(1));
  assert.equal(retained.sourceHealth[0].retainedCount, 2);
  assert.equal(retained.sourceHealth[0].liveCount, 0);
  assert.deepEqual(previous, before);
});
