import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY,
  findCamps,
  makeSeed,
  readFilters,
  writeFilters,
  type CampIndex,
  type CampRow,
} from "./campDirectory";

const summer: CampRow = {
  id: "studio",
  name: "Programming & Theatre",
  op: 0,
  city: "palo-alto",
  cities: ["sunnyvale"],
  season: 2027,
  term: "summer",
  topics: ["stem"],
  ages: [0, 2],
  grades: true,
  sessions: [
    ["2027-06-07", "2027-06-11"],
    ["2027-06-14", "2027-06-18"],
  ],
  breakSessions: [["2027-02-15", "2027-02-19"]],
  venue: "Rinconada Park",
  fullDay: true,
  weeklyCents: 42500,
};
const free: CampRow = {
  ...summer,
  id: "free",
  name: "STEM lab",
  cities: [],
  sessions: [summer.sessions![1]],
  breakSessions: undefined,
  price: [0, 0, "session"],
  weeklyCents: 0,
  ages: undefined,
};
const day: CampRow = {
  ...summer,
  id: "drop-in",
  name: "Day clinic",
  cities: [],
  sessions: [summer.sessions![0]],
  breakSessions: undefined,
  price: [8500, 8500, "day"],
  weeklyCents: undefined,
  opens: "2027-01-16",
};
const school: CampRow = {
  ...day,
  id: "winter",
  term: "winter-break",
  season: 2026,
  sessions: [["2026-12-21", "2026-12-23"]],
};
const index: CampIndex = {
  latestSeason: 2027,
  checkedThrough: "2026-12-01",
  cities: [
    { slug: "palo-alto", name: "Palo Alto" },
    { slug: "sunnyvale", name: "Sunnyvale" },
  ],
  operators: [{ slug: "studio", name: "Studio" }],
  stillToCheck: [],
  weeks: [
    { start: "2027-06-07", end: "2027-06-11", label: "Jun 7–11" },
    { start: "2027-06-14", end: "2027-06-18", label: "Jun 14–18" },
  ],
  programs: [summer, free, school, day],
};
const today = "2026-12-04";
const ids = (patch: Partial<typeof EMPTY>) =>
  findCamps(index, { ...EMPTY, ...patch }, today).results.map((r) => r.id);

test("server seed and filters use the same term and posted-date definition", () => {
  const seed = makeSeed(index, today);
  assert.equal(seed.stats.total, 3);
  assert.equal(seed.stats.posted, 3);
  assert.deepEqual(
    seed.index.programs.map((r) => r.id),
    ids({ posted: true }),
  );
  assert.deepEqual(seed.weekCounts, [2, 2]);
  const breaks = findCamps(index, { ...EMPTY, breaks: true }, today).results;
  assert.deepEqual(
    breaks.map((r) => r.id),
    ["winter", "studio"],
  );
  assert.deepEqual(breaks[1].sessions, summer.breakSessions);
});
test("multiple weeks support any and all; repeated cities and old links round-trip", () => {
  const weeks = index.weeks.map((w) => w.start);
  assert.equal(ids({ week: weeks }).length, 3);
  assert.deepEqual(ids({ week: weeks, allWeeks: true }), ["studio"]);
  const filters = {
    ...EMPTY,
    city: ["sunnyvale", "palo-alto"],
    week: weeks,
    allWeeks: true,
    q: "coding",
    budget: "500",
  };
  assert.deepEqual(readFilters(writeFilters(filters), index), filters);
  assert.deepEqual(readFilters("?city=sunnyvale&week=2027-06-07", index).city, ["sunnyvale"]);
});
test("search matches venue, alternate spelling, secondary city and grade-based eligibility", () => {
  assert.deepEqual(
    ids({ q: "coding theater Rinconada Sunnyvale", city: ["sunnyvale"], age: "6", care: "fullDay" }),
    ["studio"],
  );
  assert.deepEqual(ids({ age: "unknown" }), ["free"]);
});
test("weekly comparisons exclude unpriced and non-comparable days; free tuition and opening dates are explicit", () => {
  assert.deepEqual(ids({ budget: "free" }), ["free"]);
  assert.deepEqual(ids({ budget: "500", sort: "price" }), ["free", "studio"]);
  assert.deepEqual(ids({ opening: true }), ["drop-in"]);
  assert.equal(ids({ sort: "price" }).at(-1), "drop-in");
});
