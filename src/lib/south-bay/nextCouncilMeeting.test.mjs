import assert from "node:assert/strict";
import test from "node:test";
import { councilCalendarNotice, nextCouncilMeeting } from "./nextCouncilMeeting.mjs";

const following = {
  date: "2026-12-15", displayDate: "Tue, Dec 15", bodyName: "City Council",
  url: "https://sanjose.legistar.com/MeetingDetail.aspx?LEGID=2", agendaItems: [],
};
const next = {
  date: "2026-12-08", displayDate: "Tue, Dec 8", bodyName: "City Council",
  url: "https://sanjose.legistar.com/MeetingDetail.aspx?LEGID=1", agendaItems: [],
};
const stored = { ...next, following };

test("a city rolls to its following meeting the day after its next one", () => {
  assert.deepEqual(nextCouncilMeeting(stored, "2026-12-07"), next);
  // The meeting day itself still shows that meeting.
  assert.deepEqual(nextCouncilMeeting(stored, "2026-12-08"), next);
  assert.deepEqual(nextCouncilMeeting(stored, "2026-12-09"), following);
  assert.deepEqual(nextCouncilMeeting(stored, "2026-12-15"), following);
  assert.equal(nextCouncilMeeting(stored, "2026-12-16"), null);
});

test("a row without a following meeting reads as before", () => {
  assert.deepEqual(nextCouncilMeeting(next, "2026-12-08"), next);
  assert.equal(nextCouncilMeeting(next, "2026-12-09"), null);
  assert.equal(nextCouncilMeeting(undefined, "2026-12-09"), null);
  assert.equal(nextCouncilMeeting(null, "2026-12-09"), null);
  assert.equal(nextCouncilMeeting({ ...next, following: null }, "2026-12-09"), null);
});

test("calendar notices follow just the retained slot and survive its expiry without asserting a recess", () => {
  const failed = { status: "error", retainedDates: [following.date] };
  assert.equal(councilCalendarNotice(failed, nextCouncilMeeting(stored, next.date)), null);
  assert.match(councilCalendarNotice(failed, nextCouncilMeeting(stored, following.date)), /changes or cancellations/);
  assert.match(councilCalendarNotice(failed, nextCouncilMeeting(stored, "2026-12-16")), /confirm the next meeting/);
  assert.match(councilCalendarNotice({ status: "error" }, null), /confirm the next meeting/);
  assert.equal(councilCalendarNotice({ status: "no-meeting" }, null), null);
  assert.equal(councilCalendarNotice({ status: "ok", detail: "Legistar Web API: HTTP 403" }, next), null);
  assert.equal(councilCalendarNotice(undefined, null), null);
});

test("a published schedule with incomplete coverage carries a warning from the first refresh", () => {
  const health = { status: "error", partialCoverage: true, retainedDates: [] };
  assert.match(councilCalendarNotice(health, next), /changes or cancellations/);
  assert.match(councilCalendarNotice(health, null), /confirm the next meeting/);
});
