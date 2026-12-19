import assert from "node:assert/strict";
import test from "node:test";
import { getEventsForCity } from "../../src/data/south-bay/events-data.ts";

test("Sunnyvale's June 5–6, 2027 Art & Wine Festival stays out of May listings", () => {
  const listed = month => getEventsForCity("sunnyvale", "community", month)
    .some(event => event.id === "sunnyvale-art-wine-festival");
  assert.equal(listed(5), false);
  assert.equal(listed(6), true);
});

test("San Jose Greek Festival uses the parish's published 2027 month and drops 2026 prices", () => {
  const festival = month => getEventsForCity("san-jose", "community", month)
    .find(event => event.id === "sj-greek-festival");
  assert.equal(festival(5), undefined);
  assert.match(festival(6).description, /June 4–6 for the 2027 festival/);
  assert.equal(festival(6).costNote, undefined);
});

test("San José's South First Fridays art walk skips January and July", () => {
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const active = months.filter(month =>
    getEventsForCity("san-jose", "arts", month).some(event => event.id === "sj-first-friday")
  );
  assert.deepEqual(active, [2, 3, 4, 5, 6, 8, 9, 10, 11, 12]);
});
