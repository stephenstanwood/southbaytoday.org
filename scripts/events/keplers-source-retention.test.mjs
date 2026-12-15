import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { eventSourceDefinitions } from "../generate-events.mjs";
import {
  buildSourceHealth, carryForwardTransientCriticalSources, eventsForSourceResult,
  retainFailedOptionalSources, sourceRegressionProblems,
} from "../lib/event-source-health.mjs";
import { retireSlugs } from "../../src/lib/south-bay/eventSlugLedger.mjs";

const adapter = eventSourceDefinitions().find(source => source.id === "fetchKeplersEvents");
const calendar = "https://www.keplers.org/upcoming-events-internal";
const today = "2026-12-15";
const published = [
  { id: "keplersbooks-cc55beb732a3df17", title: "Pico Iyer with Angie Coiro", date: "2027-01-27",
    time: "7:00 PM", url: calendar + "/pico-iyer-2027" },
  { id: "keplersbooks-15120c70dac3325a", title: "Janet Lansbury with Ruth Whippman", date: "2027-02-07",
    time: "4:00 PM", url: calendar + "/lansbury" },
].map(event => ({ ...event, source: "Kepler's Books", venue: "Kepler's Books", city: "palo-alto" }));
// The live count also included online book clubs that never reached the feed.
const dateCounts = { "2027-01-05": 1, "2027-01-27": 1, "2027-02-07": 1 };
const prior = {
  generatedAt: "2026-12-15T10:04:38.487Z",
  sourceHealth: [{ id: adapter.id, status: "ok", count: 3, dateCounts }],
  events: [...published, { source: "Kepler's Books", date: "2026-12-13" }, { source: "Other", date: today }],
};

async function refresh(fetchImpl, previous = prior, day = today) {
  const settled = await Promise.allSettled([adapter.fn({
    fetchImpl, now: new Date(day + "T12:00:00-08:00"), wait: async () => {},
  })]);
  const options = { today: day };
  const fallback = carryForwardTransientCriticalSources([adapter], settled, previous, options);
  const results = retainFailedOptionalSources([adapter], fallback, previous, options);
  return { events: eventsForSourceResult(results[0]), sourceHealth: buildSourceHealth([adapter], results) };
}

const unavailable = () => new Response(null, { status: 503 });

test("Kepler's 503 keeps published URLs and the original live baseline across refreshes", async () => {
  const first = await refresh(unavailable);
  assert.deepEqual(first.events, published);
  assert.deepEqual(first.sourceHealth, [{
    id: adapter.id, label: "Kepler's Books", critical: false, status: "fallback",
    count: 0, dateCounts: {}, error: "Squarespace HTTP 503", retainedCount: 2,
    retainedFrom: prior.generatedAt, retainedDateCounts: { "2027-01-27": 1, "2027-02-07": 1 },
    lastLiveDateCounts: dateCounts,
  }]);
  assert.equal(retireSlugs(null, published, first.events, today).count, 0);
  const repeat = await refresh(unavailable, { ...first, generatedAt: "2026-12-15T14:10:50.504Z" }, "2027-02-07");
  assert.deepEqual(repeat.events, [published[1]]);
  assert.equal(repeat.sourceHealth[0].retainedFrom, prior.generatedAt);
  assert.deepEqual(repeat.sourceHealth[0].lastLiveDateCounts, dateCounts);
  const expired = await refresh(unavailable, repeat, "2027-02-08");
  assert.deepEqual(expired.events, []);
  assert.equal(expired.sourceHealth[0].status, "error");
});

test("a failed Kepler's detail preserves the calendar until a live response removes a listing", async () => {
  const fixture = JSON.parse(readFileSync(new URL("../lib/fixtures/fact-check-2026-11-06-evening.json", import.meta.url)));
  const detail = fixture.details.find(item => item.url === published[1].url);
  const { html } = fixture.calendars.find(item => item.url === calendar);
  const card = html.match(/<article\b[\s\S]*?<\/article>/g).find(item => item.includes("/lansbury"));
  const requests = [];
  const serve = response => async url => {
    requests.push(url);
    return url === calendar ? new Response('<div class="eventlist--upcoming">' + card + '</div>') : response;
  };
  const failed = await refresh(serve(unavailable()));
  assert.deepEqual(requests, [calendar, detail.url]);
  assert.deepEqual(failed.events, published);
  const recovered = await refresh(serve(new Response(detail.html)), failed);
  assert.equal(recovered.sourceHealth[0].status, "ok");
  assert.deepEqual(recovered.events.map(event => event.id), [published[1].id]);
  assert.deepEqual(retireSlugs(null, failed.events, recovered.events, today).entries.map(entry => entry.slug),
    ["2027-01-27-pico-iyer-with-angie-coiro"]);
});

test("permanent errors and successful empty calendars never trigger Kepler's fallback", async () => {
  const denied = await refresh(async () => new Response(null, { status: 403 }));
  assert.deepEqual(denied.events, []);
  assert.equal(denied.sourceHealth[0].status, "error");
  const empty = await refresh(async () => new Response('<div class="eventlist--upcoming"></div>'));
  assert.deepEqual(empty.events, []);
  assert.equal(empty.sourceHealth[0].status, "empty");
  assert.deepEqual(sourceRegressionProblems({
    previousSourceHealth: (await refresh(unavailable)).sourceHealth, nextSourceHealth: empty.sourceHealth, today,
  }), ["Kepler's Books lost 3 still-upcoming source records"]);
});
