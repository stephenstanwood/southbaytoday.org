import assert from "node:assert/strict";
import test from "node:test";
import { updateFirstSeenCache } from "../../src/lib/south-bay/eventFreshness.mjs";

const now = new Date("2026-12-16T09:30:42.331Z");
const original = {
  id: "64b95cd99ac5", title: "Greg Ito: To Give and Take", source: "ICA San José",
  url: "https://www.icasanjose.org/current-exhibitions/gregito-togiveandtake/",
  city: "san-jose", venue: "ICA San José", ongoing: true,
  startDate: "2026-09-18", endDate: "2027-02-21", date: "2026-10-14",
  firstSeenAt: "2026-10-15T03:49:31.059Z",
};
const yesterday = { ...original, id: "df27f1729db6", date: "2026-12-17", firstSeenAt: "2026-12-15T10:04:38.459Z" };
const current = { ...yesterday, id: "3d6bd9408902", firstSeenAt: undefined };

test("a rotating exhibit ID keeps its first publication across daily refreshes and gaps", () => {
  for (const cached of [{}, { [current.id]: now.toISOString() }]) {
    const cache = { byId: { [yesterday.id]: yesterday.firstSeenAt, ...cached } };
    const listing = { ...current };
    const stats = updateFirstSeenCache([listing], cache, [yesterday, original], now);
    assert.equal(stats.fresh, 0);
    assert.equal(listing.firstSeenAt, original.firstSeenAt);
    assert.equal(cache.byId[listing.id], original.firstSeenAt);
    const next = { ...current, id: "next", date: "2026-12-18" };
    updateFirstSeenCache([next], cache, [listing], now);
    assert.equal(next.firstSeenAt, original.firstSeenAt);
    updateFirstSeenCache([next], cache, [yesterday], now);
    assert.equal(next.firstSeenAt, original.firstSeenAt);
  }
});

test("distinct runs, timed sessions and incomplete evidence cannot inherit a timestamp", () => {
  const changes = [
    { ongoing: false }, { time: "5:00 PM" }, { timedEntry: true }, { endTime: "9:00 PM" },
    { title: "Opening reception" }, { url: null }, { url: original.url + "other" },
    { venue: "Another gallery" }, { source: "Another source" }, { city: "campbell" },
    { startDate: "2026-10-01" }, { endDate: "2027-01-01" }, { startDate: null },
    { endDate: null }, { date: "2027-02-22" },
  ];
  for (const change of changes) {
    const listing = { ...current, ...change };
    const cache = { byId: { [original.id]: original.firstSeenAt } };
    const stats = updateFirstSeenCache([listing], cache, [original], now);
    assert.equal(stats.fresh, 1, JSON.stringify(change));
    assert.equal(listing.firstSeenAt, now.toISOString());
  }
  const listing = { ...current };
  updateFirstSeenCache([listing], { byId: {} }, [
    { ...original, firstSeenAt: "bad" }, { ...original, firstSeenAt: "2027-01-01T00:00:00Z" },
    { ...original, time: "5:00 PM" },
  ], now);
  assert.equal(listing.firstSeenAt, "2026-12-09T09:30:42.331Z");
});
