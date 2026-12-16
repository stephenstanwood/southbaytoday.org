// Server-only. Pass the resolved URL to client views with their existing event data.
import upcomingData from "../../data/south-bay/upcoming-events.json";
import archiveData from "../../data/south-bay/events-archive.json";
import { eventOccurrenceKey, eventPagePool, publicTimeOverride, type EventPageRecord } from "./eventPagePool";
import { buildEventSlugs, type SluggableEvent } from "./eventSlug";
import { displayEventBlurb, isStanfordVenue } from "./eventBlurbStyle.mjs";

type SnapshotEvent = EventPageRecord & SluggableEvent & {
  blurb?: string | null;
  locality?: string | null;
  address?: string | null;
  audienceAge?: unknown;
} & Record<string, unknown>;

const current = (upcomingData as { events?: SnapshotEvent[] }).events ?? [];
const archived = (archiveData as { events?: SnapshotEvent[] }).events ?? [];

function buildListingIndex(todayPt: string) {
  const events = eventPagePool(current, archived, todayPt).map((event) => ({
    ...event,
    ...publicTimeOverride(event),
    locality: event.locality || (isStanfordVenue(event) ? "Stanford" : null),
    blurb: displayEventBlurb(event),
  }));
  const bySlug = buildEventSlugs(events);
  const urlsByOccurrence = new Map<string, string>();
  const urlsByUniqueId = new Map<string, string | null>();
  for (const [slug, event] of bySlug) {
    const url = `/event/${slug}`;
    urlsByOccurrence.set(eventOccurrenceKey(event), url);
    if (event.id) urlsByUniqueId.set(event.id, urlsByUniqueId.has(event.id) ? null : url);
  }
  return { todayPt, events, bySlug, urlsByOccurrence, urlsByUniqueId };
}

let listingIndex: ReturnType<typeof buildListingIndex> | undefined;

export function publishedEventListings(todayPt: string) {
  if (!listingIndex || listingIndex.todayPt !== todayPt) listingIndex = buildListingIndex(todayPt);
  return listingIndex;
}

/** Resolve the actual static route, including any suffix for same-title sessions. */
export function eventPermalink(event: EventPageRecord, todayPt: string): string | null {
  const { urlsByOccurrence, urlsByUniqueId } = publishedEventListings(todayPt);
  if (event.date) return urlsByOccurrence.get(eventOccurrenceKey(event)) ?? null;
  return event.id ? urlsByUniqueId.get(event.id) ?? null : null;
}
