import assert from "node:assert/strict";
import { test } from "node:test";
import { LATEST_SEASON, type Program } from "./campFinder";
import { campProgramJsonLd, campSearchMetadata } from "./campPages";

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

test("each camp week gets its published date range, independent of feed order", () => {
  const weeks = [2, 9].map((day) => ({
    ...camp, id: `camp-${day}`, variant: `Jan ${day}`,
    sessions: [{ ...camp.sessions[0], start: `2027-01-0${day}`, end: day === 2 ? "2027-01-03" : "2027-01-10" }],
  }));
  const metadata = campSearchMetadata(weeks, "2026-12-15");
  assert.match(metadata.get("camp-2")!.title, /Winter Camp · Jan 2–3 · Sunnyvale/);
  assert.match(metadata.get("camp-9")!.title, /Jan 9–10/);
  assert.deepEqual(metadata, campSearchMetadata([...weeks].reverse(), "2026-12-15"));
});

test("a venue plus age group distinguishes parallel tracks at multiple campuses", () => {
  const tracks = ["East", "West"].flatMap((venue) => ["Ages 5–7", "Ages 8–10"].map((variant) => ({
    ...camp, id: venue + variant, venue, variant,
  })));
  const entries = [...campSearchMetadata(tracks, "2026-12-15").values()];
  assert.equal(new Set(entries.map((m) => m.title)).size, tracks.length);
  assert.equal(new Set(entries.map((m) => m.description)).size, tracks.length);
  assert.match(entries[0].title, /Ages 5–7 · East/);
});

test("preserve full names and distinguish day and overnight offers without inventing dates", () => {
  const name = "A program with a long official name that needs all of its words";
  const base = { ...camp, name, sessions: [], season: LATEST_SEASON - 1 };
  const programs: Program[] = [base, { ...base, id: "overnight", kind: "overnight" }];
  const entries = [...campSearchMetadata(programs, "2026-12-15").values()];
  assert.ok(entries[0].title.startsWith(name));
  assert.match(entries[0].title, /Day camp · Sunnyvale$/);
  assert.match(entries[1].title, /Overnight · Sunnyvale$/);
  assert.ok(entries[0].description.includes(String(base.season)));
  assert.match(entries[0].description, /No dates posted/);
});

test("the structured breadcrumb matches the visible summer or school-break link", () => {
  for (const term of ["summer", "winter-break", "spring-break", "in-service"] as const) {
    const ld = campProgramJsonLd({ ...camp, term }, "/camps/city/sunnyvale", "Camp details.");
    const root = JSON.parse(ld)["@graph"][0].itemListElement[0];
    assert.equal(root.name, term === "summer" ? "Summer camps" : "School-break camps");
    assert.equal(root.item, "https://southbaytoday.org/camps" + (term === "summer" ? "" : "?term=breaks"));
  }
});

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
