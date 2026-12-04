import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_EVENT_FILTERS, readEventFilters, writeEventFilters, type EventFilters } from "./eventSearchParams";

test("Events filters round-trip including multiple cities and an explicit kids preference", () => {
  const filters: EventFilters = {
    ...DEFAULT_EVENT_FILTERS,
    query: "arts & crafts",
    category: "arts",
    date: "2026-12-18",
    cities: ["campbell", "san-jose"],
    kids: false,
    free: true,
    recent: true,
    mode: "weekend",
  };
  const params = new URLSearchParams("utm_source=city&live=1");
  writeEventFilters(params, filters);
  assert.deepEqual(readEventFilters(params), filters);
  assert.equal(params.get("utm_source"), "city");
  assert.equal(params.get("kids"), "0");
  assert.equal(params.get("live"), null);
});

test("city and weekend links from other pages open the expected calendar", () => {
  const query = readEventFilters(new URLSearchParams("city=cupertino&weekend=1&kids=1&free=1"));
  assert.deepEqual(query.cities, ["cupertino"]);
  assert.equal(query.mode, "weekend");
  assert.equal(query.kids, true);
  assert.equal(query.free, true);
  assert.deepEqual(readEventFilters(new URLSearchParams("city=none")).cities, []);
});

test("invalid or omitted URL filters use the default calendar", () => {
  const query = readEventFilters(new URLSearchParams("city=unknown&date=2026-11-31&category=unknown&live=0"));
  assert.deepEqual(query, DEFAULT_EVENT_FILTERS);
});
