import assert from "node:assert/strict";
import test from "node:test";
import { cleanTitle, fetchInboundEvents } from "../generate-events.mjs";
import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { polishReviewedEventCopy } from "../../src/lib/south-bay/eventCopyEdits.mjs";

test("Mountain View's January celebration keeps its initials, free admission and organizer link", () => {
  const title = "MVCPA 35th Anniversary Celebration";
  const [row] = fetchInboundEvents({ today: "2026-12-16", events: [{
    id: "inbound_mxqvypks_nqzv7c", title, cityKey: "mountain-view",
    startsAt: "2027-01-16T16:00:00-08:00", endsAt: "2027-01-16T20:00:00-08:00",
    location: "Mountain View Center for the Performing Arts, 500 Castro St.",
    description: "Free community celebration with performances by local groups. Registration is appreciated.",
    sourceUrl: null,
  }] });
  assert.equal(cleanTitle(row.title), title);
  const reviewed = applyVerifiedEventFacts(row);
  assert.equal(reviewed.url, "https://tickets.mvcpa.com/eventperformances.asp?evt=811");
  assert.equal(reviewed.cost, "free");
  assert.equal(reviewed.kidFriendly, true);
  assert.equal(reviewed.registration, row.registration);
  assert.deepEqual(applyVerifiedEventFacts({ ...row, title: "Mvcpa 35th Anniversary Celebration" }), reviewed);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  for (const change of [
    { date: "2027-01-17" }, { venue: "Another theater" }, { time: "6:00 PM" },
    { url: "https://example.org/updated" }, { cost: "paid" }, { source: "Ticketmaster" },
  ]) {
    const other = { ...row, ...change };
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("the winter Wee Build playdate drops the stale autumn reference without losing admission details", () => {
  const description = "Join us for winter playdates at the library. These events offer a fantastic opportunity for little ones and their caregivers to come together for fun-filled moments. "
    + "Don't miss out on this chance to celebrate the joys of autumn while connecting with other families in the community. "
    + "It's a wonderful way to learn through play and create lasting memories together. This event is free. No registration is required.";
  const row = { title: "Wee Play Dates: Wee Build", source: "San Jose Public Library", description };
  const reviewed = polishReviewedEventCopy(row);
  assert.match(reviewed.description, /winter playdates\. This event is free\. No registration is required\.$/);
  assert.doesNotMatch(reviewed.description, /autumn/);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  const fall = { ...row, description: description.replace("winter", "autumn") };
  assert.deepEqual(polishReviewedEventCopy(fall), fall);
});
