import test from "node:test";
import assert from "node:assert/strict";

import {
  fundingDateLabel,
  isFreshRound,
  pacificDate,
  pacificDaysAgo,
} from "./fundingAge.ts";
import { fundingHeadlineSummary, fundingYearSummary } from "./techFunding.ts";

const AUG28_MORNING = Date.parse("2026-08-28T07:17:00-07:00");
const AUG28_LATE = Date.parse("2026-08-28T23:50:00-07:00");
const AUG28 = "2026-08-28";

test("pacificDate reads the Pacific calendar day, not the runtime's", () => {
  assert.equal(pacificDate(AUG28_MORNING), "2026-08-28");
  // 11:50 PM PT is already tomorrow in UTC — the old toISOString() bug class.
  assert.equal(pacificDate(AUG28_LATE), "2026-08-28");
});

test("pacificDaysAgo counts calendar days, not noon-anchored deltas", () => {
  // The regression: all morning on Aug 28, an Aug 26 round read "yesterday".
  assert.equal(pacificDaysAgo("2026-08-26", AUG28_MORNING), 2);
  assert.equal(pacificDaysAgo("2026-08-25", AUG28_MORNING), 3);
  assert.equal(pacificDaysAgo("2026-08-27", AUG28_MORNING), 1);
});

test("a round announced this morning is 0 days old, never -1", () => {
  // The old arithmetic returned -1 before noon PT, which also stripped the
  // NEW badge off the freshest card on the page.
  assert.equal(pacificDaysAgo("2026-08-28", AUG28_MORNING), 0);
  assert.ok(isFreshRound(pacificDaysAgo("2026-08-28", AUG28_MORNING)));
});

test("the day rolls over at Pacific midnight, not Pacific noon", () => {
  assert.equal(pacificDaysAgo("2026-08-26", AUG28_LATE), 2);
  assert.equal(
    pacificDaysAgo("2026-08-26", Date.parse("2026-08-29T00:10:00-07:00")),
    3,
  );
});

test("the same card ages identically for every reader's timezone", () => {
  const instant = Date.parse("2026-08-28T07:17:00-07:00");
  const original = process.env.TZ;
  try {
    for (const tz of ["America/Los_Angeles", "UTC", "Asia/Tokyo", "Pacific/Auckland"]) {
      process.env.TZ = tz;
      assert.equal(pacificDaysAgo("2026-08-26", instant), 2, `wrong in ${tz}`);
    }
  } finally {
    process.env.TZ = original;
  }
});

test("isFreshRound covers a two-week window and excludes the future", () => {
  assert.ok(isFreshRound(0));
  assert.ok(isFreshRound(14));
  assert.ok(!isFreshRound(15));
  assert.ok(!isFreshRound(-1));
});

test("fundingDateLabel humanizes inside 30 days", () => {
  assert.equal(fundingDateLabel("2026-08-28", AUG28), "today");
  assert.equal(fundingDateLabel("2026-08-27", AUG28), "yesterday");
  assert.equal(fundingDateLabel("2026-08-26", AUG28), "2d ago");
  assert.equal(fundingDateLabel("2026-08-23", AUG28), "5d ago");
  assert.equal(fundingDateLabel("2026-08-21", AUG28), "1w ago");
  assert.equal(fundingDateLabel("2026-08-07", AUG28), "3w ago");
});

test("fundingDateLabel falls back to an absolute Pacific date past 30 days", () => {
  assert.equal(fundingDateLabel("2026-05-04", AUG28), "May 4, 2026");
});

test("a future-dated round shows its date instead of a negative age", () => {
  assert.equal(fundingDateLabel("2026-09-10", AUG28), "Sep 10, 2026");
});

test("the funding recap uses the current Pacific year and excludes unannounced rounds", () => {
  const rounds = [
    { date: "2026-12-31", amount: "$1.5B", category: "hardware" },
    { date: "2027-01-01", amount: "$23M", category: "robotics" },
    { date: "2027-01-01", amount: "Undisclosed", category: "robotics" },
    { date: "2027-01-02", amount: "$500M", category: "software" },
  ] as const;
  const beforeMidnight = pacificDate(Date.parse("2027-01-01T07:59:00Z"));
  const afterMidnight = pacificDate(Date.parse("2027-01-01T08:00:00Z"));
  assert.deepEqual(fundingYearSummary(rounds, beforeMidnight), {
    year: "2026", roundCount: 1, total: "$1.5B", leadingCategory: ["hardware", 1],
  });
  assert.deepEqual(fundingYearSummary(rounds, afterMidnight), {
    year: "2027", roundCount: 2, total: "$23M", leadingCategory: ["robotics", 2],
  });
});

test("the funding recap counts rounds with funding ceilings without adding the ceiling", () => {
  const ceiling = { date: "2026-12-02", amount: "Up to $19M", category: "security" } as const;
  assert.deepEqual(fundingYearSummary([ceiling], "2026-12-02"), {
    year: "2026", roundCount: 1, total: null, leadingCategory: ["security", 1],
  });
  assert.deepEqual(fundingYearSummary([
    { date: "2026-12-01", amount: "$20M", category: "medtech" },
    ceiling,
  ], "2026-12-02"), {
    year: "2026", roundCount: 2, total: "$20M", leadingCategory: ["medtech", 1],
  });
});

test("the Tech page headline keeps last year's figures until the new year has enough rounds", () => {
  const round = (date: string, amount = "$10M") => ({ date, amount, category: "robotics" }) as const;
  const lastYear = Array.from({ length: 6 }, (_, i) => round(`2026-11-0${i + 1}`));
  const newYear = Array.from({ length: 5 }, (_, i) => round(`2027-01-0${i + 1}`));
  const rounds = [...lastYear, ...newYear];

  assert.equal(fundingHeadlineSummary(rounds, "2026-12-31").year, "2026");
  assert.deepEqual(fundingHeadlineSummary(lastYear, "2027-01-01"), {
    year: "2026", roundCount: 6, total: "$60M", leadingCategory: ["robotics", 6],
  });
  assert.equal(fundingHeadlineSummary(rounds, "2027-01-04").year, "2026");
  assert.deepEqual(fundingHeadlineSummary(rounds, "2027-01-05"), {
    year: "2027", roundCount: 5, total: "$50M", leadingCategory: ["robotics", 5],
  });
});

test("the Tech page headline waits for a disclosed total and never invents one", () => {
  const undisclosed = Array.from({ length: 5 }, (_, i) => ({
    date: `2027-01-0${i + 1}`, amount: "Undisclosed", category: "ai",
  }) as const);
  const lastYear = Array.from({ length: 6 }, () => ({
    date: "2026-12-01", amount: "$10M", category: "chip",
  }) as const);
  assert.equal(fundingHeadlineSummary([...lastYear, ...undisclosed], "2027-01-10").year, "2026");
  assert.deepEqual(fundingHeadlineSummary([], "2027-01-01"), {
    year: "2027", roundCount: 0, total: null, leadingCategory: undefined,
  });
});
