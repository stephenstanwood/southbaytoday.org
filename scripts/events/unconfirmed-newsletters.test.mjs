import assert from "node:assert/strict";
import test from "node:test";
import { fetchInboundEvents, inferCategory } from "../generate-events.mjs";
import { isEventEditoriallySuppressed } from "../../src/lib/south-bay/eventAvailability.mjs";
import { isEventPublishable } from "../../src/lib/south-bay/eventOccurrence.mjs";
import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";

test("Santa Clara's Free Disposal Day is a community service by appointment", () => {
  const [event] = fetchInboundEvents({ today: "2026-12-14", events: [{
    id: "inbound_mxo676vd_7l372z", title: "Free Disposal Day", cityKey: "santa-clara",
    startsAt: "2027-01-09T06:00:00-08:00", endsAt: "2027-01-09T12:00:00-08:00",
    location: "Mission Trail Waste Systems Transfer Station, Santa Clara",
    description: "Santa Clara residents can dispose of bulky items at no cost. Appointments are required.",
    sourceUrl: null,
  }] });
  assert.equal(event.category, "community");
  const listing = applyVerifiedEventFacts(event);
  assert.equal(listing.url, "https://content.govdelivery.com/accounts/CASANTACLARA/bulletins/434e7b2");
  assert.equal(listing.cost, "free");
  assert.equal(listing.registration, "appointment-only");
  assert.deepEqual(applyVerifiedEventFacts(listing), listing);
  assert.equal(applyVerifiedEventFacts({ ...event, date: "2027-02-06" }).url, event.url);
  assert.equal(applyVerifiedEventFacts({ ...event, registration: "full" }).registration, "full");
  assert.equal(inferCategory("STEM Night", "", "", "Community Center"), "education");
  assert.equal(inferCategory("Make an Ocean in a Jar", "Explore ocean ecosystems.", "", "Library"), "education");
});

test("the later disposal-day bulletin preserves the venue and appointment requirement", () => {
  const [event] = fetchInboundEvents({ today: "2026-12-28", events: [{
    id: "inbound_my6znvqy_5cjfpb",
    title: "Santa Clara Free Disposal Day",
    cityKey: "santa-clara",
    startsAt: "2027-01-09T06:00:00-08:00",
    endsAt: "2027-01-09T12:00:00-08:00",
    location: null,
    sourceUrl: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/116385/",
    description: "Free disposal for Santa Clara residents by appointment.",
  }] });
  const listing = applyVerifiedEventFacts(event);
  assert.equal(listing.venue, "Mission Trail Waste Systems Transfer Station");
  assert.equal(listing.address, "");
  assert.equal(listing.cost, "free");
  assert.equal(listing.registration, "appointment-only");
  assert.equal(listing.url, "https://content.govdelivery.com/accounts/CASANTACLARA/bulletins/434e7b2");
  assert.deepEqual(applyVerifiedEventFacts(listing), listing);
  const otherDate = { ...event, date: "2027-03-27" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("unconfirmed newsletter occurrences stay withheld beyond their review date", () => {
  const events = [
    { title: "Njioma Grevious Violin Recital", venue: "Bing Concert Hall", date: "2027-02-05", time: "7:30 PM" },
    { title: "Renée Qin and Ania Filochowska: The World We Speak Into Being", venue: "The Studio", date: "2027-02-04", time: "7:00 PM" },
    { title: "Rihab Chaieb: Nomad—the Eternal Wanderer", venue: "Bing Concert Hall", date: "2027-02-24", time: "7:30 PM" },
    { title: "300 Paintings by Sam Kissajukian", venue: "The Studio", date: "2027-03-03", time: "7:00 PM" },
  ];
  for (const event of events) {
    assert.equal(isEventEditoriallySuppressed(event), true);
    assert.equal(isEventPublishable(event), false);
    assert.equal(isEventEditoriallySuppressed({ ...event, date: "2027-03-01" }), false);
  }
  for (const event of [
    { title: "Poetry Live! with Franny Choi and Cameron Awkward-Rich", venue: "The Studio", date: "2027-01-14", time: "7:00 PM" },
    { title: "A Christmas Show with Camila Fernández", venue: "Bing Concert Hall", date: "2026-12-13", time: "4:00 PM" },
  ]) assert.equal(isEventPublishable(event), true);
});

test("both city-confirmed Makers Markets publish with their source clocks and a named venue", () => {
  const url = "https://econdev.mountainview.gov/downtown/makers-market-2026";
  const sources = [
    ["2026-11-20", "Mountain View Makers Market"],
    ["2026-12-18", "Mountain View Makers Market (December)"],
  ];
  for (const [date, title] of sources) {
    const [event] = fetchInboundEvents({ today: "2026-11-18", events: [{
      id: date, title, sourceUrl: url, cityKey: "mountain-view",
      startsAt: `${date}T15:00:00-08:00`, endsAt: `${date}T20:00:00-08:00`,
      location: "300 Block of Castro Street, Downtown Mountain View",
    }] });
    const listing = applyVerifiedEventFacts(event);
    assert(isEventPublishable(listing));
    assert.equal(listing.title, "Mountain View Makers Market");
    assert.equal(listing.venue, "Castro Street");
    assert.equal(listing.address, "300 block of Castro Street, Mountain View, CA");
    assert.equal(listing.category, "market");
    assert.deepEqual([listing.date, listing.time, listing.endTime], [date, "3:00 PM", "8:00 PM"]);
    assert.equal(applyVerifiedEventFacts({ ...listing, time: "4:00 PM" }).time, "4:00 PM");
  }
});

test("the December finale shares the city market's name and location despite conflicting closing times", () => {
  const event = {
    title: "Makers Market Finale", date: "2026-12-18", category: "arts", time: "3:00 PM", endTime: null,
    url: "https://econdev.mountainview.gov/downtown/makers-market-2026",
    description: "Shop on Castro Street. The newsletter gives conflicting end times (6 PM or 8 PM), so the end time is left unspecified.",
  };
  const listing = applyVerifiedEventFacts(event);
  assert.equal(listing.title, "Mountain View Makers Market");
  assert.equal(listing.category, "market");
  assert.equal(listing.venue, "Castro Street");
  assert.equal(listing.endTime, null);
  assert.doesNotMatch(listing.description, /left unspecified/);
  assert.match(listing.description, /6 PM.*8 PM/);
  assert.deepEqual(applyVerifiedEventFacts(listing), listing);
  assert.equal(applyVerifiedEventFacts({ ...event, date: "2026-11-20" }).category, "arts");
});

test("Sunnyvale's kindergarten readiness workshop is for adults", () => {
  const event = {
    url: "https://sunnyvale.libcal.com/event/12716335", date: "2026-12-16",
    title: "TK and Kindergarten Readiness Parent Workshop", category: "family", kidFriendly: true, audienceAge: "all",
  };
  const listing = applyVerifiedEventFacts(event);
  assert.deepEqual([listing.category, listing.kidFriendly, listing.audienceAge], ["education", false, "adult"]);
  assert.equal(applyVerifiedEventFacts({ ...event, date: "2026-12-17" }).kidFriendly, true);
});

test("New Works Fest shows start at 8 PM even with a cached 7 PM doors time", () => {
  const event = {
    date: "2027-02-19", url: "https://sanjosejazz.org/events/bennett-roth", time: "7:00 PM", venue: null,
    attendanceNote: "Current ticket notice.", registration: "full",
  };
  for (const url of [event.url, event.url + "/"]) {
    const listing = applyVerifiedEventFacts({ ...event, url });
    assert.deepEqual([listing.time, listing.venue, listing.registration], ["8:00 PM", "SJZ Break Room", "full"]);
    assert.match(listing.costNote, /\$20/);
    assert.match(listing.attendanceNote, /Current ticket notice.*7 PM/);
    assert.deepEqual(applyVerifiedEventFacts(listing), listing);
  }
  assert.equal(applyVerifiedEventFacts({ ...event, date: "2027-02-20" }).time, "7:00 PM");
  assert.equal(applyVerifiedEventFacts({ ...event, time: "8:30 PM" }).time, "8:30 PM");
});

test("the Advent fair publishes the attendee bulletin through inbound normalization", () => {
  const raw = {
    id: "advent-fair", title: "Advent Craft Faire and Supper", cityKey: "los-gatos",
    startsAt: "2026-11-29T16:00:00-08:00",
    location: "Presbyterian Church of Los Gatos, Los Gatos, CA",
    sourceUrl: "https://www.signupgenius.com/go/10C0E49AEA92CA5F58-67534688-advent?utm_source=qrcode",
    description: "Dinner starts at 5:30 PM. The sign-up link is for volunteers helping prepare and serve dinner.",
  };
  const [event] = fetchInboundEvents({ today: "2026-11-18", events: [raw] });
  const listing = applyVerifiedEventFacts(event);
  assert.equal(listing.url, "https://www.pclg.org/this-week/2026-11-18.pdf");
  assert.equal(listing.endTime, "7:00 PM");
  assert.equal(listing.description, "Dinner starts at 5:30 PM.");
  assert.deepEqual(applyVerifiedEventFacts(listing), listing);
  const [updated] = fetchInboundEvents({ today: "2026-11-18", events: [{
    ...raw, endsAt: "2026-11-29T18:30:00-08:00",
  }] });
  assert.equal(applyVerifiedEventFacts(updated).endTime, "6:30 PM");
});
