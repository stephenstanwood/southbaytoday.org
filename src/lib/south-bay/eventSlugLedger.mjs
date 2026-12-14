// ---------------------------------------------------------------------------
// eventSlugLedger.mjs
// ---------------------------------------------------------------------------
// Keeps a published /event/<slug> URL resolving after the event leaves the
// upcoming feed *before* its date. The archive (events-archive.json) only
// catches events that age out on schedule; a listing that is deduped against
// a better source, re-titled by a copy-edit, dropped by a windowed scraper, or
// pulled by the organizer vanishes overnight and every link Google, the
// newsletter, and RSS readers hold to it 404s. In the week ending 2026-09-17,
// 44 of ~1,400 future slugs disappeared this way (7 renames, 37 drops) and
// /404 was still the third most-viewed page on the site.
//
// Two halves:
//   • retireSlugs()  — run by generate-events after each refresh. Any future
//     slug present on disk before the run (or already retired) that the new
//     run no longer publishes is recorded with a slim event snapshot. A slug
//     that comes back is dropped again. Entries expire RETAIN_DAYS after the
//     event date, matching the archive window.
//     A run that keeps one record and rolls its date forward each day (Palo
//     Alto Players lists a production as "today" for its whole run) leaves a
//     passed slug behind every night; those are retired too.
//   • resolveRetired() — run at build time. Each retired slug either 301s to
//     its successor in the live pool (same id, same date + source URL, or same
//     date + near-identical title; for a passed night of a rolling run, the
//     same record's later date) or renders as a "no longer listed" leaf.
// ---------------------------------------------------------------------------

import { buildEventSlugs, slugifyTitle } from "./eventSlug.ts";
import { eventPagePool, isDatedEvent } from "./eventPagePool.ts";
import { applyVerifiedEventFacts, isVerifiedExhibitReopening } from "./eventSourceFacts.mjs";
import { hasUnconfirmedStartTime, hasUnconfirmedOccurrenceDate, isEventExplicitlyInactive, isEventPublishable, isNonEventOffer, nonEventOfferNotice } from "./eventOccurrence.mjs";
import { publicEventLinks } from "./unwrapTrackerUrl.mjs";

export const RETAIN_DAYS = 90;
/** How far back a refresh looks for a rolling run's passed nights. */
const ROLLED_LOOKBACK_DAYS = 7;

const SNAPSHOT_FIELDS = [
  "id", "title", "date", "time", "endTime", "venue", "address", "city", "url",
  "image", "photoRef", "blurb", "description", "cost", "costNote", "kidFriendly",
  "category", "source", "virtual",
];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isDated(e) {
  return Boolean(e && typeof e.date === "string" && DATE_RE.test(e.date));
}

export function shiftDate(isoDate, days) {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Trim an event record to the fields a retired leaf needs to render. */
export function snapshotEvent(e) {
  const published = publicEventLinks(e);
  const out = {};
  for (const field of SNAPSHOT_FIELDS) {
    const value = published[field];
    if (value !== undefined && value !== null && value !== "") out[field] = value;
  }
  // Retaining an old URL must not retain a kickoff the source says is TBA.
  if (isEventExplicitlyInactive(e) || hasUnconfirmedStartTime(e) || hasUnconfirmedOccurrenceDate(e) || isNonEventOffer(e)) {
    delete out.time;
    delete out.endTime;
  }
  // Preserve the decisive notice even when the original body exceeds the
  // snapshot limit. Otherwise an old URL loses the TBD clause at its end.
  if (hasUnconfirmedOccurrenceDate(e)) {
    out.description = "This event will be rescheduled to another day; the replacement date is still to be determined.";
    out.blurb = out.description;
  } else if (isNonEventOffer(e)) {
    out.description = nonEventOfferNotice(e);
    out.blurb = out.description;
    delete out.cost;
    delete out.kidFriendly;
  }
  if (typeof out.description === "string" && out.description.length > 600) {
    out.description = `${out.description.slice(0, 597).trimEnd()}…`;
  }
  return out;
}

/** Future detail pages from the current calendar, using the same pool as the site. */
export function futureSlugs(events, todayPt, options) {
  const upcoming = (events ?? []).filter((e) => isDated(e) && e.date >= todayPt);
  return buildEventSlugs(eventPagePool(upcoming, [], todayPt, options));
}

/**
 * Same pool both public event routes build from, including the day that just
 * ended while it still lives in the current snapshot.
 */
export function liveSlugs(upcomingEvents, archiveEvents, todayPt) {
  return buildEventSlugs(eventPagePool(upcomingEvents ?? [], archiveEvents ?? [], todayPt));
}

/**
 * Advance the ledger across one refresh.
 * @param {{entries?: Array<{slug:string, retiredAt:string, event:object}>}} ledger
 * @param {object[]} previousEvents  events on disk before the refresh
 * @param {object[]} currentEvents   events the refresh is about to write
 * @param {string} todayPt           YYYY-MM-DD in Pacific time
 * @param {string} [now]             ISO timestamp for retiredAt
 */
export function retireSlugs(ledger, previousEvents, currentEvents, todayPt, now = new Date().toISOString()) {
  const current = futureSlugs(currentEvents, todayPt);
  const cutoff = shiftDate(todayPt, -RETAIN_DAYS);
  const bySlug = new Map();

  for (const entry of ledger?.entries ?? []) {
    if (!entry?.slug || !isDated(entry.event)) continue;
    bySlug.set(entry.slug, entry);
  }
  // An earlier build may have exposed a URL for a record a new publication
  // rule rejects. Reserve that old address so its sanitized notice survives.
  const previousOptions = { includeUnpublishable: true };
  for (const [slug, e] of futureSlugs(previousEvents, todayPt, previousOptions)) {
    if (bySlug.has(slug)) continue;
    // A closure can roll a clockless exhibit forward before its old date
    // passes. Only follow the same run to a verified next visiting day.
    const rolled = e.ongoing && !e.time && e.id && !current.has(slug)
      && currentEvents?.some(next => next.id === e.id && next.url === e.url
        && isVerifiedExhibitReopening(next, e.date));
    bySlug.set(slug, { slug, retiredAt: now, ...(rolled ? { rolled: true } : {}), event: snapshotEvent(e) });
  }
  // A passed slug normally ages into the archive with its record. When the
  // record itself moved on to a later date, nothing archives the old night.
  // Rolling means one record: a series listing several sessions under one id
  // is separate occurrences, and its past session is not next week's.
  const previousIdCount = new Map();
  for (const e of previousEvents ?? []) {
    if (e?.id) previousIdCount.set(String(e.id), (previousIdCount.get(String(e.id)) ?? 0) + 1);
  }
  const rolledIds = new Set(
    (currentEvents ?? []).filter((e) => isDated(e) && e.date >= todayPt && e.id).map((e) => String(e.id)),
  );
  for (const [slug, e] of futureSlugs(previousEvents, shiftDate(todayPt, -ROLLED_LOOKBACK_DAYS), previousOptions)) {
    if (e.date >= todayPt || !e.id || bySlug.has(slug)) continue;
    if (!rolledIds.has(String(e.id)) || previousIdCount.get(String(e.id)) !== 1) continue;
    bySlug.set(slug, { slug, retiredAt: now, rolled: true, event: snapshotEvent(e) });
  }

  const entries = [...bySlug.values()]
    .filter((entry) => !current.has(entry.slug) && entry.event.date >= cutoff)
    .map((entry) => ({ ...entry, event: publicEventLinks(entry.event) }))
    .sort((a, b) => a.slug.localeCompare(b.slug));

  return { updatedAt: now, retainDays: RETAIN_DAYS, count: entries.length, entries };
}

function tokens(title) {
  return new Set(slugifyTitle(title ?? "").split("-").filter((t) => t.length > 1));
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  return inter / (a.size + b.size - inter);
}

function normalizeVenue(venue) {
  return String(venue ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function normalizeUrl(url) {
  if (typeof url !== "string") return "";
  const trimmed = url.trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/[/?#]+$/, "");
  // A bare host is an organizer homepage, not an event page — too weak to
  // prove two listings are the same event.
  return trimmed.includes("/") ? trimmed : "";
}

/**
 * A passed night of a rolling run → the same record's next live date. Only
 * for ledger entries retireSlugs recorded as rolled: weekly series reuse one
 * id across separate sessions, and a past session isn't next week's. The
 * title and place must still agree.
 */
function findRolledSuccessor(retired, live) {
  if (!retired.id) return null;
  const retiredTokens = tokens(retired.title);
  const later = [...live]
    .filter(([, e]) => e.id && String(e.id) === String(retired.id) && e.date > retired.date)
    .filter(([, e]) => jaccard(retiredTokens, tokens(e.title)) >= 0.6)
    .filter(([, e]) => !retired.venue || !e.venue || normalizeVenue(retired.venue) === normalizeVenue(e.venue))
    .sort(([, a], [, b]) => a.date.localeCompare(b.date));
  return later[0]?.[0] ?? null;
}

// Visit San Jose replaced its April 2027 Star Wars page, changing each
// URL-derived ID. The two Saturday shows have identical titles, venues and
// source URLs. Keep each retired link on its verified performance, or show
// the retirement notice if that performance leaves the calendar.
const PERFORMANCE_SUCCESSORS = new Map([
  ["sanjosetheaters-c6b8f26e01b25b34", "sanjosetheaters-c63176bf39888596"], // Apr 10, 2:30
  ["sanjosetheaters-5b39166bdbececd1", "sanjosetheaters-abf7910e878af9ab"], // Apr 10, 7:30
  ["sanjosetheaters-8fcf9af98356f12a", "sanjosetheaters-7a74f9be20656387"], // Apr 11, 2:30
]);

// Visit San Jose sometimes drops the presenter when replacing a production
// page. Ticket sellers and newsletters also append billing to the show name.
// Only strip these suffixes for the sources that use them.
const THEATER_BILLING = new Map([
  ["San Jose Theaters", / – (?:New Ballet & )?Symphony San Jose$/],
  ["Ticketmaster", / \(Touring\)$/],
  ["City Newsletter", / at Broadway San Jose$/],
]);

function theaterName(venue) {
  return venue === "San Jose Center for the Performing Arts" ? "Center for the Performing Arts" : venue;
}

// The arena used only the promotion as the title for these three games.
// Its URL for the Oilers game even says "kings". Keep the published slugs.
// https://www.nhl.com/sharks/news/sharks-announce-2026-27-regular-season-schedule
const SHARKS_PROMOTIONS = new Map([
  ["2026-10-01/Home Opener", "Panthers"],
  ["2026-10-03/Opening Weekend", "Kings"],
  ["2026-10-10/Sharks x PWHL San Jose", "Oilers"],
]);

// Ticketmaster gives the visiting team's full name. The league uses its
// nickname, and the arena can append a promotion after an em dash.
function sharksOpponent(event) {
  if (event.city !== "san-jose" || event.category !== "sports") return null;
  if (event.source === "Ticketmaster" && event.venue === "SAP Center at San Jose") {
    return /^San Jose Sharks vs\. (.+)$/.exec(event.title)?.[1];
  }
  if ((event.source === "NHL" || event.source === "SAP Center") && event.venue === "SAP Center") {
    if (event.source === "SAP Center") {
      const promotion = SHARKS_PROMOTIONS.get(event.date + "/" + event.title);
      if (promotion) return promotion;
    }
    return /^Sharks vs\.? (.+?)(?: — .+)?$/.exec(event.title)?.[1];
  }
  return null;
}

/**
 * Find the live slug a retired listing should redirect to, if any.
 * @param {object} retired  snapshot from the ledger
 * @param {Map<string, object>} live  slug → event, from liveSlugs()
 * @param {{rolled?: boolean}} [opts]  rolled: the entry is a rolling run's passed night
 */
export function findSuccessor(retired, live, { rolled = false } = {}) {
  if (!isDated(retired)) return null;
  const sameDay = [...live].filter(([, e]) => e.date === retired.date);
  if (!sameDay.length) return rolled ? findRolledSuccessor(retired, live) : null;

  if (retired.id) {
    const byId = sameDay.find(([, e]) => e.id && String(e.id) === String(retired.id));
    if (byId) return byId[0];
  }
  const performanceId = PERFORMANCE_SUCCESSORS.get(retired.id);
  if (performanceId) {
    return sameDay.find(([, e]) => e.id === performanceId && e.time === retired.time)?.[0] ?? null;
  }
  const opponent = sharksOpponent(retired);
  if (opponent) {
    // Don't fall through to a shared season schedule when the game is gone.
    const matches = sameDay.filter(([, e]) => {
      if (!retired.time || e.time !== retired.time) return false;
      const other = sharksOpponent(e);
      if (!other) return false;
      if (opponent === other) return true;
      if (retired.source === "Ticketmaster" && e.source !== "Ticketmaster") return opponent.endsWith(" " + other);
      if (e.source === "Ticketmaster" && retired.source !== "Ticketmaster") return other.endsWith(" " + opponent);
      return false;
    });
    return matches.length === 1 ? matches[0][0] : null;
  }
  const billing = THEATER_BILLING.get(retired.source);
  if (retired.city === "san-jose" && billing?.test(retired.title)) {
    const title = retired.title.replace(billing, "");
    const shows = sameDay.filter(([, e]) => e.source === "San Jose Theaters"
      && e.city === retired.city && e.title === title);
    // A matinee and evening show can share the same URL. When the production
    // survives, never fall through to a different curtain time or venue.
    if (shows.length) {
      const matches = shows.filter(([, e]) => retired.time && e.time === retired.time
        && retired.venue && theaterName(e.venue) === theaterName(retired.venue));
      return matches.length === 1 ? matches[0][0] : null;
    }
  }
  const retiredUrl = normalizeUrl(retired.url);
  if (retiredUrl) {
    const byUrl = sameDay.find(([, e]) => normalizeUrl(e.url) === retiredUrl);
    if (byUrl) return byUrl[0];
  }

  const retiredTokens = tokens(retired.title);
  let best = null;
  let bestScore = 0;
  for (const [slug, e] of sameDay) {
    const sim = jaccard(retiredTokens, tokens(e.title));
    if (sim < 0.6 || sim <= bestScore) continue;
    // A near-identical title on the same day is only the same event when the
    // place agrees: two branches' "Storytime" must not redirect to each other.
    const cityOk = !retired.city || !e.city || retired.city === e.city;
    const venueOk = !retired.venue || !e.venue || normalizeVenue(retired.venue) === normalizeVenue(e.venue);
    if (!cityOk || !venueOk) continue;
    bestScore = sim;
    best = slug;
  }
  return best ?? (rolled ? findRolledSuccessor(retired, live) : null);
}

/**
 * Split retired slugs into 301 redirects and stand-alone "no longer listed"
 * leaves against the live pool.
 */
export function resolveRetired(ledger, upcomingEvents, archiveEvents, todayPt) {
  const live = liveSlugs(upcomingEvents, archiveEvents, todayPt);
  const cutoff = shiftDate(todayPt, -RETAIN_DAYS);
  const redirects = new Map();
  const orphans = [];
  for (const entry of ledger?.entries ?? []) {
    // A verified date correction also belongs on the published old URL.
    // Keep findSuccessor's same-day guard for reused recurring-event IDs.
    const verified = applyVerifiedEventFacts(entry?.event);
    const event = isEventExplicitlyInactive(verified) || hasUnconfirmedStartTime(verified) || hasUnconfirmedOccurrenceDate(verified) || isNonEventOffer(verified)
      ? snapshotEvent(verified) : verified;
    if (!entry?.slug || !isDated(event) || event.date < cutoff) continue;
    if (live.has(entry.slug)) continue;
    // A shared index URL cannot turn a withdrawn sales offer into another
    // activity, or resolve a replacement date the organizer still calls TBD.
    const successor = isNonEventOffer(event) || hasUnconfirmedOccurrenceDate(event)
      ? null : findSuccessor(event, live, { rolled: entry.rolled === true });
    if (successor) redirects.set(entry.slug, successor);
    else {
      orphans.push({ slug: entry.slug, event: publicEventLinks(event), retiredAt: entry.retiredAt });
    }
  }
  // Older builds linked timed archive rows before applying today's
  // publication checks. Keep those URLs on a notice if the ledger does
  // not already resolve them.
  const retiredPaths = new Set([...redirects.keys(), ...orphans.map(({ slug }) => slug)]);
  const legacyPool = eventPagePool(upcomingEvents ?? [], archiveEvents ?? [], todayPt, { includeUnpublishable: true })
    .filter(isDatedEvent);
  for (const [slug, event] of buildEventSlugs(legacyPool)) {
    if (event.date >= todayPt || live.has(slug) || retiredPaths.has(slug) || isEventPublishable(event)) continue;
    const snapshot = snapshotEvent(event);
    delete snapshot.time;
    delete snapshot.endTime;
    orphans.push({ slug, event: snapshot, retiredAt: null });
  }
  return { redirects, orphans };
}
