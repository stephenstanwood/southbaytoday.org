import assert from "node:assert/strict";
import test from "node:test";
import { getEventsForCity } from "../../src/data/south-bay/events-data.ts";

test("San José's South First Fridays art walk skips January and July", () => {
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const active = months.filter(month =>
    getEventsForCity("san-jose", "arts", month).some(event => event.id === "sj-first-friday")
  );
  assert.deepEqual(active, [2, 3, 4, 5, 6, 8, 9, 10, 11, 12]);
});
