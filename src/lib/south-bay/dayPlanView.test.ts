import assert from "node:assert/strict";
import test from "node:test";
import { cardsStillAhead, planTargetDate, type DayPlanCard, type ViewPlan } from "./dayPlanView";

function card(id: string, bucket: DayPlanCard["bucket"], pairedWithId: string, extra: Partial<DayPlanCard> = {}): DayPlanCard {
  return {
    id, name: id, category: "food", city: "campbell", address: "",
    bucket, pairedWithId, timeBlock: "", blurb: "", source: "place", role: "paired-meal",
    ...extra,
  };
}

test("clock aging and ended events remove both cards of a pair", () => {
  const date = "2026-12-04";
  const plan: ViewPlan = {
    city: "campbell", weather: null, planDate: date, cards: [
      card("breakfast", "breakfast", "morning"),
      card("morning", "morning", "breakfast", { role: "pillar" }),
      card("lunch", "lunch", "afternoon"),
      card("afternoon", "afternoon", "lunch", { role: "pillar", source: "event", eventTime: "1:00 PM", eventEndTime: "2:00 PM" }),
      card("dinner", "dinner", "evening"),
      card("evening", "evening", "dinner", { role: "pillar" }),
    ],
  };
  const clock = { todayIso: date, minutes: 14 * 60 + 31 };
  assert.deepEqual(cardsStillAhead(plan, clock).map(({ id }) => id), ["dinner", "evening"]);
  assert.equal(cardsStillAhead({ ...plan, planDate: "2026-12-05" }, clock).length, 6);
  assert.equal(cardsStillAhead({ ...plan, planDate: "2026-12-03" }, clock).length, 0);
});

test("the family plan rolls to tomorrow at 6 PM Pacific and the adult plan at 8 PM", () => {
  const date = "2026-12-31";
  const clock = { todayIso: date, minutes: 18 * 60 };
  assert.equal(planTargetDate(clock, true), "2027-01-01");
  assert.equal(planTargetDate(clock, false), date);
  assert.equal(planTargetDate({ ...clock, minutes: 20 * 60 }, false), "2027-01-01");
});
