// ---------------------------------------------------------------------------
// South Bay Today — per-city data for /city/<slug>
// ---------------------------------------------------------------------------
// CityPage is a client:load island, so everything it imports ships to the
// browser. It used to import the all-city JSON files directly, which put every
// city's data on every city page (open-now-candidates.json alone was ~340 KB
// of CityPage's chunk). Now each page gets only its own city's slice, trimmed
// to the fields CityPage renders:
//   - getCityPageData() and getCityEvents(): the static city slices, passed as props
//     by src/pages/city/[slug].astro.
//   - getOpenNowCandidates(): the "Open Right Now" pool, served as
//     /city/<slug>/open-now.json and fetched after mount (see that endpoint).
// CityPage imports types from this module, never values.
//
// Keep this module deterministic: it runs once at build time, and its output
// feeds the server render, the hydration props, and the open-now endpoint.
// Anything that depends on the reader's clock or on randomness (is the
// meeting tonight, which places are open now)
// stays in CityPage and runs after mount.

import upcomingMeetingsJson from "../../data/south-bay/upcoming-meetings.json";
import digestsJson from "../../data/south-bay/digests.json";
import openNowCandidatesJson from "../../data/south-bay/open-now-candidates.json";
import { isOpenNowVenue } from "./openNowVenue.mjs";
import { isVirtualEvent } from "./eventFilters.mjs";
import { isEventPublishable } from "./eventOccurrence.mjs";
import { isDatedEvent, publicTimeOverride } from "./eventPagePool";
import { eventPermalink } from "./eventPermalinks";
import { addDaysIso } from "./timeHelpers";
import type { SchemaEventRecord } from "./eventSchema";
import upcomingEventsJson from "../../data/south-bay/upcoming-events.json";
import { campsForCity, type CityCamps } from "./cityCamps";
import { formatCouncilTime, type CouncilSourceHealth } from "./councilData";
import { isCouncilRetreat } from "./nextCouncilMeeting.mjs";

// ── Types (what CityPage receives) ──

export type AgendaItem = { title: string; sequence: number };

/** The city's next scheduled meeting (upcoming-meetings.json), carrying the
 *  meeting after it. CityPage shows the first dated on or after the reader's
 *  day (nextCouncilMeeting), so it rolls forward once the first has passed. */
export type CityMeeting = {
  date: string;
  displayDate: string | null;
  displayTime?: string;
  bodyName: string;
  url: string | null;
  agendaItems: AgendaItem[];
  following?: CityMeeting;
};

/** The city's last summarized meeting (digests.json). */
export type CityDigest = {
  meetingDate: string;
  meetingDateIso: string | null;
  keyTopics: string[];
};

/** A top-rated place from open-now-candidates.json. */
export type OpenNowCandidate = {
  id: string;
  name: string;
  displayType: string | null;
  category: string | null;
  rating: number;
  ratingCount: number;
  hours: Record<string, string | undefined>;
  mapsUrl: string | null;
  url: string | null;
  photoRef: string | null;
};

export type CityEvent = {
  id: string;
  title: string;
  date: string;
  time: string | null;
  endTime: string | null;
  timedEntry: boolean;
  timeNotice?: string;
  venue: string | null;
  category: string;
  cost: string | null;
  url: string | null;
  eventPageUrl: string | null;
  source: string;
  kidFriendly: boolean;
  virtual: boolean;
};

export type CityPageData = {
  nextMeeting: CityMeeting | null;
  councilHealth: CouncilSourceHealth | null;
  digest: CityDigest | null;
  /** The city's sourced summer camp programs (see campsForCity), or null. */
  camps: CityCamps;
};

// ── Raw file shapes (only the fields read here) ──

export type RawMeeting = {
  date: string;
  startTime?: string | null;
  displayDate?: string | null;
  bodyName: string;
  url?: string | null;
  agendaItems?: AgendaItem[];
  following?: RawMeeting | null;
};

type RawDigest = {
  meetingDate?: string;
  meetingDateIso?: string | null;
  summary?: string | null;
  keyTopics?: string[];
};

export type RawOpenNowCandidate = {
  id: string;
  name: string;
  address: string;
  displayType?: string | null;
  category?: string | null;
  rating: number;
  ratingCount: number;
  priceLevel?: number | null;
  hours: Record<string, string | undefined>;
  mapsUrl?: string | null;
  url?: string | null;
  photoRef?: string | null;
};

// ── Meeting + digest ──

function cityMeeting(m: RawMeeting): CityMeeting {
  // A retreat has its own start time outside the council’s usual meeting hours.
  const time = isCouncilRetreat(m.bodyName) ? formatCouncilTime(m.startTime) : null;
  return {
    date: m.date,
    displayDate: m.displayDate ?? null,
    ...(time ? { displayTime: `${time} PT` } : {}),
    bodyName: m.bodyName,
    url: m.url ?? null,
    agendaItems: m.agendaItems ?? [],
  };
}

export function meetingFor(cityId: string, meetings: Record<string, RawMeeting | undefined> | undefined =
  (upcomingMeetingsJson as unknown as { meetings?: Record<string, RawMeeting> }).meetings): CityMeeting | null {
  const m = meetings?.[cityId];
  if (!m) return null;
  // Whether the first one has passed depends on the reader's day, so CityPage decides.
  return m.following ? { ...cityMeeting(m), following: cityMeeting(m.following) } : cityMeeting(m);
}

function digestFor(cityId: string): CityDigest | null {
  const d = (digestsJson as unknown as Record<string, RawDigest | undefined>)[cityId];
  if (!d?.summary && !d?.keyTopics?.length) return null;
  const topics = (d.keyTopics ?? []).filter((topic) => topic.trim());
  const sentences = topics.length || !d.summary ? [] :
    [...new Intl.Segmenter("en-US", { granularity: "sentence" }).segment(d.summary)]
      .map(({ segment }) => segment.trim())
      .filter((sentence) => !/\b(?:closed session|regular session|reconvene)\b/i.test(sentence) && !/^the (?:agenda|summary) (?:includes|lists)\b/i.test(sentence));
  return {
    meetingDate: d.meetingDate ?? "",
    meetingDateIso: d.meetingDateIso ?? null,
    keyTopics: (topics.length ? topics : sentences).slice(0, 2),
  };
}

// ── Open Right Now candidates ──

/** The city's candidates minus editorially unavailable places, trimmed to the
 *  fields CityOpenNow reads. The open-at-this-minute filter and the shuffle
 *  depend on the reader's clock, so CityOpenNow does those after mount. */
export function selectOpenNowCandidates(
  byCity: Record<string, RawOpenNowCandidate[] | undefined>,
  cityId: string,
): OpenNowCandidate[] {
  return (byCity[cityId] ?? [])
    .filter((place) => isOpenNowVenue(place, cityId))
    .map((p) => ({
      id: p.id,
      name: p.name,
      displayType: p.displayType ?? null,
      category: p.category ?? null,
      rating: p.rating,
      ratingCount: p.ratingCount,
      hours: p.hours,
      mapsUrl: p.mapsUrl ?? null,
      url: p.url ?? null,
      photoRef: p.photoRef ?? null,
    }));
}

// ── Entry points ──

export function getCityPageData(cityId: string, _cityName: string): CityPageData {
  // Only the affected dates travel with the city. Keep provider diagnostics
  // and other cities' records out of the hydration props.
  const health = (upcomingMeetingsJson.sourceHealth as Record<string, CouncilSourceHealth>)[cityId];
  return {
    nextMeeting: meetingFor(cityId),
    councilHealth: health?.status === "error" ? {
      status: health.status, partialCoverage: !!health.partialCoverage, retainedDates: health.retainedDates ?? [],
    } : null,
    digest: digestFor(cityId),
    camps: campsForCity(cityId),
  };
}

export function getOpenNowCandidates(cityId: string): OpenNowCandidate[] {
  const byCity = (openNowCandidatesJson as unknown as { cities?: Record<string, RawOpenNowCandidate[]> }).cities ?? {};
  return selectOpenNowCandidates(byCity, cityId);
}

type RawEvent = SchemaEventRecord & {
  category?: string | null;
  source?: string | null;
  kidFriendly?: boolean;
  ongoing?: boolean;
  timedEntry?: boolean;
  timeNotice?: string;
};

/** The event list paints from a compact city slice in the static HTML. */
export function getCityEvents(cityId: string, cityName: string, buildDayPt: string) {
  const snapshot = upcomingEventsJson as { generatedAt?: string; events?: RawEvent[] };
  const horizon = addDaysIso(buildDayPt, 14);
  const weekOut = addDaysIso(buildDayPt, 7);
  const events: CityEvent[] = [];
  const forSchema: SchemaEventRecord[] = [];
  for (const event of snapshot.events ?? []) {
    if (!event.id || !event.title || !event.date || event.city !== cityId ||
        event.date < buildDayPt || event.date > horizon ||
        (event.ongoing && !event.timedEntry) || !isEventPublishable(event)) continue;
    const eventPageUrl = eventPermalink(event, buildDayPt);
    events.push({
      id: event.id, title: event.title, date: event.date,
      time: event.time ?? null, endTime: event.endTime ?? null, timedEntry: event.timedEntry === true,
      ...publicTimeOverride(event),
      venue: event.venue ?? null, category: event.category ?? "", cost: event.cost ?? null,
      url: event.url ?? null, eventPageUrl, source: event.source ?? "",
      kidFriendly: event.kidFriendly === true, virtual: isVirtualEvent(event),
    });
    if (event.date <= weekOut && isDatedEvent(event)) {
      forSchema.push({ ...event, cityName, pageUrl: eventPageUrl ? `https://southbaytoday.org${eventPageUrl}` : null });
    }
  }
  return { events, forSchema, generatedAt: snapshot.generatedAt };
}
