// San Jose Theaters — the four city-owned downtown houses (California Theatre,
// San Jose Civic, Center for the Performing Arts, Montgomery Theater).
//
// sanjosetheaters.org folded into Visit San Jose in September 2026: the root
// now 301s to https://www.sanjose.org/theaters, and the All-in-One Event
// Calendar iCal export the adapter used to read answers HTTP 200 with that
// ~166 KB HTML landing page. parseIcalEvents found no VEVENT blocks in it, the
// adapter reported a healthy empty season, and the per-source regression guard
// (correctly) blocked the whole 2026-09-22 refresh because 59 still-upcoming
// shows had vanished.
//
// The new home is first-party — Team San Jose operates both the venues and
// sanjose.org. Its theaters page is an AngularJS app that GETs the public
// `/event-listings` JSON (every Visit San Jose event, ~180 rows) and keeps the
// rows flagged `field_team_san_jose_theater: "On"` or held at one of the four
// houses. The listing has dates but no clock times, so each show's own detail
// page supplies them: a structured "When" block for single-night bookings, and
// the presenter's per-performance list ("Sat., October 10, 2026 @ 2pm, 7:30pm")
// for runs. robots.txt is stock Drupal and allows both paths; nothing is behind
// a bot challenge.
//
// Everything here fails loudly. A body that is not the JSON listing, a listing
// with no theater rows, or a run of broken detail pages throws, so the refresh
// records a source error (tolerated and reported) instead of an empty success
// the regression guard cannot tell apart from "nothing on".

import { isEventExplicitlyInactive } from "../../src/lib/south-bay/eventOccurrence.mjs";
import { stripHtml } from "./event-html.mjs";

export const SAN_JOSE_THEATERS_ORIGIN = "https://www.sanjose.org";
export const SAN_JOSE_THEATERS_LISTINGS_URL = `${SAN_JOSE_THEATERS_ORIGIN}/event-listings`;
export const SAN_JOSE_THEATERS_PAGE_URL = `${SAN_JOSE_THEATERS_ORIGIN}/theaters`;

// Canonical street addresses. Detail pages carry per-listing address fields
// that are not reliable: a California Theatre listing gives an office park on
// Paragon Dr., and presenter-owned listings give "Symphony San Jose, P.O. Box
// 790". The venue is resolved first, then the address comes from here.
export const SAN_JOSE_THEATER_ADDRESSES = Object.freeze({
  "California Theatre": "345 South 1st Street, San Jose, CA 95113",
  "San Jose Civic": "135 West San Carlos Street, San Jose, CA 95113",
  "Center for the Performing Arts": "255 South Almaden Boulevard, San Jose, CA 95113",
  "Montgomery Theater": "271 South Market Street, San Jose, CA 95113",
});

// Visit San Jose's former page now redirects to the shorter listing, whose
// Where block says California Theatre. Symphony San Jose names the Center for
// these three starts. Its venue page confirms the street in our address table:
// https://www.symphonysanjose.org/explore/our-venues/center-for-the-performing-arts/
const NEW_HOPE_LISTING = `${SAN_JOSE_THEATERS_ORIGIN}/theaters/events/star-wars-new-hope-concert`;
const NEW_HOPE_PROGRAM = Object.freeze({
  listingUrl: NEW_HOPE_LISTING,
  url: "https://www.symphonysanjose.org/attend/2026-2027-season/concerts/star-wars-a-new-hope/",
  venue: "Center for the Performing Arts",
  checkedAt: "2026-12-14T13:48:00.000Z",
});

function isNewHopeListing(item) {
  if (!/\bStar Wars:\s*A New Hope\b/i.test(item.title)) return false;
  const { start, end } = listingDateRange(item);
  return start >= "2027-04-10" && end <= "2027-04-11"
    && [NEW_HOPE_LISTING, `${NEW_HOPE_LISTING}-symphony-san-jose`].includes(listingUrl(item));
}

// Only annotate clocks still present in the source. A reschedule or a move
// to a third house cannot inherit the orchestra's earlier verification.
export function verifiedNewHopePerformance(item, venue, date, time) {
  if (!isNewHopeListing(item) || !["California Theatre", NEW_HOPE_PROGRAM.venue].includes(venue)) return null;
  if (date === "2027-04-10" && ["2:30 PM", "7:30 PM"].includes(time)) return NEW_HOPE_PROGRAM;
  if (date === "2027-04-11" && time === "2:30 PM") return NEW_HOPE_PROGRAM;
  return null;
}

// The venue uses one description for the four-night run. The presenter
// publishes a separate program and start time for each performance.
export const VALLEY_CHRISTIAN_CHRISTMAS = Object.freeze({
  venueUrl: "https://www.sanjose.org/theaters/events/christmas-california",
  programUrl: "https://www.vcs.net/community/news-events/post-details/~board/conservatory/post/christmas-at-the-california-2026",
  checkedAt: "2026-11-23T21:18:26.000Z",
});

// A timeout can only retain a corrected show if the current index still
// advertises that exact start. Both Saturday performances share one date.
export function theaterListingMatcher(item) {
  if (isNewHopeListing(item)) {
    const starts = parsePerformanceLines(item.field_event_description, listingDateRange(item))
      .filter(({ date, time }) => verifiedNewHopePerformance(item, item.venue, date, time));
    return event => event.url === NEW_HOPE_PROGRAM.url && event.venue === NEW_HOPE_PROGRAM.venue
      && starts.some(p => p.date === event.date && p.time === event.time);
  }
  const url = listingUrl(item);
  return event => event.venue === item.venue && (event.url === url
    || (url === VALLEY_CHRISTIAN_CHRISTMAS.venueUrl && event.url === VALLEY_CHRISTIAN_CHRISTMAS.programUrl));
}

const VALLEY_CHRISTIAN_CHRISTMAS_PERFORMANCES = [
  { date: "2026-12-07", time: "6:00 PM", program: "Joyfully Adore" },
  { date: "2026-12-08", time: "7:00 PM", program: "Proclaim His Glory" },
  { date: "2026-12-09", time: "6:00 PM", program: "The Promised King" },
  { date: "2026-12-10", time: "7:00 PM", program: "BEHOLD! A Conservatory Christmas Finale" },
];

export function applyValleyChristianChristmasProgram(event) {
  if (event.source !== "San Jose Theaters" || event.url !== VALLEY_CHRISTIAN_CHRISTMAS.programUrl
      || event.venue !== "California Theatre" || event.title !== "Christmas at the California"
      || isEventExplicitlyInactive(event)) return event;

  const performance = VALLEY_CHRISTIAN_CHRISTMAS_PERFORMANCES.find(({ date, time }) =>
    event.date === date && event.time === time);
  if (!performance) return event;

  return {
    ...event,
    description: `Valley Christian Schools students perform "${performance.program}" at California Theatre as part of the school's four-night Christmas concert series.`,
    blurb: `Hear Valley Christian Schools students perform "${performance.program}" at California Theatre.`,
  };
}

// Visit San Jose republished its 8 PM listing under a new URL on November 21.
// The artist and official ticket seller both list the February 6 show at 7:30 PM.
// https://www.axs.com/uk/events/1704430/wayv-tickets
const WAYV_NOTICE = "https://weverse.io/wayv/notice/41160";
const WAYV_OLD_URL = "https://www.sanjose.org/theaters/events/2026-27-wayv-concert-tour-born-way-usa";
const WAYV_REPUBLISHED_URL = `${WAYV_OLD_URL}-0`;
const WAYV_DATE = "2027-02-06";
const WAYV_VENUE = "San Jose Civic";
const WAYV_ID = "sanjosetheaters-c176ca6a57bad2e7";

export function restoreWayvConcert(events, today, { previousEvents = [] } = {}) {
  if (today > WAYV_DATE) return events;

  const isVenueListing = (event) => [WAYV_OLD_URL, WAYV_REPUBLISHED_URL].includes(event.url);
  const isWayvConcert = (event) => isVenueListing(event)
    || (event.date === WAYV_DATE && event.venue === WAYV_VENUE && /\bWay ?V\b/i.test(event.title));
  const isOldListing = (event) => isVenueListing(event)
    && event.date === WAYV_DATE && event.time === "8:00 PM" && !isEventExplicitlyInactive(event);
  // Let the theater's updated schedule or an explicit cancellation take
  // precedence if its booking returns.
  if (events.some((event) => event.source === "San Jose Theaters" && isWayvConcert(event) && !isOldListing(event))) {
    return events.filter((event) => !isOldListing(event));
  }

  const time = "7:30 PM";
  // A failed theater fetch cannot resolve the previously verified conflict.
  const venueTimeDiffers = events.some(isOldListing)
    || previousEvents.some((event) => event.id === WAYV_ID && event.date === WAYV_DATE
      && event.attendanceStatus === "needs-confirmation");
  return [...events.filter((event) => !isWayvConcert(event)), {
    id: WAYV_ID,
    title: "2026-27 WayV Concert Tour [Born This Way] In USA",
    date: WAYV_DATE,
    displayDate: "Sat, Feb 6",
    time,
    endTime: null,
    venue: WAYV_VENUE,
    address: SAN_JOSE_THEATER_ADDRESSES[WAYV_VENUE],
    city: "san-jose",
    category: "music",
    cost: "paid",
    ...(venueTimeDiffers ? {
      attendanceStatus: "needs-confirmation",
      attendanceNote: "WayV and AXS list a 7:30 PM start. Visit San Jose lists 8 PM. Confirm the showtime with AXS before going.",
    } : {}),
    description: "WayV brings the Born This Way tour to San Jose Civic.",
    url: WAYV_NOTICE,
    source: "WayV",
    occurrenceEvidence: {
      kind: "first-party-occurrence-page",
      sourceUrl: WAYV_NOTICE,
      date: WAYV_DATE,
      time,
      checkedAt: "2026-11-20T15:09:00.000Z",
    },
    kidFriendly: false,
    blurb: "See WayV perform at San Jose Civic on their Born This Way tour.",
  }];
}

const THEATER_NAMES = Object.freeze(Object.keys(SAN_JOSE_THEATER_ADDRESSES));

const THEATER_BY_STREET = [
  [/\b345\s+(?:South|S\.?)\s+(?:1st|First)\b/i, "California Theatre"],
  [/\b135\s+(?:West|W\.?)\s+San\s+Carlos\b/i, "San Jose Civic"],
  [/\b255\s+(?:(?:South|S\.?)\s+)?Almaden\b/i, "Center for the Performing Arts"],
  [/\b271\s+(?:South|S\.?)\s+Market\b/i, "Montgomery Theater"],
];

// Multi-night runs from these presenters already reach the feed from a
// dedicated source: fetchOperaSanJoseEvents reads operasj.org itself (Visit San
// Jose's copy of the Don Giovanni schedule disagreed with it on 2026-09-22),
// and Broadway San Jose engagements at the Center for the Performing Arts are
// sold and listed through Ticketmaster under different titles ("The Phantom of
// the Opera (Touring)"), which the title/venue dedup cannot match. Single-night
// bookings from either presenter are still published here, as the old
// sanjosetheaters.org calendar published them.
// No trailing \b: JavaScript's \b is ASCII-only, so it never matches after
// the "é" in "José".
const PRESENTER_OWNED_RUN = [
  /\bOpera\s+San\s+Jos[eé](?![a-z\u00C0-\u024F])/i,
  /\bBroadway\s+San\s+Jos[eé](?![a-z\u00C0-\u024F])/i,
];

const MONTHS = Object.freeze({
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
});

const MONTH_DAY_RE =
  /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s*(\d{4})\b)?/gi;

const CLOCK_RE = /\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s*m\b\.?|\bnoon\b/gi;
const CLOCK_ONLY = new RegExp(`^(?:${CLOCK_RE.source})$`, "i");

// "(doors 6:30pm)" / "Doors open at 7 PM" is not a curtain time.
const DOORS_RE = /\(?\bdoors?\b(?:\s+open)?\s*(?:at|@|:)?\s*[\d:]+\s*[ap]\.?\s*m\.?\)?/gi;

function pad(n) {
  return String(n).padStart(2, "0");
}

function isoFromParts(year, month, day) {
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year
    || probe.getUTCMonth() !== month - 1
    || probe.getUTCDate() !== day
  ) return null;
  return `${year}-${pad(month)}-${pad(day)}`;
}

function mdyToIso(value) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(value || "").trim());
  return m ? isoFromParts(Number(m[3]), Number(m[1]), Number(m[2])) : null;
}

function text(html) {
  return stripHtml(String(html || "")).replace(/\s+/g, " ").trim();
}

/** "7:30pm", "2 p.m.", "08:00 PM", "noon" → "7:30 PM"-style clock strings. */
export function parseClockTimes(value) {
  const times = [];
  for (const m of String(value || "").matchAll(CLOCK_RE)) {
    if (/^noon$/i.test(m[0])) {
      times.push("12:00 PM");
      continue;
    }
    const hour = Number(m[1]);
    const minute = m[2] === undefined ? 0 : Number(m[2]);
    if (hour < 1 || hour > 12 || minute > 59) continue;
    times.push(`${hour}:${pad(minute)} ${m[3].toUpperCase()}M`);
  }
  return [...new Set(times)];
}

/**
 * Parse the listing JSON body. Throws on anything that is not the expected
 * array — above all an HTML page served with a 200, which is exactly how the
 * old iCal export failed.
 */
export function parseTheaterListings(body) {
  const raw = String(body ?? "").replace(/^\uFEFF/, "").trimStart();
  if (!raw.startsWith("[")) {
    const title = raw.match(/<title[^>]*>([^<]*)/i)?.[1]?.trim();
    const shape = raw.startsWith("<")
      ? `an HTML page${title ? ` titled "${title}"` : ""}`
      : `a body starting ${JSON.stringify(raw.slice(0, 40))}`;
    throw new Error(`sanjose.org /event-listings returned ${shape}, not the JSON event listing`);
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    throw new Error(`sanjose.org /event-listings returned malformed JSON: ${err.message}`);
  }
  if (!Array.isArray(data)) {
    throw new Error("sanjose.org /event-listings did not return a JSON array");
  }
  const listings = data.filter(isTheaterListing);
  if (listings.length === 0) {
    throw new Error(
      `sanjose.org /event-listings returned ${data.length} listings but none at the four city theaters`,
    );
  }
  // Read this run once. A stale alias must not restore a removed showtime
  // or defeat a cancellation posted at the redirect destination.
  const aliases = listings.filter(isNewHopeListing);
  if (aliases.length > 1) {
    const current = aliases.find(item => listingUrl(item) === NEW_HOPE_LISTING) ?? aliases[0];
    return listings.filter(item => !aliases.includes(item) || item === current);
  }
  return listings;
}

/** The same test the sanjose.org/theaters page applies to the shared feed. */
export function isTheaterListing(item) {
  if (!item || typeof item !== "object") return false;
  if (typeof item.title !== "string" || typeof item.link !== "string") return false;
  if (item.field_hide_event_from_search === "On" || item.field_show_as_virtaul === "On") return false;
  return item.field_team_san_jose_theater === "On"
    || THEATER_NAMES.includes(item.venue)
    || THEATER_NAMES.includes(item.neighborhood);
}

/** First/last calendar dates a listing covers, from its explicit dates when present. */
export function listingDateRange(item) {
  const explicit = String(item?.events_date || "")
    .split("|")
    .map((part) => part.trim())
    .filter((part) => /^\d{4}-\d{2}-\d{2}$/.test(part))
    .sort();
  const start = mdyToIso(item?.start_date) || explicit[0] || null;
  const end = mdyToIso(item?.end_date) || explicit.at(-1) || start;
  return { start, end: end && start && end < start ? start : end, dates: [...new Set(explicit)] };
}

export function listingOverlapsWindow(item, { today, horizon }) {
  const { start, end } = listingDateRange(item);
  if (!start || !end) return false;
  return end >= today && start <= horizon;
}

export function isPresenterOwnedRun(item) {
  const haystack = `${item?.title || ""} | ${item?.venue || ""} | ${stripHtml(item?.categories || "")}`;
  return PRESENTER_OWNED_RUN.some((re) => re.test(haystack));
}

/** Specific booking labels outrank prose; generic stage/season tags do not. */
export function theaterCategoryFromSource({ title, categories, description = "", fallback }) {
  const tags = new Set(stripHtml(categories || "").toLowerCase().split(",").map((tag) => tag.trim()));
  if (tags.has("educational") || tags.has("lecture")) return "education";
  if (tags.has("comedy") || tags.has("dance")) return "arts";
  if (tags.has("children's musical theater (cmt)")) return "family";
  // Broadway also uses its musical tag for film-score concerts.
  if (tags.has("stage & theater: musicals") && !/\bconcert\b/i.test(title)) {
    return tags.has("kids & family") ? "family" : "arts";
  }
  // Visit San Jose shortened "The Sleeping Beauty" and dropped New Ballet
  // from the title. Check the full program for a staged ballet by that name
  // before using Music. Concerts can also mention the ballet they draw from.
  const stagedBallet = tags.has("stage & theater")
    && description.toLowerCase().includes(`${title.toLowerCase()} ballet`)
    && /\b(?:on stage|choreography|dancers)\b/i.test(description);
  if (/\bballet\b/i.test(title)
    || ((stagedBallet || /\bnutcracker\b/i.test(title)) && !/\bin concert\b/i.test(title))) return "arts";
  // The venue also uses its generic Music tag on spoken stage productions.
  if (tags.has("stage & theater") && /\bis a monologue\b/i.test(description)
    && !/\bin concert\b/i.test(title)) return "arts";
  if ([...tags].some((tag) => tag === "music" || tag.startsWith("music:"))) return "music";
  // An audience label alone does not turn a symphony concert into a family
  // category; it does resolve otherwise unclassified children's bookings.
  if (tags.has("kids & family") && fallback === "community") return "family";
  return fallback;
}

/** Why a listing is skipped before its detail page is fetched, or null. */
export function listingSkipReason(item) {
  const { start, end } = listingDateRange(item);
  if (!start) return "no listing date";
  if (start !== end && isPresenterOwnedRun(item)) return "presenter-owned run (dedicated source)";
  return null;
}

export function listingUrl(item) {
  try {
    return new URL(String(item?.link || ""), SAN_JOSE_THEATERS_ORIGIN).toString();
  } catch {
    return null;
  }
}

function sectionBetween(html, startRe, endRe) {
  const start = html.search(startRe);
  if (start < 0) return "";
  const rest = html.slice(start);
  const end = rest.slice(1).search(endRe);
  return end < 0 ? rest : rest.slice(0, end + 1);
}

// The first timed field can list multiple curtains ("6:00 PM, 9:00 PM").
// A range, a note about closing time or a separate ticket field is not a list.
function structuredShowtimes(when) {
  for (const [, html] of when.matchAll(/ticket-info">([\s\S]*?)<\/div>/gi)) {
    const value = text(html).replace(DOORS_RE, " ").trim();
    const times = parseClockTimes(value);
    if (!times.length) continue;
    const parts = value.split(/\s*(?:,|&|\band\b)\s*/i);
    return parts.every(part => CLOCK_ONLY.test(part)) ? times : times.slice(0, 1);
  }
  return [];
}

/** Read the parts of a sanjose.org event detail page the adapter needs. */
export function parseTheaterEventPage(html) {
  const page = String(html || "");
  if (!/<h3>\s*When\s*<\/h3>/i.test(page)) {
    throw new Error("detail page has no When section");
  }
  const when = sectionBetween(page, /<h3>\s*When\s*<\/h3>/i, /<h3>\s*Where\s*<\/h3>/i);
  const whenFocus = text(when.match(/section--focus">([\s\S]*?)<\/div>/i)?.[1]);
  const whenTimes = structuredShowtimes(when);

  const where = sectionBetween(page, /<h3>\s*Where\s*<\/h3>/i, /<h3>/i);
  const whereVenue = text(where.match(/section--focus">([\s\S]*?)<\/div>/i)?.[1]);
  const whereAddress = text(where.replace(/<h3>[\s\S]*?<\/h3>/i, "").replace(/section--focus">[\s\S]*?<\/div>/i, ""));

  const primary = sectionBetween(page, /class="listing-detail--primary"/i, /class="listing-detail--secondary"/i);
  const imageSrc = primary.match(/<img\b[^>]*\bsrc="([^"]+)"/i)?.[1] || "";
  let image = null;
  if (imageSrc) {
    try {
      image = new URL(imageSrc.replace(/&amp;/g, "&"), SAN_JOSE_THEATERS_ORIGIN).toString();
    } catch {
      image = null;
    }
  }

  // The first content block is the presenter's copy; the disclaimer block after
  // it ("PLEASE CONFIRM DETAILS…") is boilerplate.
  const descriptionHtml = primary.match(
    /<div class="listing-detail--content--block">([\s\S]*?)<\/div>/i,
  )?.[1] || "";

  const hasBookingLink = /<a\b[^>]*\bid=["']event-btn--booknow["'][^>]*>/i.test(when);
  return { whenFocus, whenTimes, whereVenue, whereAddress, image, descriptionHtml, hasBookingLink };
}

/** Resolve which of the four houses a show is in, or null when the page cannot say. */
export function resolveTheaterVenue({ whereVenue, whereAddress, listingVenue, description }) {
  for (const candidate of [whereVenue, listingVenue]) {
    if (THEATER_NAMES.includes(candidate)) return candidate;
  }
  for (const [re, name] of THEATER_BY_STREET) {
    if (re.test(whereAddress || "")) return name;
  }
  const copy = String(description || "");
  const mentioned = THEATER_NAMES
    .map((name) => ({ name, index: copy.search(new RegExp(`\\b${name}\\b`, "i")) }))
    .filter((hit) => hit.index >= 0)
    .sort((a, b) => a.index - b.index);
  return mentioned[0]?.name || null;
}

/**
 * Pull "<weekday>, <Month> <D>, <YYYY> @ <time>[, <time>]" performance lines
 * out of the presenter copy. Only dates inside the listing's own run count, so
 * an on-sale date or a season-announcement date cannot become a show.
 */
export function parsePerformanceLines(descriptionHtml, { start, end }) {
  if (!start || !end) return [];
  const startYear = Number(start.slice(0, 4));
  // Split on the markup before stripping it: stripHtml collapses every run of
  // whitespace, newlines included, so splitting its output would weld an "on
  // sale September 15" sentence onto the performance list that follows it.
  const lines = String(descriptionHtml || "")
    .split(/<br\s*\/?>|<\/(?:p|li|div|h\d)>|<li\b[^>]*>/i)
    .map((chunk) => stripHtml(chunk))
    .filter(Boolean);

  const performances = [];
  const seen = new Set();
  for (const rawLine of lines) {
    if (/\b(?:on[\s-]?sale|pre-?sale)\b/i.test(rawLine)) continue;
    const line = rawLine.replace(DOORS_RE, " ");
    const dates = [...line.matchAll(MONTH_DAY_RE)];
    dates.forEach((m, i) => {
      const month = MONTHS[m[1].slice(0, 3).toLowerCase()];
      const day = Number(m[2]);
      let year = m[3] ? Number(m[3]) : startYear;
      let date = isoFromParts(year, month, day);
      if (date && !m[3] && date < start) {
        year += 1;
        date = isoFromParts(year, month, day);
      }
      if (!date || date < start || date > end) return;
      const segmentEnd = i + 1 < dates.length ? dates[i + 1].index : line.length;
      for (const time of parseClockTimes(line.slice(m.index + m[0].length, segmentEnd))) {
        const key = `${date}|${time}`;
        if (seen.has(key)) continue;
        seen.add(key);
        performances.push({ date, time });
      }
    });
  }
  return performances.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Concrete (date, time) performances for one listing + its detail page.
 * Returns { performances, skip } where skip names why nothing was emitted.
 */
export function theaterPerformances(item, detail) {
  const early = listingSkipReason(item);
  if (early) return { performances: [], skip: early };
  if (isEventExplicitlyInactive({ title: item.title, description: stripHtml(detail.descriptionHtml) })) {
    return { performances: [], skip: "performance withdrawn" };
  }
  const range = listingDateRange(item);
  const singleNight = range.start === range.end;

  const fromCopy = parsePerformanceLines(detail.descriptionHtml, range);
  if (singleNight) {
    const times = detail.whenTimes.length
      ? detail.whenTimes
      : fromCopy.filter((p) => p.date === range.start).map((p) => p.time);
    if (!times.length) return { performances: [], skip: "no published show time" };
    return { performances: times.map((time) => ({ date: range.start, time })), skip: null };
  }

  if (fromCopy.length) return { performances: fromCopy, skip: null };
  if (listingUrl(item) === VALLEY_CHRISTIAN_CHRISTMAS.venueUrl
      && item.venue === "California Theatre" && detail.whereVenue === "California Theatre"
      && range.start === "2026-12-07" && range.end === "2026-12-10") {
    return {
      performances: VALLEY_CHRISTIAN_CHRISTMAS_PERFORMANCES.map(({ date, time }) => ({ date, time })),
      skip: null,
      verifiedSource: {
        url: VALLEY_CHRISTIAN_CHRISTMAS.programUrl,
        checkedAt: VALLEY_CHRISTIAN_CHRISTMAS.checkedAt,
      },
    };
  }
  return { performances: [], skip: "run has no published performance list" };
}
