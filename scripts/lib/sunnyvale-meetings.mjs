import ICAL from "ical.js";
import { isCouncilRetreat } from "../../src/lib/south-bay/nextCouncilMeeting.mjs";
import {
  isClosedSessionMeeting, parseSessionSchedule, ptDateISO, resolvePublicStart,
} from "./civic-meetings.mjs";
import { stripHtml } from "./event-html.mjs";
import { confirmedCalendar, inCouncilWindow } from "./upcoming-council-calendars.mjs";

// The City Clerk publishes this subscription on the city's Public Meetings Calendar page.
const CALENDAR_ID = "cityclerksunnyvale%40gmail.com";
export const SUNNYVALE_CALENDAR_FEED = "https://calendar.google.com/calendar/ical/" + CALENDAR_ID + "/public/basic.ics";
const PUBLIC_CALENDAR = "https://calendar.google.com/calendar/embed?src=" + CALENDAR_ID + "&ctz=America%2FLos_Angeles&mode=AGENDA";
const PROVIDER = "city-of-sunnyvale-public-meetings-calendar";
const PACIFIC = "America/Los_Angeles";
const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: PACIFIC, hourCycle: "h23", hour: "2-digit", minute: "2-digit",
});
const CANCELLED = /\b(?:cancel(?:l?ed|l?ation)|postponed)\b/i;
const COUNCIL = /^(?:(?:regular|special|adjourned|joint) )?city council(?: (?:regular|special|adjourned|joint))?(?: meeting)?(?:\s*$|\s*\(|\s+[-–—:]|\s+(?:(?:strategic planning|study issues and budget proposals|budget) )?workshop$)/i;

function councilTitle(title) {
  const name = String(title ?? "").replace(/^\[?(?:cancel(?:l?ed|l?ation)|postponed)\]?\s*[-–—:]\s*/i, "").trim();
  return COUNCIL.test(name) || isCouncilRetreat(name);
}

function calendarTimes(component, name) {
  return component.getAllProperties(name).flatMap(property => property.getValues().map(time => {
    if (!(time instanceof ICAL.Time)
      || (property.getParameter("tzid") && time.zone === ICAL.Timezone.localTimezone)) {
      throw Error("Unrecognized Sunnyvale calendar date or time zone");
    }
    return time;
  }));
}

function pacificSlot(time) {
  if (time.isDate || time.zone === ICAL.Timezone.localTimezone) {
    const value = time.toString();
    return { date: value.slice(0, 10), scheduledTime: time.isDate ? null : value.slice(11, 16) };
  }
  const instant = time.toJSDate();
  return { date: ptDateISO(instant), scheduledTime: clock.format(instant) };
}

const slotKey = ({ date, scheduledTime }) => date + " " + (scheduledTime ?? "");

function recordMeeting(event, slot, title, today, meetings, cancellations) {
  if (!inCouncilWindow(slot.date, today) || !councilTitle(title)) return;
  const status = event.component.getFirstPropertyValue("status");
  if (status === "CANCELLED" || CANCELLED.test(title)) {
    cancellations.set(slotKey(slot), { ...slot, cancelled: true });
    return;
  }
  if (status === "TENTATIVE") return;
  const description = String(event.description ?? "").replace(/<br\b[^>]*>|<\/(?:p|div|li)>/gi, "\n")
    .split(/\r?\n/).map(line => stripHtml(line)).join("\n");
  const blocks = parseSessionSchedule(description);
  if (isClosedSessionMeeting({ bodyName: title })
    || isClosedSessionMeeting({ description: description.trim().replace(/:/g, " ") })
    || (blocks.length && blocks.every(block => block.closed))) return;
  const meeting = {
    ...slot, bodyName: title, url: PUBLIC_CALENDAR, location: stripHtml(event.location) || null,
    ...resolvePublicStart({ startTime: slot.scheduledTime, description }),
  };
  meetings.push(meeting);
  return meeting;
}

/** Expand the Clerk's published occurrences and reconcile explicit changes by UID and slot. */
export function sunnyvaleCalendarSchedule(text, today) {
  const calendar = new ICAL.Component(ICAL.parse(text));
  if (calendar.name !== "vcalendar" || !text.trimEnd().endsWith("END:VCALENDAR")
    || calendar.getFirstPropertyValue("x-wr-calname") !== "Sunnyvale Public Meetings Calendar"
    || calendar.getFirstPropertyValue("x-wr-timezone") !== PACIFIC) {
    throw Error("Unrecognized Sunnyvale Public Meetings Calendar");
  }
  const groups = new Map();
  for (const component of calendar.getAllSubcomponents("vevent")) {
    const event = new ICAL.Event(component, { exceptions: [] });
    if (!event.uid) {
      if (councilTitle(event.summary)) throw Error("Sunnyvale council entry has no calendar UID");
      continue;
    }
    if (!groups.has(event.uid)) groups.set(event.uid, []);
    groups.get(event.uid).push(event);
  }
  const meetings = [];
  const cancellations = new Map();
  const cancel = slot => cancellations.set(slotKey(slot), { ...slot, cancelled: true });
  for (const events of groups.values()) {
    if (!events.some(event => councilTitle(event.summary))) continue;
    const masters = events.filter(event => !event.isRecurrenceException());
    if (masters.length > 1) throw Error("Duplicate Sunnyvale council calendar UID");
    const master = masters[0];
    const overridden = new Set();
    for (const event of events.filter(event => event.isRecurrenceException())) {
      if (event.modifiesFuture()) throw Error("Unsupported Sunnyvale council recurrence range");
      const original = pacificSlot(calendarTimes(event.component, "recurrence-id")[0]);
      const key = slotKey(original);
      if (overridden.has(key)) throw Error("Duplicate Sunnyvale council calendar exception");
      overridden.add(key);
      const title = event.summary || master?.summary;
      const [start] = calendarTimes(event.component, "dtstart");
      const cancelled = event.component.getFirstPropertyValue("status") === "CANCELLED" || CANCELLED.test(title);
      const slot = start ? pacificSlot(start) : original;
      // An exception can move an occurrence into the window from either side.
      const meeting = recordMeeting(event, slot, title, today, meetings, cancellations);
      const publicSlot = meeting ? { date: meeting.date, scheduledTime: meeting.startTime } : slot;
      if (cancelled || (slotKey(slot) !== key && slotKey(publicSlot) !== key)) cancel(original);
    }
    if (!master || !councilTitle(master.summary)) continue;
    for (const time of calendarTimes(master.component, "exdate")) cancel(pacificSlot(time));
    const [start] = calendarTimes(master.component, "dtstart");
    if (!start) throw Error("Sunnyvale council entry has no start date");
    const recurring = master.isRecurring();
    const occurrences = recurring ? master.iterator() : [start].values();
    for (let count = 0; ; count += 1) {
      if (count === 2_000) throw Error("Sunnyvale council recurrence exceeded its expansion limit");
      const next = occurrences.next();
      const time = recurring ? next : next.value;
      if (!time) break;
      const slot = pacificSlot(time);
      if (slot.date >= today && !inCouncilWindow(slot.date, today)) break;
      if (!overridden.has(slotKey(slot))) recordMeeting(master, slot, master.summary, today, meetings, cancellations);
    }
  }
  const schedule = confirmedCalendar([...meetings, ...cancellations.values()], today, PROVIDER, SUNNYVALE_CALENDAR_FEED);
  if (!schedule.meeting) schedule.detail = "Sunnyvale's subscription did not confirm a future public council meeting";
  return schedule;
}

export async function fetchSunnyvaleCouncilCalendar(today) {
  const response = await fetch(SUNNYVALE_CALENDAR_FEED, {
    headers: {
      Accept: "text/calendar",
      "User-Agent": "SouthBaySignal/1.0 (stanwood.dev; public civic data aggregator)",
    },
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw Error(`Sunnyvale calendar HTTP ${response.status}`);
  return sunnyvaleCalendarSchedule(await response.text(), today);
}
