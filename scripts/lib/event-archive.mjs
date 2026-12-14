import { publicEventLinks } from "../../src/lib/south-bay/unwrapTrackerUrl.mjs";
import { isEventPublishable } from "../../src/lib/south-bay/eventOccurrence.mjs";
import { isClockTime, normalizeClockTime } from "./clock-time.mjs";

// A newsletter can outlast the ticket feed by several hours. The archive
// already serves the ticketed occurrence, including its admission terms.
// Require the same show and clock so a later performance stays independent.
function ticketKeys(event) {
  if (!event.city || !event.venue || !event.title || event.ongoing || event.timedEntry
      || !isClockTime(event.time) || String(event.time).includes(",")) return [];
  const slot = [event.date, event.city, event.venue, normalizeClockTime(event.time)];
  const title = event.venue === "San Jose Improv"
    ? event.title.replace(/^Special Taping:\s+/i, "") : event.title;
  const keys = [JSON.stringify([...slot, "title", title])];
  // The same TicketWeb ID under "Open Mic" and "Open Mic Night" is stronger
  // evidence than a partial title match or a shared venue calendar.
  const id = /^https:\/\/(?:www\.)?ticketweb\.com\/event\/[^/?#]+\/(\d+)\/?(?:[?#]|$)/i.exec(event.url || "")?.[1];
  if (id) keys.push(JSON.stringify([...slot, "ticketweb", id]));
  return keys;
}

// Source feeds can drop a session as soon as it starts. Preserve that dated
// record before same-title collision suffixes shift to later sessions.
export function maintainEventArchive({ archiveEvents = [], previousEvents = [], currentEvents = [], now = new Date(), retainDays = 90 }) {
  const today = now.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  const cutoff = new Date(`${today}T12:00:00Z`);
  cutoff.setUTCDate(cutoff.getUTCDate() - retainDays);
  const cutoffDay = cutoff.toISOString().slice(0, 10);
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles", hourCycle: "h23", hour: "2-digit", minute: "2-digit",
  }).formatToParts(now).map(({ type, value }) => [type, value]));
  const minuteNow = Number(parts.hour) * 60 + Number(parts.minute);
  const key = e => e.id ?? `${e.date}|${e.title}`;
  const present = new Set(currentEvents.map(e => JSON.stringify([e.date, key(e)])));
  const startedToday = e => {
    if (e.date !== today) return false;
    const clock = /^(1[0-2]|[1-9]):([0-5]\d) (AM|PM)$/.exec(normalizeClockTime(e.time) || "");
    return Boolean(clock && (Number(clock[1]) % 12 + (clock[3] === "PM" ? 12 : 0)) * 60 + Number(clock[2]) <= minuteNow);
  };
  const aging = previousEvents.filter(e => typeof e?.date === "string" && (
    e.date < today || (startedToday(e) && !present.has(JSON.stringify([e.date, key(e)])))
  ));
  const byId = new Map(archiveEvents.map(e => [key(e), e]));
  for (const e of aging) byId.set(key(e), e);
  const events = [...byId.values()].filter(e => typeof e?.date === "string"
    && e.date >= cutoffDay && (e.date < today || startedToday(e))).map(publicEventLinks);
  events.sort((a, b) => a.date.localeCompare(b.date) || String(a.id ?? "").localeCompare(String(b.id ?? "")));
  const tickets = new Set(events
    .filter(e => e.source === "Ticketmaster" && e.url && isEventPublishable(e))
    .flatMap(ticketKeys));
  const keep = e => e.source !== "City Newsletter" || !ticketKeys(e).some(key => tickets.has(key));
  return { events: events.filter(keep), agingCount: aging.filter(keep).length, currentEvents: currentEvents.filter(keep) };
}
