import {
  isTechInteractiveTicketUrl,
  TECH_INTERACTIVE_SCHEDULE_URL,
} from "../../src/lib/south-bay/eventOccurrence.mjs";
import { isClockTime, normalizeClockTime } from "./clock-time.mjs";
import { addIsoDays } from "./dates.mjs";
import { techClockMinutes, techPublicHoursByDay } from "./tech-daily-schedule.mjs";

const ADMISSION = "Museum admission is required. Some activities may cost extra or require a reservation.";
const ACTIVITY_HOURS = `Hours shown are for museum entry. ${ADMISSION}`;

export function isPolarPlayDays(event) {
  return event.source === "The Tech Interactive" && /^Polar Play Days$/i.test(event.title)
    && isTechInteractiveTicketUrl(event.url);
}

export async function collectTechPolarEvents(listings, today, readSchedule) {
  const dated = new Map();
  const ranges = new Map();
  let unreadableRange = false;
  for (const { event, rangeEnd, endDate } of listings) {
    if (rangeEnd) {
      if (!endDate || endDate <= event.date) {
        unreadableRange = true;
      } else {
        ranges.set(`${event.date}|${endDate}|${event.url}`, { event, endDate });
      }
    } else if (event.date >= today && isClockTime(event.time)) {
      const previous = dated.get(event.date);
      dated.set(event.date, !dated.has(event.date) || (previous?.time === event.time && previous.url === event.url)
        ? { ...event, category: "family", attendanceNote: ADMISSION }
        : null);
    }
  }
  // Drop dated copies of a known program outside its explicit season.
  for (const [date, occurrence] of dated) {
    const sameProgram = [...ranges.values()].filter(({ event }) => event.url === occurrence?.url);
    if (sameProgram.length && !sameProgram.some(({ event, endDate }) => date >= event.date && date <= endDate)) {
      dated.delete(date);
    }
  }
  const active = [...ranges.values()].filter(({ endDate }) => endDate >= today);
  const result = { events: [...dated.values()].filter(Boolean), error: null };
  if (unreadableRange) {
    result.error = "Polar Play Days has an unreadable season range";
    return result;
  }
  if (!active.length) return result;
  if (active.length !== 1) {
    result.error = "Polar Play Days has conflicting season ranges";
    return result;
  }

  const [{ event, endDate }] = active;
  const inSeason = date => date >= today && date >= event.date && date <= endDate;
  if (event.date > addIsoDays(today, 13)) return result;

  let hours = new Map();
  try {
    hours = techPublicHoursByDay(await readSchedule(), today);
    const seasonHours = [...hours].filter(([date]) => inSeason(date));
    if (seasonHours.some(([, window]) => !window)) {
      throw new Error("conflicting or unreadable public hours");
    }
    if (!seasonHours.length && event.date <= addIsoDays(today, 6)) {
      throw new Error("no verified opening hours in the posted week");
    }
  } catch (err) {
    result.error = `Polar Play Days Daily Schedule: ${err.message}`;
  }
  const checkedAt = new Date().toISOString();
  for (const [date, window] of hours) {
    if (!inSeason(date)) continue;
    const explicit = dated.get(date);
    dated.delete(date);
    if (!window || window.closed) continue;
    const { time, endTime } = window;
    const explicitStart = explicit && techClockMinutes(normalizeClockTime(explicit.time));
    if (explicitStart > techClockMinutes(time)) {
      if (explicitStart < techClockMinutes(endTime)) dated.set(date, explicit);
      continue;
    }
    dated.set(date, {
      ...event,
      date,
      time: time.replace(" ", ""),
      endTime,
      category: "family",
      attendanceNote: ACTIVITY_HOURS,
      occurrenceEvidence: {
        kind: "first-party-occurrence-page", sourceUrl: TECH_INTERACTIVE_SCHEDULE_URL, date, time, checkedAt,
      },
    });
  }
  result.events = [...dated.values()].filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
  result.retainPrevious = previous => {
    const evidence = previous.occurrenceEvidence;
    return isPolarPlayDays(previous) && previous.url === event.url && inSeason(previous.date)
      && !hours.has(previous.date) && !dated.has(previous.date)
      && evidence?.kind === "first-party-occurrence-page" && evidence.sourceUrl === TECH_INTERACTIVE_SCHEDULE_URL
      && evidence.date === previous.date && isClockTime(previous.time)
      && evidence.time === normalizeClockTime(previous.time);
  };
  return result;
}
