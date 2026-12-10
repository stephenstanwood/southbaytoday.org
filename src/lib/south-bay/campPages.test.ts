import assert from "node:assert/strict";
import { test } from "node:test";
import { LATEST_SEASON, type Program } from "./campFinder";
import { campProgramJsonLd } from "./campPages";

const camp: Program = {
  id: "sample-winter-camp",
  name: "Winter Camp",
  operator: "Sample Camp Operator",
  operatorSlug: "sample-camp-operator",
  kind: "day",
  city: "Sunnyvale",
  citySlug: "sunnyvale",
  address: { street: "755 S. Mathilda Ave", city: "Sunnyvale", state: "CA", zip: "94087" },
  ages: null,
  season: LATEST_SEASON,
  term: "winter-break",
  sessions: [{ start: "2027-01-02", end: "2027-01-03", term: "winter-break" }],
  price: null,
  summaryPrice: [14400, 15800, "session"],
  registration: null,
  financialAid: "not stated",
  topics: ["sports"],
  url: "https://example.org/holiday-brochure.pdf",
  urlIndex: 0,
  checked: null,
  src: {},
};

function programSchema(overrides: Partial<Program>, registrationHref?: string) {
  const json = campProgramJsonLd({ ...camp, ...overrides }, "/camps/city/sunnyvale", "Camp details.", registrationHref);
  return JSON.parse(json)["@graph"][1];
}

test("a scheduled camp includes the reviewed organizer but preserves brochure pricing without a ticket URL", () => {
  const event = programSchema({ operator: "Lifetime Activities", operatorSlug: "lifetime-activities" });
  assert.equal(event["@type"], "Event");
  assert.equal(event.eventStatus, "https://schema.org/EventScheduled");
  assert.deepEqual(event.organizer, {
    "@type": "Organization",
    name: "Lifetime Activities",
    url: "https://www.lifetimeactivities.com/",
  });
  assert.deepEqual(event.offers, { "@type": "AggregateOffer", lowPrice: 144, highPrice: 158, priceCurrency: "USD" });
});

test("a reviewed registration landing can be used when the camp page links to it", () => {
  const url = "https://stanfordmenssoccercamps.totalcamps.com/shop/product/714344";
  const program = { operator: "Stanford Men’s Soccer", operatorSlug: "stanford-men-s-soccer", url };
  const event = programSchema({ ...program, summaryPrice: [33000, 33000, "session"] });
  assert.equal(event.organizer.url, "https://gostanford.com/sports/mens-soccer");
  assert.deepEqual(event.offers, { "@type": "Offer", price: 330, priceCurrency: "USD", url });
  assert.equal(programSchema({ ...program, url: "https://example.org/a-different-camp" }).offers.url, undefined);
});

test("an unreviewed organizer source is omitted and an existing direct registration link is retained", () => {
  const url = "https://example.org/register/sample-winter-camp";
  const event = programSchema({ url }, url);
  assert.equal(event.organizer, undefined);
  assert.equal(event.offers.url, url);
});

test("a camp with repeated sessions retains its Course provider and course instances", () => {
  const course = programSchema({ sessions: [...camp.sessions, { start: "2027-01-09", end: "2027-01-10", term: "winter-break" }] });
  assert.equal(course["@type"], "Course");
  assert.deepEqual(course.provider, { "@type": "Organization", name: camp.operator });
  assert.equal(course.eventStatus, undefined);
  assert.equal(course.hasCourseInstance.length, 2);
});
