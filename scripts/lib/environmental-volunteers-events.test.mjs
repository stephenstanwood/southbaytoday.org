import { test } from "node:test";
import assert from "node:assert/strict";
import {
  eventbriteAgeRule,
  eventSourceDefinitions,
  fetchEnvironmentalVolunteersEvents,
  parseEventbriteEventPage,
} from "../generate-events.mjs";
import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { rehomeScrapedEvent } from "./event-city.mjs";

// On 2026-12-01 a family outing search found Environmental Volunteers' free
// December 5 "Holiday Hikes & Hands-on Fun" at the Palo Alto Baylands, and SBT
// didn't have it. The general Eventbrite adapter has been unregistered since
// Eventbrite removed /v3/events/search/, so the organizer was simply never in
// scope. The fixtures below copy the field shapes of the organizer list and
// event pages as captured that day.

const ORGANIZER_URL = "https://www.eventbrite.com/o/environmental-volunteers-7939686465";
const HOLIDAY_URL =
  "https://www.eventbrite.com/e/holiday-hikes-hands-on-fun-with-environmental-volunteers-tickets-2003473352730";
const FOOTHILLS_URL =
  "https://www.eventbrite.com/e/family-nature-walks-at-foothills-nature-preserve-20262027-tickets-1988640037886";

const ecoCenter = {
  _type: "venue",
  name: "EcoCenter",
  address: {
    city: "Palo Alto",
    region: "CA",
    postal_code: "94303",
    address_1: "The Environmental Volunteers",
    localized_address_display: "The Environmental Volunteers 2560 Embarcadero Road, Palo Alto, CA 94303",
    localized_multi_line_address_display: ["The Environmental Volunteers", "2560 Embarcadero Road", "Palo Alto, CA 94303"],
  },
};

const foothills = {
  _type: "venue",
  name: "Foothills Nature Preserve",
  address: {
    city: "Los Altos Hills",
    region: "CA",
    postal_code: "94022",
    address_1: "11799 Page Mill Road",
    localized_address_display: "11799 Page Mill Road, Los Altos Hills, CA 94022",
    localized_multi_line_address_display: ["11799 Page Mill Road", "Los Altos Hills, CA 94022"],
  },
};

function listing(overrides = {}) {
  return {
    _type: "event",
    id: "2003473352730",
    eventbrite_event_id: "2003473352730",
    name: "Holiday Hikes & Hands-on Fun with Environmental Volunteers",
    url: HOLIDAY_URL,
    start_date: "2026-12-05",
    start_time: "10:00:00",
    // The organizer list repeats the start here; it is not a real end time.
    end_date: "2026-12-05",
    end_time: "10:00:00",
    timezone: "America/Los_Angeles",
    is_online_event: false,
    is_cancelled: false,
    summary: "",
    primary_venue: ecoCenter,
    ticket_availability: { is_free: true, minimum_ticket_price: { currency: "USD", value: 0, display: "Free" } },
    ...overrides,
  };
}

const nextData = (pageProps) =>
  `<html><body><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps } })}</script></body></html>`;

const organizerPage = (events) => nextData({ locale: "en-US", upcomingEvents: events });

function eventPage({ summary, isSeries = false, start, end, ageRestriction = "under_14_with_guardian", status = "live" }) {
  return nextData({
    context: {
      basicInfo: {
        summary,
        status,
        isSeries,
        startDate: { timezone: "America/Los_Angeles", local: start },
        endDate: { timezone: "America/Los_Angeles", local: end },
      },
      goodToKnow: { highlights: { ageRestriction, parking: "free", locationType: "in_person" } },
    },
  });
}

const HOLIDAY_PAGE = eventPage({
  summary: "Join the Environmental Volunteers for a fun exploration of the Baylands. Guided walks and nature crafts will help celebrate the season.",
  start: "2026-12-05T10:00:00",
  end: "2026-12-05T14:00:00",
});

// A series page describes the whole run: its start is the first walk in July
// and its end is the last walk of the series, not this occurrence's end.
const FOOTHILLS_SERIES_PAGE = eventPage({
  summary: "Join the EV for a fun exploration of local open space, led by our environmental educators. Intended for all ages 6 and up.",
  isSeries: true,
  status: "started",
  start: "2026-07-18T11:00:00",
  end: "2026-12-12T12:30:00",
});

async function runWith(pages, options = {}) {
  const original = globalThis.fetch;
  const requested = [];
  globalThis.fetch = async (url) => {
    requested.push(String(url));
    const body = pages[String(url)];
    return body === undefined
      ? new Response("Not found", { status: 404 })
      : new Response(body, { status: 200, headers: { "content-type": "text/html" } });
  };
  try {
    const events = await fetchEnvironmentalVolunteersEvents({ today: "2026-12-01", wait: async () => {}, ...options });
    return { events, requested };
  } finally {
    globalThis.fetch = original;
  }
}

test("the adapter is registered as its own optional source", () => {
  const source = eventSourceDefinitions().find((item) => item.id === "fetchEnvironmentalVolunteersEvents");
  assert.ok(source);
  assert.equal(source.label, "Environmental Volunteers");
  assert.equal(source.critical, false);
});

test("the December 5 holiday program publishes with its page's end time, age rule and street address", async () => {
  const { events, requested } = await runWith({
    [ORGANIZER_URL]: organizerPage([listing()]),
    [HOLIDAY_URL]: HOLIDAY_PAGE,
  });

  assert.deepEqual(requested, [ORGANIZER_URL, HOLIDAY_URL]);
  assert.equal(events.length, 1);
  const [event] = events;
  assert.equal(event.title, "Holiday Hikes & Hands-on Fun with Environmental Volunteers");
  assert.equal(event.date, "2026-12-05");
  assert.equal(event.time, "10:00 AM");
  assert.equal(event.endTime, "2:00 PM");
  assert.equal(event.venue, "EcoCenter");
  // The first address line is the organizer's own name, not a street.
  assert.equal(event.address, "2560 Embarcadero Road, Palo Alto, CA 94303");
  assert.equal(event.city, "palo-alto");
  assert.equal(event.category, "outdoor");
  assert.equal(event.cost, "free");
  assert.equal(event.kidFriendly, true);
  assert.equal(event.attendanceNote, "Children under 14 must come with a parent or guardian.");
  assert.match(event.description, /^Join the Environmental Volunteers for a fun exploration of the Baylands\./);
  assert.equal(event.url, HOLIDAY_URL);
  assert.equal(event.source, "Environmental Volunteers");
});

test("an EcoCenter board game meetup stays under community even near the nature trails", async () => {
  const url = "https://www.eventbrite.com/e/board-games-in-the-baylands-registration-2006420639143";
  const { events } = await runWith({
    [ORGANIZER_URL]: organizerPage([listing({
      id: "2006420639143",
      eventbrite_event_id: "2006420639143",
      name: "Board Games in the Baylands",
      url,
      start_date: "2027-01-30",
      start_time: "14:00:00",
      end_date: "2027-01-30",
    })]),
    [url]: eventPage({
      summary: "Play board games at the EcoCenter in the Palo Alto Baylands Nature Preserve.",
      start: "2027-01-30T14:00:00",
      end: "2027-01-30T17:00:00",
      ageRestriction: "all_ages",
    }),
  });

  assert.equal(events.length, 1);
  assert.equal(events[0].category, "community");
  assert.equal(events[0].cost, "free");
  assert.equal(events[0].kidFriendly, true);
});

test("the listing's walk times and drop-in hours reach the card", async () => {
  const { events } = await runWith({
    [ORGANIZER_URL]: organizerPage([listing()]),
    [HOLIDAY_URL]: HOLIDAY_PAGE,
  });
  const corrected = applyVerifiedEventFacts(events[0]);
  assert.equal(
    corrected.attendanceNote,
    "Children under 14 must come with a parent or guardian. "
      + "Guided nature walks start at 10:30 AM, 11:30 AM and 1 PM. Space is limited, so sign up ahead. "
      + "Nature crafts are drop-in from 10 AM to 2 PM.",
  );
  // The correction is pinned to that date and listing.
  assert.equal(applyVerifiedEventFacts({ ...events[0], date: "2026-12-12" }).attendanceNote, events[0].attendanceNote);
});

test("a series walk takes its date and clock from the organizer list, never the run's span", async () => {
  const { events } = await runWith({
    [ORGANIZER_URL]: organizerPage([
      listing({
        id: "1988640037886",
        eventbrite_event_id: "1988640037886",
        name: "Family Nature Walks at Foothills Nature Preserve (2026/2027)",
        url: FOOTHILLS_URL,
        start_date: "2026-12-12",
        start_time: "11:00:00",
        end_date: "2026-12-12",
        end_time: "11:00:00",
        primary_venue: foothills,
      }),
    ]),
    [FOOTHILLS_URL]: FOOTHILLS_SERIES_PAGE,
  });

  assert.equal(events.length, 1);
  const [walk] = events;
  assert.equal(walk.title, "Family Nature Walks at Foothills Nature Preserve");
  assert.equal(walk.date, "2026-12-12");
  assert.equal(walk.time, "11:00 AM");
  // The series page's 12:30 PM is the end of the whole run. Publishing it
  // would claim an end time for this walk that no source gives.
  assert.equal(walk.endTime, null);
  const published = rehomeScrapedEvent(walk);
  assert.equal(published.city, "palo-alto");
  assert.equal(published.address, "11799 Page Mill Road, Los Altos Hills, CA 94022");
  assert.equal(walk.kidFriendly, true);

  const verified = applyVerifiedEventFacts({
    ...published,
    attendanceNote: walk.attendanceNote
      + " Register to reserve a spot and meet at the Boronda Lake dock."
      + " The walk is free. Preserve entry costs $6 per standard passenger vehicle.",
  });
  assert.equal(verified.registration, "required");
  assert.equal(verified.attendanceStatus, "needs-confirmation");
  assert.equal(
    verified.attendanceNote,
    "Children under 14 must come with a parent or guardian. Palo Alto has closed the Boronda Lake T-dock. "
      + "Confirm the meeting point with Environmental Volunteers when you register. "
      + "The walk is free. Preserve entry costs $6 per standard passenger vehicle.",
  );
  assert.equal(applyVerifiedEventFacts(verified).attendanceNote, verified.attendanceNote);

  const january = { ...published, date: "2027-01-09" };
  const nextWalk = applyVerifiedEventFacts(january);
  assert.equal(nextWalk.registration, "required");
  assert.equal(nextWalk.attendanceStatus, "needs-confirmation");
  assert.equal(nextWalk.endTime, null);
  assert.match(nextWalk.attendanceNote, /under 14.*adult.*waiver.*T-dock.*Confirm the meeting point.*\$6/);
  assert.deepEqual(applyVerifiedEventFacts(nextWalk), nextWalk);
  assert.equal(applyVerifiedEventFacts({ ...january, registration: "full" }).registration, "full");
  const other = { ...january, date: "2027-02-13" };
  assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("an unavailable event page keeps the organizer's facts without inventing the rest", async () => {
  const { events, requested } = await runWith({
    [ORGANIZER_URL]: organizerPage([
      listing({ name: "2027 King Tides Walk at the Baylands", start_date: "2027-01-23", start_time: "11:30:00" }),
    ]),
  });

  assert.equal(requested.length, 2, "one organizer read and one event-page attempt, no retry loop");
  assert.equal(events.length, 1);
  const [walk] = events;
  assert.equal(walk.title, "King Tides Walk at the Baylands");
  assert.equal(walk.date, "2027-01-23");
  assert.equal(walk.time, "11:30 AM");
  assert.equal(walk.endTime, null);
  assert.equal(walk.attendanceNote, undefined);
  assert.equal(walk.cost, "free");
  assert.match(walk.description, /Environmental Volunteers nature program/);
  // Without the page's age rule, kid-friendliness falls back to the words in
  // the title, and this one has none.
  assert.equal(walk.kidFriendly, false);
});

test("cancelled, past, out-of-coverage and non-Pacific listings drop without an event-page read", async () => {
  const { events, requested } = await runWith({
    [ORGANIZER_URL]: organizerPage([
      listing({ id: "1", eventbrite_event_id: "1", is_cancelled: true }),
      listing({ id: "2", eventbrite_event_id: "2", start_date: "2026-11-30" }),
      listing({
        id: "3",
        eventbrite_event_id: "3",
        primary_venue: { ...ecoCenter, address: { ...ecoCenter.address, city: "San Francisco" } },
      }),
      listing({ id: "4", eventbrite_event_id: "4", timezone: "America/New_York" }),
    ]),
  });
  assert.deepEqual(events, []);
  assert.deepEqual(requested, [ORGANIZER_URL]);
});

test("an event page that reports the listing cancelled drops it", async () => {
  const { events } = await runWith({
    [ORGANIZER_URL]: organizerPage([listing()]),
    [HOLIDAY_URL]: eventPage({ summary: "x", start: "2026-12-05T10:00:00", end: "2026-12-05T14:00:00", status: "canceled" }),
  });
  assert.deepEqual(events, []);
});

test("an organizer page without its embedded list fails instead of reporting an empty season", async () => {
  // STRICT_EVENT_REFRESH is off in tests, so the throw surfaces as []. In
  // strict mode it reaches source health as an error.
  const { events, requested } = await runWith({ [ORGANIZER_URL]: "<html><body>Maintenance</body></html>" });
  assert.deepEqual(events, []);
  assert.deepEqual(requested, [ORGANIZER_URL]);
});

test("event pages yield their summary, series flag, clocks and age rule", () => {
  assert.deepEqual(parseEventbriteEventPage(HOLIDAY_PAGE), {
    summary: "Join the Environmental Volunteers for a fun exploration of the Baylands. Guided walks and nature crafts will help celebrate the season.",
    status: "live",
    isSeries: false,
    startLocal: "2026-12-05T10:00:00",
    endLocal: "2026-12-05T14:00:00",
    timezone: "America/Los_Angeles",
    ageRestriction: "under_14_with_guardian",
  });
  assert.equal(parseEventbriteEventPage(FOOTHILLS_SERIES_PAGE).isSeries, true);
  assert.equal(parseEventbriteEventPage("<html></html>"), null);
  assert.equal(parseEventbriteEventPage('<script id="__NEXT_DATA__" type="application/json">{oops</script>'), null);
  assert.equal(parseEventbriteEventPage(nextData({ context: {} })), null);
});

test("Eventbrite age rules decide who can come", () => {
  assert.deepEqual(eventbriteAgeRule("under_14_with_guardian"), {
    kidFriendly: true,
    attendanceNote: "Children under 14 must come with a parent or guardian.",
  });
  assert.deepEqual(eventbriteAgeRule("all_ages"), { kidFriendly: true, attendanceNote: null });
  assert.deepEqual(eventbriteAgeRule("21_plus"), { kidFriendly: false, attendanceNote: "Ages 21 and up." });
  assert.deepEqual(eventbriteAgeRule("over_18"), { kidFriendly: false, attendanceNote: "Ages 18 and up." });
  assert.deepEqual(eventbriteAgeRule(""), { kidFriendly: null, attendanceNote: null });
  assert.deepEqual(eventbriteAgeRule("something_new"), { kidFriendly: null, attendanceNote: null });
});
