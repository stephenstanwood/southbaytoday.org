import assert from "node:assert/strict";
import test from "node:test";

import {
  BOARDWALK_2026_EVENTS,
  BOARDWALK_2026_SCHEDULE_URL,
  BOARDWALK_2026_SEASON_END,
} from "./santa-cruz-picks-2026.mjs";

test("Boardwalk 2026 picks cannot extend beyond the official summer season", () => {
  assert.match(BOARDWALK_2026_SCHEDULE_URL, /Summer-Entertainment-Schedule/i);
  assert.equal(BOARDWALK_2026_EVENTS.at(-1)?.date, BOARDWALK_2026_SEASON_END);
  assert.equal(
    BOARDWALK_2026_EVENTS.every((event) => event.date <= BOARDWALK_2026_SEASON_END),
    true,
  );
  assert.deepEqual(
    BOARDWALK_2026_EVENTS.filter((event) => ["2026-08-14", "2026-08-21"].includes(event.date)),
    [],
  );
});

test("Roaring Camp's Holiday Lights Train runs on its published dates with a verified clock", async () => {
  const { fetchSantaCruzPicks } = await import("../generate-events.mjs");
  const trains = fetchSantaCruzPicks({ fromDate: "2026-12-01" })
    .filter((event) => event.title === "Santa Cruz Holiday Lights Train");
  // roaringcamp.com/holiday-lights: "December 5-6, 12-23", departing
  // "at 5:00pm, 6:30" from in front of the Boardwalk's Merry Go Round.
  assert.deepEqual(trains.map((event) => event.date), [
    "2026-12-05", "2026-12-06",
    ...Array.from({ length: 12 }, (_, index) => `2026-12-${String(12 + index).padStart(2, "0")}`),
  ]);
  for (const train of trains) {
    assert.equal(train.time, "5:00 PM");
    assert.match(train.description, /5:00 and 6:30 PM/);
    assert.equal(train.city, "santa-cruz");
    assert.equal(train.venue, "Santa Cruz Beach Boardwalk");
    assert.equal(train.source, "Roaring Camp Railroads");
    assert.equal(train.kidFriendly, true);
    assert.equal(train.occurrenceEvidence.sourceUrl, "https://roaringcamp.com/holiday-lights");
    assert.equal(train.occurrenceEvidence.date, train.date);
  }
  assert.equal(new Set(trains.map((event) => event.id)).size, trains.length);
  assert.deepEqual(
    fetchSantaCruzPicks({ fromDate: "2026-12-24" }).filter((event) => /Holiday Lights/.test(event.title)),
    [],
  );
});

test("Roaring Camp rides without a published departure time stay out", async () => {
  const { fetchSantaCruzPicks } = await import("../generate-events.mjs");
  const picks = fetchSantaCruzPicks({ fromDate: "2026-12-01" });
  // The Holiday Tree Walk's times exist only on FareHarbor's booking calendar,
  // which fareharbor.com/robots.txt disallows (/embeds/book/).
  assert.ok(!picks.some((event) => /tree walk/i.test(event.title)));
  assert.ok(picks.every((event) => Boolean(event.time)));
});
