import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  collectPlaywrightSourceResults,
  holdSJJazzCalendar,
  runScraper,
  scrapeSJJazz,
} from "../playwright-scrapers.mjs";
import { findUnexpectedEmptyRetries, inspectPlaywrightCoverage } from "../lib/playwright-source-resilience.mjs";
import { isEventPublishable } from "../../src/lib/south-bay/eventOccurrence.mjs";

const name = "San Jose Jazz";
const tasks = [{ name }];
const today = "2026-12-23";
const url = "https://sanjosejazz.org/events/";
const previous = {
  _meta: {
    generatedAt: "2026-12-22T17:57:17.123Z",
    sourceHealth: [{ id: "san-jose-jazz", status: "ok", sources: [name] }],
  },
  events: [
    { id: "a12c4ad7afb2", source: name, date: "2027-01-15", time: "5:20pm", title: "SJZ Break Room Jazz Jam" },
    { id: "3c7abf7bc431", source: name, date: "2027-04-29", time: "6pm", title: "Boss Guitars feat. Vernon 'Ice' Black" },
  ],
};

test("the captured SiteGround response stops extraction even though HTTP 202 is OK", async () => {
  const requests = [];
  let evaluations = 0;
  const page = {
    async goto(target) {
      requests.push(target);
      return {
        ok: () => true,
        status: () => 202,
        headers: () => ({ server: "nginx", "sg-captcha": "challenge" }),
      };
    },
    async evaluate() {
      evaluations++;
      return { rows: [], hasNextPage: false };
    },
  };

  await assert.rejects(scrapeSJJazz(page), /HTTP 202 with sg-captcha=challenge/);
  assert.deepEqual(requests, [url]);
  assert.equal(evaluations, 0);
});

test("the scheduled hold makes no requests and keeps the original refusal visible", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    assert.fail("the held calendar cannot make HTTP requests");
  });
  let closed = false;
  const page = new Proxy({ on() {}, close: async () => { closed = true; } }, {
    get(target, key) {
      if (key === "then") return undefined;
      assert.ok(key in target, `the held calendar cannot use page.${String(key)}`);
      return target[key];
    },
  });
  const result = await runScraper({ newPage: async () => page }, name, holdSJJazzCalendar);
  const source = readFileSync(new URL("../playwright-scrapers.mjs", import.meta.url), "utf8");

  assert.match(source, /tasks\.push\(\{ name: "San Jose Jazz", fn: \(b\) => runScraper\(b, "San Jose Jazz", holdSJJazzCalendar\)/);
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(closed, true);
  assert.deepEqual(result.events, []);
  assert.ok(result.error.includes(`HTTP 202 with sg-captcha=challenge at ${url}`));
  assert.match(result.error, /reported 2026-12-23T16:04:57\.685Z/);
  assert.match(result.error, /Collection not attempted/);

  const results = [result];
  const before = structuredClone(previous);
  assert.deepEqual(findUnexpectedEmptyRetries({ tasks, results, previous, today }), []);
  const collected = collectPlaywrightSourceResults({ tasks, results, previous, today });
  assert.deepEqual(collected.events, previous.events);
  assert.deepEqual(previous, before);
  assert.equal(inspectPlaywrightCoverage({ previous, events: collected.events, tasks }).excludedRows, 0);
  const [health] = collected.sourceHealth;
  assert.equal(health.status, "error");
  assert.equal(health.error, result.error);
  assert.equal(health.liveCount, 0);
  assert.equal(health.count, 2);
  assert.equal(health.retainedCount, 2);
  assert.equal(health.carriedForward, true);

  const repeated = { _meta: { sourceHealth: collected.sourceHealth }, events: collected.events };
  const earlierExpired = collectPlaywrightSourceResults({ tasks, results, previous: repeated, today: "2027-01-16" });
  assert.deepEqual(earlierExpired.events, [previous.events[1]]);
  const allExpired = collectPlaywrightSourceResults({ tasks, results, previous: repeated, today: "2027-04-30" });
  assert.deepEqual(allExpired.events, []);
  assert.equal(allExpired.sourceHealth[0].status, "error");
  assert.equal(allExpired.sourceHealth[0].liveCount, 0);
  assert.equal(isEventPublishable({ ...collected.events[0], eventStatus: "https://schema.org/EventCancelled" }), false);
});
