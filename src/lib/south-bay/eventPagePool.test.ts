import assert from "node:assert/strict";
import test from "node:test";
import upcomingData from "../../data/south-bay/upcoming-events.json";
import { eventPagePool, isDatedEvent } from "./eventPagePool";
import { buildEventSlugs } from "./eventSlug";
import { eventPermalink, publishedEventListings } from "./eventPermalinks";
import { buildEventsPayload } from "./eventsFeed";
import { todayPT } from "./useTodayPT";

test("a morning rebuild preserves yesterday before the next refresh archives it", () => {
  const yesterday = { id: "concert", title: "Concert", date: "2026-10-01", time: "7:00 PM" };
  const current = [yesterday, { id: "today", title: "Talk", date: "2026-10-02", time: "1:00 PM" }];
  const beforeMidnight = buildEventSlugs(eventPagePool(current, [], "2026-10-01"));
  const afterMidnight = buildEventSlugs(eventPagePool(current, [], "2026-10-02"));
  assert.deepEqual([...afterMidnight.keys()], [...beforeMidnight.keys()]);
  assert.equal(afterMidnight.get("2026-10-01-concert"), yesterday);
  assert.ok(eventPagePool(current, [], "2026-10-02").some((e) => e.date === "2026-10-01"));
});

test("moving records into the archive preserves same-title sessions and their slugs", () => {
  const morning = { id: "a", title: "Storytime", date: "2026-10-01", time: "10:00 AM", venue: "Library" };
  const afternoon = { ...morning, id: "b", time: "2:00 PM" };
  const before = eventPagePool([afternoon, morning], [], "2026-10-02");
  const during = eventPagePool([morning], [morning, afternoon], "2026-10-02");
  const after = eventPagePool([], [morning, afternoon], "2026-10-02");
  for (const pool of [before, during, after]) {
    const slugs = buildEventSlugs(pool);
    assert.equal(slugs.size, 2);
    assert.equal(slugs.get("2026-10-01-storytime")?.time, "10:00 AM");
    assert.equal(slugs.get("2026-10-01-storytime-2")?.time, "2:00 PM");
  }
});

test("current facts win over an archived copy without losing repeated series dates", () => {
  const row = { id: "series", title: "Open Mic", date: "2026-10-01", time: "7:00 PM" };
  const updated = { ...row, time: "8:00 PM" };
  const earlier = { ...row, date: "2026-09-24" };
  assert.deepEqual(eventPagePool([updated], [row, earlier], "2026-10-02"), [updated, earlier]);
});

test("only timed public pages within the 90-day archive window are eligible", () => {
  const row = { title: "Concert", date: "2026-10-02", time: "7:00 PM" };
  assert.deepEqual(eventPagePool([
    { ...row, date: "2026-07-04" },
    { ...row, date: "2026-07-03" },
    { ...row, date: "not-a-date" },
    { ...row, title: "" },
    { ...row, time: null },
  ], [{ ...row, date: "2026-10-03" }], "2026-10-02"), [{ ...row, date: "2026-07-04" }]);
});

test("archiving a started session today preserves each later session's URL", () => {
  const morning = { id: "a", title: "Tech Mentor", date: "2026-11-06", time: "10:00 AM", venue: "King Library" };
  const noon = { ...morning, id: "b", time: "12:00 PM" };
  const afternoon = { ...morning, id: "c", time: "2:00 PM" };
  const before = buildEventSlugs(eventPagePool([morning, noon, afternoon], [], "2026-11-06"));
  const after = buildEventSlugs(eventPagePool([noon, afternoon], [morning], "2026-11-06"));
  assert.deepEqual(after, before);
  const corrected = { ...noon, venue: "Corrected Library" };
  assert.equal(eventPagePool([corrected], [noon], "2026-11-06")[0], corrected);
});

test("verified timed entry keeps the same event URL before and after archiving", () => {
  type Row = { id: string; title: string; date: string; time: string | null; timedEntry?: boolean };
  const slot: Row = { id: "ticket", title: "Holiday pop-up", date: "2026-12-02", time: "6:00 PM" };
  const timedEntry: Row = { ...slot, time: null, timedEntry: true };
  const live = buildEventSlugs(eventPagePool([slot], [], "2026-12-02"));
  const reviewed = buildEventSlugs(eventPagePool([timedEntry], [slot], "2026-12-02"));
  const archived = buildEventSlugs(eventPagePool([], [timedEntry], "2026-12-03"));
  assert.deepEqual([...reviewed.keys()], [...live.keys()]);
  assert.equal(reviewed.get("2026-12-02-holiday-pop-up"), timedEntry);
  assert.deepEqual(archived, reviewed);
});

test("publication excludes a cancelled current occurrence even when the archive has its old facts", () => {
  const event = { id: "story", title: "Story Hour", date: "2026-10-02", time: "10:30 AM" };
  const cancelled = { ...event, time: null, status: "Cancelled" };
  assert.deepEqual(eventPagePool<typeof cancelled | typeof event>([cancelled], [event], "2026-10-02"), []);
});

test("an ongoing exhibit has a permalink without contributing to a day's scheduled list", () => {
  const exhibit = { title: "Library book exhibit", date: "2026-10-02", ongoing: true };
  assert.deepEqual(eventPagePool([exhibit], [], "2026-10-02"), [exhibit]);
  assert.equal(isDatedEvent(exhibit), false);
  assert.ok(buildEventSlugs([exhibit]).has("2026-10-02-library-book-exhibit"));
});

test("the Events feed and date listing share full-day occurrences and canonical permalinks", () => {
  const todayPt = todayPT(new Date(upcomingData.generatedAt));
  const { bySlug, events } = publishedEventListings(todayPt);
  const dated = events.filter((event) => event.date === todayPt && isDatedEvent(event));
  const payload = buildEventsPayload(0, todayPt);
  const todayFeed = payload.events.filter((event) => event.date === todayPt && isDatedEvent(event));
  assert.deepEqual(todayFeed.map((event) => event.id), dated.map((event) => event.id));
  for (const event of todayFeed) {
    assert.equal(typeof event.eventPageUrl, "string");
    assert.equal(bySlug.get(String(event.eventPageUrl).slice("/event/".length))?.id, event.id);
  }
  assert.ok(dated.some((event) => event.id && eventPermalink({ date: event.date, id: event.id }, todayPt)));
});
