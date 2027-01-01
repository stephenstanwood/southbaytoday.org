import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { backfillVerifiedEventTimes, fetchPlaywrightEvents, registrationAtPublication } from "../generate-events.mjs";
import { normalizeGuadalupeEvent } from "../lib/guadalupe-events.mjs";
import { normalizePlaywrightEvent } from "../playwright-scrapers.mjs";
import { polishReviewedEventCopy } from "../../src/lib/south-bay/eventCopyEdits.mjs";
import { resolveRetired, retireSlugs } from "../../src/lib/south-bay/eventSlugLedger.mjs";

const today = "2027-01-01";
const now = "2027-01-01T13:00:00.000Z";
const conservancyTitle = "Hands-On Workshop: Dormant Fruit Tree Planting with UC Master Gardeners of Santa Clara County";
const earlierSlug = "2027-01-09-hands-on-workshop-dormant-fruit-tree-planting-with-uc-master-gardeners-of-santa";
const correctedSlug = "2027-01-09-hands-on-workshop-dormant-fruit-tree-pruning-with-uc-master-gardeners-of-santa-c";

async function publishSnapshot(events) {
  const listings = fetchPlaywrightEvents({ events, today });
  // These dated source cards already have clocks, so no external time lookups are needed.
  await backfillVerifiedEventTimes(listings, { backfill: async () => {} });
  return listings.map(event => registrationAtPublication(polishReviewedEventCopy(event), Date.parse(now)));
}

test("the conservancy snapshot publishes pruning at the orchard and redirects the planting URL", async () => {
  const card = {
    title: conservancyTitle,
    location: conservancyTitle,
    startDate: "2027-01-09T10:00:00-08:00",
    endDate: "2027-01-09T11:30:00-08:00",
    description: "Dormant Fruit Tree Pruning Workshops at the Historic Orchard. Address: 425 Seymour St. San Jose, CA 95110 Parking Address: 438 Coleman Ave San Jose, CA 95110",
  };
  const oldListing = normalizePlaywrightEvent(normalizeGuadalupeEvent(card, { today }));
  const unrelated = normalizePlaywrightEvent(normalizeGuadalupeEvent({
    ...card, title: "Orchard volunteer orientation", location: "", description: "Learn about volunteering.",
  }, { today }));
  assert.equal(oldListing.id, "a1f8744b791f");
  assert.equal(oldListing.attendanceStatus, "needs-confirmation");

  const [workshop, orientation] = await publishSnapshot([oldListing, unrelated]);
  assert.equal(workshop.id, oldListing.id);
  assert.deepEqual([workshop.time, workshop.endTime], ["10:00 AM", "11:30 AM"]);
  assert.equal(workshop.venue, "Guadalupe River Park Historic Orchard");
  assert.equal(workshop.address, "425 Seymour Street, San Jose, CA 95110");
  assert.equal(workshop.cost, "free");
  assert.equal(workshop.url, oldListing.url);
  assert.match(workshop.description, /Parking is at 438 Coleman Ave/);
  assert.equal(workshop.attendanceNote, undefined);
  assert.equal(workshop.attendanceStatus, undefined);
  assert.equal(orientation.attendanceStatus, "needs-confirmation");
  assert.match(orientation.attendanceNote, /does not list a meeting location/);
  assert.deepEqual(await publishSnapshot([workshop]), [workshop]);

  const ledger = retireSlugs({ entries: [] }, [oldListing], [workshop], today, now);
  const { redirects } = resolveRetired(ledger, [workshop], [], today);
  assert.equal(redirects.get(earlierSlug), correctedSlug);
});

test("the Blackhawks matinee keeps first-party game facts and drops general hospitality promises", async () => {
  const capture = JSON.parse(readFileSync(new URL(
    "../lib/fixtures/reviewed-event-copy-2027-01-01-workshop-robotics-and-game-night.json", import.meta.url,
  ), "utf8"));
  const game = capture.cases.find(row => row.events.some(event => event.id === "5912532ff520"));
  const raw = { ...game.events[0], description: game.refreshed, source: game.source, cost: "paid" };
  const otherDate = { ...raw, date: "2027-01-31" };
  const [listing, untouched] = await publishSnapshot([raw, otherDate]);

  assert.equal(listing.id, raw.id);
  assert.equal(listing.time, "1:00 PM");
  assert.equal(listing.cost, "paid");
  assert.equal(listing.url, raw.url);
  assert.match(listing.description, /Stormtrooper rope hat giveaway/);
  assert.match(listing.description, /photo spot and Plinko outdoors at Breakaway Bay/);
  assert.match(listing.attendanceNote, /A game ticket is required to enter the arena/);
  assert.doesNotMatch(listing.description, /6:30|two and a half|food truck|alcoholic beverage|giveaway tote/i);
  assert.match(untouched.description, /6:30/);
  assert.deepEqual(await publishSnapshot([listing]), [listing]);
});
