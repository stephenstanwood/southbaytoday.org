import { isEventPublishable } from "./eventOccurrence.mjs";

// Current snapshots still contain the day that just ended until the next
// refresh archives it. Both public event routes must keep that day resolving.
export interface EventPageRecord {
  id?: string | null;
  title?: string | null;
  date?: string | null;
  time?: string | null;
  timedEntry?: boolean;
  timeNotice?: string;
  ongoing?: boolean;
  venue?: string | null;
  city?: string | null;
}

export function eventOccurrenceKey(event: EventPageRecord): string {
  return event.id
    ? JSON.stringify([event.date, event.id])
    : JSON.stringify([event.date, event.title, event.time, event.venue, event.city]);
}

// A reviewed time conflict still has a date. Keep the library's slot on
// disk for deduplication and archival, but never offer either clock to readers.
export function publicTimeOverride(event: EventPageRecord) {
  return event.timeNotice ? { timeNotice: event.timeNotice, time: null, endTime: null } : {};
}

/** Clockless exhibits get detail pages but sit outside the timed calendar. */
export function isDatedEvent(event: EventPageRecord): boolean {
  return Boolean(event.time || event.timedEntry === true || event.timeNotice);
}

export function eventPagePool<T extends EventPageRecord>(
  current: T[],
  archived: T[],
  todayPt: string,
  { includeUnpublishable = false } = {},
): T[] {
  const cutoff = new Date(`${todayPt}T12:00:00Z`);
  cutoff.setUTCDate(cutoff.getUTCDate() - 90);
  const cutoffPt = cutoff.toISOString().slice(0, 10);
  const byOccurrence = new Map<string, T>();

  for (const [rows, archiveOnly] of [[current, false], [archived, true]] as const) {
    for (const event of rows) {
      // A verified timed-entry row has a real date and a choice of arrival times.
      if (!event.title || !event.date || !/^\d{4}-\d{2}-\d{2}$/.test(event.date)) continue;
      if (event.date < cutoffPt || (archiveOnly && event.date > todayPt)) continue;
      // A series can reuse an id on different dates; distinct sessions on the
      // same day can share a title. Keep both, while preferring the current
      // snapshot when the archive holds a copy of the same occurrence.
      const key = eventOccurrenceKey(event);
      if (!byOccurrence.has(key)) byOccurrence.set(key, event);
    }
  }
  return [...byOccurrence.values()].filter(
    (event) => (isDatedEvent(event) || event.ongoing === true) && (includeUnpublishable || isEventPublishable(event)),
  );
}
