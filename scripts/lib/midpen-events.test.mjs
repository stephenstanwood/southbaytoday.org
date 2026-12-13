import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { audienceLabelsInviteKids, classifyAudienceAge } from "../../src/lib/south-bay/audienceAge.mjs";
import { isRegistrationClosedForDay } from "../../src/lib/south-bay/eventFilters.mjs";
import { isEventPublishable } from "../../src/lib/south-bay/eventOccurrence.mjs";

import {
  MIDPEN_PRESERVE_CITY,
  closeExpiredMidpenRegistration,
  midpenClockTime,
  midpenDetailConfirmsEvent,
  midpenIsoDate,
  midpenPreserveCity,
  midpenText,
  midpenTrailhead,
  parseMidpenDetail,
  parseMidpenListPage,
  parseMidpenVolunteerAvailability,
  recheckMidpenEvent,
  midpenVolunteerRegistration,
  midpenVolunteerUrl,
} from "./midpen-events.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
// Trimmed from the live https://www.openspace.org/get-involved/events-activities
// response, 2026-09-04: one volunteer project, one guided activity, one Board
// meeting row.
const LIST = readFileSync(join(HERE, "fixtures", "midpen-activity-list.html"), "utf8");
const DETAIL = readFileSync(join(HERE, "fixtures", "midpen-event-detail.html"), "utf8");
const SPOTS = readFileSync(join(HERE, "fixtures", "midpen-volunteer-spots.html"), "utf8");
const VOLUNTEER_ACCESS = readFileSync(join(HERE, "fixtures", "midpen-volunteer-access.html"), "utf8");

test("volunteer details retain the actual entrance, age limit, minor rules and signup deadline", () => {
  const detail = parseMidpenDetail(VOLUNTEER_ACCESS);
  assert.equal(midpenTrailhead(detail.meetingPlace), "52P3+RH Lexington Hills, California 95033");
  assert.match(detail.attendanceNote, /^Ages 14 and older\./);
  assert.match(detail.attendanceNote, /parent\/guardian approval/);
  assert.match(detail.attendanceNote, /accompanied by a parent\/adult/);
  assert.match(detail.attendanceNote, /Register by Dec 18, 2026\./);
  assert.match(detail.attendanceNote, /Meet at gate BC01, not the main lot\./);
  assert.equal(detail.registration, "required");
  assert.doesNotMatch(detail.description, /All minors|Register by|gate BC01/);
});

test("volunteer age is source-specific, and prose alone does not establish a requirement", () => {
  assert.match(parseMidpenDetail(VOLUNTEER_ACCESS.replace("14 and older", "16 and older")).attendanceNote, /^Ages 16 and older\./);
  const prose = "<p>Volunteers 14 and older helped last year. Register by Dec 18, 2026 for updates.</p>";
  assert.equal(parseMidpenDetail(prose).attendanceNote, null);
  assert.equal(parseMidpenDetail(prose).meetingPlace, null);
  assert.equal(parseMidpenDetail(DETAIL).attendanceNote, null);
});

test("the published volunteer age floor classifies fresh and recovered 18+ events as adult-only", () => {
  const event = {
    title: "Bear Creek Redwoods Preserve - Fence Maintenance: Stables Area",
    source: "Midpen Open Space",
    url: "https://www.openspace.org/events/volunteer-projects/bear-creek-redwoods-preserve-fence-maintenance-stables-area",
    date: "2027-01-23",
    time: "9:30 AM",
  };
  const html = `
    <h1 class="panel-title">${event.title}</h1>
    <section class="address-time">
      <table><tr><td class="text">Happens On Jan 23, 2027</td></tr></table>
      <p>9:30 a.m. - 2:00 p.m.</p>
    </section>
    <table><tr class="requirement"><td class="text">18 and older</td></tr></table>`;

  const fresh = { ...event, ...parseMidpenDetail(html) };
  const recovered = recheckMidpenEvent(html, event, "2027-01-22");
  for (const listing of [fresh, recovered]) {
    assert.deepEqual(listing.sourceAudiences, ["Adults, ages 18+"]);
    assert.equal(classifyAudienceAge(listing), "adult");
    assert.equal(audienceLabelsInviteKids(listing.sourceAudiences), false);
  }

  const relaxed = recheckMidpenEvent(html.replace("18 and older", "14 and older"), recovered, "2027-01-22");
  assert.equal(relaxed.attendanceNote, "Ages 14 and older.");
  assert.equal(classifyAudienceAge(relaxed), "all");
});

test("volunteer capacity uses the live count, never the conditional waitlist instructions", () => {
  const boilerplate = "<p>If there are 0 spots available, click the WAITLIST button.</p>";
  assert.equal(parseMidpenVolunteerAvailability(boilerplate), null);
  assert.equal(parseMidpenVolunteerAvailability(boilerplate + SPOTS), "required");
  assert.equal(parseMidpenVolunteerAvailability(boilerplate + SPOTS.replace("3 open spots", "0 open spots")), "full");
  assert.equal(parseMidpenDetail(SPOTS).registration, "required");
  assert.equal(midpenVolunteerRegistration({}, {}), "required");
  assert.equal(midpenVolunteerRegistration({}, { registration: "full" }), "full");
  assert.equal(midpenVolunteerRegistration({ registration: "required" }, { registration: "full" }), "required");
});

test("a closed volunteer action takes precedence over unused spots and the posted deadline", () => {
  const action = '<div class="panel-actions inline-block"><div class="actions"><a class="action action-danger"> Closed </a></div></div>';
  const requirements = '<tr class="requirement"><td class="text">14 and older</td></tr>'
    + '<tr class="requirement"><td class="text">Register by Dec 12, 2026</td></tr>';
  const html = requirements + SPOTS.replace("3 open spots", "4 open spots");
  const detail = parseMidpenDetail(action + html);
  assert.equal(detail.registration, "closed");
  assert.equal(detail.attendanceNote, "Ages 14 and older.");
  assert.equal(midpenVolunteerRegistration(detail, { registration: "full" }), "closed");
  assert.equal(midpenVolunteerRegistration({}, detail), "closed");
  assert.equal(midpenVolunteerRegistration(parseMidpenDetail(html), detail), "required");
  assert.match(parseMidpenDetail(html).attendanceNote, /Register by Dec 12/);
  for (const unrelated of ["<p>Closed</p>", "<script>" + action + "</script>", "<!--" + action + "-->"]) {
    assert.equal(parseMidpenVolunteerAvailability(unrelated + html), "required");
  }
});

test("Midpen recheck recognizes only first-party volunteer occurrence URLs", () => {
  const url = "https://www.openspace.org/events/volunteer-projects/habitat-restoration-thistle-removal-25";
  assert.equal(midpenVolunteerUrl({ url }), url);
  assert.ok(midpenVolunteerUrl({ url: "https://volunteer.openspace.org/need/detail/?need_id=1294116" }));
  assert.equal(midpenVolunteerUrl({ url: url.replace("volunteer-projects", "guided-activities") }), null);
  assert.equal(midpenVolunteerUrl({ url: url.replace("www.openspace.org", "example.com") }), null);
});

test("volunteer description uses the activity introduction before a longer waiver", () => {
  const intro = "Join Midpen staff to remove invasive <a href='/plants'>thistle</a> and help restore native habitat with other volunteers.";
  const detail = parseMidpenDetail(`<h2>Description</h2><p>${intro}</p><h3>Project Details</h3><p>All minors ${"must obtain approval. ".repeat(25)}</p>${SPOTS}`);
  assert.equal(detail.description, midpenText(intro));
});
// "History on Two Wheels" — the page whose turn-by-turn directions run longer
// than its write-up, which shipped as the event description on the first live
// run before the DIRECTIONS filter existed.
const DETAIL_LONG_DIRECTIONS = readFileSync(
  join(HERE, "fixtures", "midpen-event-detail-directions.html"),
  "utf8",
);

test("midpenClockTime normalizes both punctuations the same table uses", () => {
  assert.equal(midpenClockTime("9:00 a.m."), "9:00 AM");
  assert.equal(midpenClockTime("6:00 pm"), "6:00 PM");
  assert.equal(midpenClockTime("12:00 pm"), "12:00 PM");
  assert.equal(midpenClockTime("9 a.m."), "9:00 AM");
  assert.equal(midpenClockTime(""), null);
  assert.equal(midpenClockTime("all day"), null);
  // Out-of-range values are rejected rather than wrapped into a wrong hour.
  assert.equal(midpenClockTime("13:00 pm"), null);
  assert.equal(midpenClockTime("9:75 am"), null);
});

test("midpenIsoDate accepts abbreviated and full month names", () => {
  assert.equal(midpenIsoDate("Saturday, Sep 12, 2026"), "2026-09-12");
  assert.equal(midpenIsoDate("Sunday, September 6, 2026"), "2026-09-06");
  assert.equal(midpenIsoDate("Tuesday, Sept. 8, 2026"), "2026-09-08");
  assert.equal(midpenIsoDate("no date here"), null);
});

test("preserve map covers only Santa Clara County, keyed on the district's own directions", () => {
  // Sierra Azul reads as a Los Gatos preserve but its public trailhead is the
  // Mt. Umunhum summit lot off Hwy 85 at Camden Ave, which is San Jose.
  assert.equal(midpenPreserveCity("Sierra Azul Preserve"), "san-jose");
  assert.equal(midpenPreserveCity("Fremont Older Preserve"), "cupertino");
  assert.equal(midpenPreserveCity("Bear Creek Redwoods Preserve"), "los-gatos");
  // San Mateo County and the straddling Skyline preserves stay out.
  assert.equal(midpenPreserveCity("Windy Hill Preserve"), null);
  assert.equal(midpenPreserveCity("El Corte de Madera Creek Preserve"), null);
  assert.equal(midpenPreserveCity("Skyline Ridge Preserve"), null);
  assert.equal(midpenPreserveCity(""), null);
  assert.equal(midpenPreserveCity(undefined), null);
  // Every mapped city must be a slug the rest of the pipeline knows.
  const CITIES = new Set([
    "san-jose", "palo-alto", "mountain-view", "los-gatos", "saratoga",
    "cupertino", "los-altos", "santa-clara", "milpitas", "campbell",
    "sunnyvale", "santa-cruz", "monte-sereno",
  ]);
  for (const city of Object.values(MIDPEN_PRESERVE_CITY)) {
    assert.ok(CITIES.has(city), `unknown city slug: ${city}`);
  }
});

test("parseMidpenListPage reads columns by class and drops Board meetings", () => {
  const rows = parseMidpenListPage(LIST);
  // The fixture holds three rows; the Meeting one belongs to the civic
  // pipeline, not the events corpus.
  assert.equal(rows.length, 2);
  assert.ok(!rows.some((row) => row.type === "Meeting"));

  for (const row of rows) {
    assert.match(row.path, /^\/events\//);
    assert.match(row.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(row.title.length > 0);
    assert.ok(row.preserve.length > 0);
  }

  const guided = rows.find((row) => row.type === "Guided Activity");
  assert.ok(guided, "guided activity row parsed");
  assert.equal(typeof guided.time, "string");
  // Miles is a real number or null — never the empty cell string.
  for (const row of rows) {
    assert.ok(row.miles === null || /^\d+(\.\d+)?$/.test(row.miles));
  }
});

test("parseMidpenListPage tolerates junk without throwing", () => {
  assert.deepEqual(parseMidpenListPage(""), []);
  assert.deepEqual(parseMidpenListPage("<table><tr><td>nope</td></tr></table>"), []);
  assert.deepEqual(parseMidpenListPage(undefined), []);
});

test("parseMidpenDetail pulls the write-up, trailhead and end time", () => {
  const detail = parseMidpenDetail(DETAIL);
  assert.match(detail.description, /San Andreas Fault/);
  // The footer boilerplate is longer than some write-ups; it must not win.
  assert.doesNotMatch(detail.description, /^To ensure your experience/);
  assert.match(detail.meetingPlace, /^Meet at Los Trancos Parking Area/);
  assert.doesNotMatch(detail.meetingPlace, /Link to Google Map/);
  assert.equal(detail.startTime, "9:30 AM");
  assert.equal(detail.endTime, "12:30 PM");
});

test("guided activity detail preserves a required reservation", () => {
  const html = DETAIL.replace("</body>", "<p>Reservations are required and open two weeks before the activity.</p></body>");
  assert.equal(parseMidpenDetail(html).registration, "required");
  assert.equal(parseMidpenDetail(DETAIL).registration, null);
});

test("Midpen's guided reservations close at the published Pacific cutoff, including on retained listings", () => {
  // https://www.openspace.org/events/guided-activities/wonders-cherry-springs-23
  const detail = parseMidpenDetail(`
    <div class="event-page__event-date--start">Saturday, December 12, 2026</div>
    <p>Reservations are required and will be accepted on or after November 28 at
    12:00 p.m. (Noon) and close December 11 at 2:00 p.m.</p>`);
  const event = { ...detail, source: "Midpen Open Space" };
  const cutoff = Date.parse("2026-12-11T14:00:00-08:00");
  assert.equal(closeExpiredMidpenRegistration(event, cutoff - 1), event);
  const closed = closeExpiredMidpenRegistration(event, cutoff);
  assert.equal(closed.registration, "closed");
  assert.equal(closed.attendanceNote, "Reservations closed December 11 at 2 PM PT.");
  assert.equal(closed.registrationClosesBy, "2026-12-11T22:00:00.000Z");
  assert.equal(closeExpiredMidpenRegistration(closed, cutoff + 1), closed);
  for (const change of [{ registration: "full" }, { registrationClosesBy: null },
    { registrationClosesBy: "TBA" }, { source: "Another organizer" }]) {
    const other = { ...event, ...change };
    assert.equal(closeExpiredMidpenRegistration(other, cutoff), other);
  }
});

test("guided registration uses the published closing clock and keeps it on a recheck", () => {
  const html = `
    <h1 class="card__title">Full Moon on Black Mountain</h1>
    <div class="event-page__event-date--start">Tuesday, November 24, 2026</div>
    <p>3:00 pm - 7:30 pm</p>
    <p>Reservations are required and will be accepted on or after November 10 at
    12:00 p.m. (Noon) and close November 23 at 2:00 p.m.</p>`;
  const event = {
    title: "Full Moon on Black Mountain", source: "Midpen Open Space",
    date: "2026-11-24", time: "3:00 PM",
  };

  const refreshed = recheckMidpenEvent(html, event, "2026-11-23");
  assert.equal(refreshed.registration, "required");
  assert.equal(refreshed.registrationClosesBy, "2026-11-23T22:00:00.000Z");
  assert.equal(refreshed.attendanceNote, "Reservations close November 23 at 2 PM PT.");
  assert.equal(isRegistrationClosedForDay(refreshed, "2026-11-23"), false);
  assert.equal(isRegistrationClosedForDay(refreshed), true);

  const nextYear = html.replace("Tuesday, November 24, 2026", "Friday, January 1, 2027")
    .replace("close November 23", "close December 31");
  assert.equal(parseMidpenDetail(nextYear).registrationClosesBy, "2026-12-31T22:00:00.000Z");
  assert.equal(parseMidpenDetail(html.replace("close November 23", "close November 25")).registrationClosesBy, null);
  assert.equal(parseMidpenDetail(html.replace("close November 23", "close November 31")).registrationClosesBy, null);

  const undated = html.replace(" and close November 23 at 2:00 p.m.", "");
  const updated = recheckMidpenEvent(undated, refreshed, "2026-11-23");
  assert.equal(updated.registration, "required");
  assert.equal(updated.registrationClosesBy, null);
  assert.equal(updated.attendanceNote, null);
});

test("the organizer's canceled project heading overrides a stale calendar listing", () => {
  const prior = {
    id: "midpen-ab148fc7be0d9c6e",
    source: "Midpen Open Space",
    title: "Sierra Azul Preserve - Trail Maintenance: Mt. Umunhum Trail (Pt. 6)",
    date: "2026-11-19",
    time: "9:30 AM",
    venue: "Sierra Azul Preserve",
  };
  const calendar = `<section class="address-time"><td class="text">Happens On Nov 19, 2026</td>9:30 a.m. - 2:00 p.m.</section>`;
  const body = `${calendar}<p>Check your email in case the project is canceled.</p>`;
  const active = `<h1 class="panel-title">${prior.title}</h1>${body}`;
  const canceled = `<h1 class="panel-title mt-0">CANCELED - ${prior.title}</h1>${body}`;
  assert.equal(parseMidpenDetail(active).inactive, false);
  assert.equal(parseMidpenDetail(canceled).inactive, true);
  assert.equal(midpenDetailConfirmsEvent(active, prior, "2026-11-18"), true);
  assert.equal(midpenDetailConfirmsEvent(canceled, prior, "2026-11-18"), false);
  assert.equal(isEventPublishable(prior), false);
  assert.equal(isEventPublishable({ ...prior, id: "midpen-other", title: prior.title.replace("6", "7") }), true);
});

test("a missing listing row survives only when its own detail page confirms the same future occurrence", () => {
  const prior = {
    source: "Midpen Open Space",
    title: "Earthquake Country",
    date: "2026-09-06",
    time: "9:30 AM",
  };
  assert.equal(midpenDetailConfirmsEvent(DETAIL, prior, "2026-09-04"), true);
  assert.equal(midpenDetailConfirmsEvent(DETAIL, { ...prior, title: "Different hike" }, "2026-09-04"), false);
  assert.equal(midpenDetailConfirmsEvent(DETAIL, { ...prior, date: "2026-09-07" }, "2026-09-04"), false);
  assert.equal(midpenDetailConfirmsEvent(DETAIL, { ...prior, time: "10:30 AM" }, "2026-09-04"), false);
  assert.equal(midpenDetailConfirmsEvent(DETAIL, prior, "2026-09-07"), false);
  assert.equal(midpenDetailConfirmsEvent("<html>Unavailable</html>", prior, "2026-09-04"), false);
});

test("parseMidpenDetail returns nulls rather than throwing on an empty page", () => {
  const detail = parseMidpenDetail("<html><body></body></html>");
  assert.equal(detail.description, null);
  assert.equal(detail.meetingPlace, null);
  assert.equal(detail.endTime, null);
});

test("midpenText decodes the entities the district's titles actually carry", () => {
  assert.equal(midpenText("St. Joseph&#039;s Hill Preserve"), "St. Joseph's Hill Preserve");
  assert.equal(midpenText("<div> Guided  Activity </div>"), "Guided Activity");
});

test("parseMidpenDetail never returns driving directions as the description", () => {
  const detail = parseMidpenDetail(DETAIL_LONG_DIRECTIONS);
  assert.match(detail.description, /mountain bike/);
  assert.doesNotMatch(detail.description, /Exit Highway 85/);
  assert.doesNotMatch(detail.description, /turn (left|right)/i);
  assert.doesNotMatch(detail.description, /Prospect Parking Area/);
  // The directions are still available where they belong.
  assert.match(detail.meetingPlace, /Prospect Road in Cupertino/);
});

test("midpenTrailhead keeps the meeting point and drops the route", () => {
  assert.equal(
    midpenTrailhead("Meet at the Prospect Parking Area on Prospect Road in Cupertino. Exit Highway 85 at De Anza Boulevard."),
    "Prospect Parking Area on Prospect Road in Cupertino",
  );
  // "Mt." must not be read as a sentence end.
  assert.equal(
    midpenTrailhead("Meet at the Mt. Umunhum Summit Parking Area at the top of Mt. Umunhum Road. Exit Highway 85 at Camden Avenue."),
    "Mt. Umunhum Summit Parking Area at the top of Mt. Umunhum Road",
  );
  // A parenthetical that helps a reader find the right lot is preserved.
  assert.match(
    midpenTrailhead("Meet at Los Trancos Parking Area on Page Mill Road (across from Monte Bello Preserve), 7 miles west of I-280. Those traveling from I-280 on Page Mill Rd. should allow 35 minutes."),
    /^Los Trancos Parking Area on Page Mill Road \(across from Monte Bello Preserve\)/,
  );
  assert.doesNotMatch(
    midpenTrailhead("Meet at Los Trancos Parking Area on Page Mill Road. Those traveling from I-280 on Page Mill Rd. should allow 35 minutes."),
    /Those traveling/,
  );
  // A single-sentence block survives whole.
  assert.match(
    midpenTrailhead("Meet at Caltran's Saratoga Gap Vista Point Parking Area on the southeast corner of the Skyline Boulevard (Highway 35) and Highway 9 intersection."),
    /^Caltran's Saratoga Gap Vista Point Parking Area/,
  );
  assert.equal(midpenTrailhead(""), null);
  assert.equal(midpenTrailhead(null), null);
});

test("Midpen uses Rancho San Antonio's named parking lot and retains the meeting instructions", () => {
  const directions = "Meet near the restroom at the bottom of the hill in the preserve parking lot farthest to the right. Turn onto Cristo Rey Drive and follow the road to <a href='https://goo.gl/maps/XNTnA8ExXQ5vWBos8'>Lot 6</a>.";
  const html = `<h2>Where to Meet</h2><p>${directions}</p><p>Link to Google Map</p>`;
  const detail = parseMidpenDetail(html);
  assert.equal(midpenTrailhead(detail.meetingPlace), "Lot 6, Cristo Rey Drive");
  assert.equal(detail.attendanceNote, "Meet by the restroom in Lot 6.");

  const differentLot = parseMidpenDetail(html.replace("Lot 6", "Lot 4"));
  assert.equal(
    midpenTrailhead(differentLot.meetingPlace),
    "Meet near the restroom at the bottom of the hill in the preserve parking lot farthest to the right",
  );
  assert.equal(differentLot.attendanceNote, null);
});

test("midpenTrailhead distinguishes meeting points from highway directions", () => {
  const route = "From southbound Highway 17, take the Bear Creek Road exit and go north to Alma Bridge Road.";
  assert.equal(
    midpenTrailhead(`${route} Follow Alma Bridge Rd. over the dam. Turn left into the unpaved roadside parking area at the Jones Trailhead.`),
    "Jones Trailhead, Alma Bridge Road",
  );
  assert.equal(
    midpenTrailhead(`Meet at the county boat launch parking lot next to the Lexington Reservoir Dam. ${route} Turn right into the lot.`),
    "county boat launch parking lot next to the Lexington Reservoir Dam",
  );
  assert.equal(
    midpenTrailhead("Meet at the Bald Mountain Parking Area on Mt. Umunhum Rd. Exit Highway 85 at Camden Avenue."),
    "Bald Mountain Parking Area on Mt. Umunhum Rd.",
  );
});
