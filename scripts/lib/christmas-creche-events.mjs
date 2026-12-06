import { addIsoDays, isoDateParts } from "./dates.mjs";
import { isClockTime, normalizeClockTime } from "./clock-time.mjs";
import { stripHtml } from "./event-html.mjs";
import { formatIsoDay, parseMinutes } from "../../src/lib/south-bay/timeHelpers.ts";

export const CHRISTMAS_CRECHE_VISIT_URL = "https://www.christmascreche.org/plan-your-visit";

const DATE_RANGE = /^(?:(\w+),\s+)?(\w+) (\d{1,2})\s*[-–—]\s*(?:(\w+),\s+)?(?:(\w+) )?(\d{1,2}),\s+(\d{4})$/;
const DAY_HEADING = /^(\w+), (\w+) (\d{1,2})$/;
const CLOCK_RANGE = /^(\d{1,2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?)\s*[-–—]\s*(\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?)$/i;

function scheduleError(part) {
  return new Error(`Christmas Crèche Exhibit visit page has unrecognized ${part}`);
}

function dateFor(year, month, day, weekday) {
  const instant = new Date(`${month} ${day}, ${year} UTC`);
  if (!Number.isFinite(+instant) || instant.getUTCDate() !== Number(day)) throw scheduleError("dates");
  const date = instant.toISOString().slice(0, 10);
  isoDateParts(date);
  if (weekday && formatIsoDay(date, { weekday: "long" }) !== weekday) throw scheduleError("weekday");
  return date;
}

function clockFor(value, impliedPeriod) {
  const text = value.replaceAll(".", "");
  const time = normalizeClockTime(/[ap]m$/i.test(text) ? text : `${text} ${impliedPeriod}`);
  if (!isClockTime(time)) throw scheduleError("hours");
  return time;
}

// Wix renders the visit schedule as ordinary headings and paragraphs. Scope
// the parse to that page's main content and its explicitly dated season.
export function parseChristmasCrecheVisit(html, today) {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1];
  if (!main) throw scheduleError("markup");
  const blocks = [...main.matchAll(/<(h[1-6]|p)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(([, tag, content]) => ({
    tag,
    // A concert director's credit is after a line break, outside the program name.
    text: stripHtml(content.split(/<br\b[^>]*>/i)[0]),
  }));
  const visitIndex = blocks.findIndex(({ text }) => text === "Plan Your Visit");
  const scheduleIndex = blocks.findIndex(({ text }) => text === "Schedule of Events");
  const locationIndex = blocks.findIndex(({ text }) => text === "Location");
  if (visitIndex < 0 || scheduleIndex <= visitIndex || locationIndex <= scheduleIndex) throw scheduleError("sections");

  const visit = blocks.slice(visitIndex + 1, scheduleIndex);
  const rangeIndex = visit.findIndex(({ text }) => DATE_RANGE.test(text));
  if (rangeIndex < 0) throw scheduleError("dated season");
  const [, firstWeekday, firstMonth, firstDay, lastWeekday, lastMonth, lastDay, year] = visit[rangeIndex].text.match(DATE_RANGE);
  const first = dateFor(year, firstMonth, firstDay, firstWeekday);
  const last = dateFor(year, lastMonth || firstMonth, lastDay, lastWeekday);
  if (last < first || last > addIsoDays(first, 14)) throw scheduleError("date range");
  if (last < today || first > addIsoDays(today, 180)) return [];

  const hours = visit[rangeIndex + 1]?.text.match(CLOCK_RANGE);
  const schedule = blocks.slice(scheduleIndex + 1, locationIndex);
  const location = blocks.slice(locationIndex + 1);
  if (!hours || !visit.some(({ text }) => /\bexhibit is free and open to all\b/i.test(text))
    || [...visit, ...schedule].some(({ text }) => /\b(?:except|closed|cancell?ed|postponed)\b/i.test(text))) {
    throw scheduleError("public hours or admission");
  }
  const endTime = clockFor(hours[2]);
  const time = clockFor(hours[1], endTime.slice(-2));
  const inExhibitHours = (clock) => parseMinutes(clock) >= parseMinutes(time) && parseMinutes(clock) < parseMinutes(endTime);
  if (!inExhibitHours(time)) throw scheduleError("exhibit hours");

  const venue = location.find(({ text }) => /Palo Alto chapel of .+ at \d+/i.test(text))?.text
    .match(/Palo Alto chapel of (.+?) at (\d+ [^.]+)\./i);
  if (!venue) throw scheduleError("Palo Alto location");
  const freeParking = location.some(({ text }) => /^Free\b[^.]*\bparking\b/i.test(text));

  const dailyIndex = schedule.findIndex(({ text }) => text === "Daily");
  const firstDatedHeading = schedule.findIndex(({ tag, text }) => tag !== "p" && DAY_HEADING.test(text));
  const marionettes = dailyIndex >= 0
    ? schedule.slice(dailyIndex + 1, firstDatedHeading < 0 ? undefined : firstDatedHeading)
      .find(({ text }) => /\blive marionette shows\b/i.test(text))?.text
      .match(/^([\d:,.\sapm]+):\s*Live Marionette Shows\s*\(for all ages\)$/i)
    : null;
  if (!marionettes) throw scheduleError("daily marionette shows");
  const lastPeriod = marionettes[1].replaceAll(".", "").match(/[ap]m$/i)?.[0];
  const showTimes = marionettes[1].split(/,\s*/).map((clock) => clockFor(clock, lastPeriod));
  if (!showTimes.every(inExhibitHours)) throw scheduleError("marionette showtimes");
  const showList = new Intl.ListFormat("en-US").format(showTimes);

  const programs = new Map();
  schedule.forEach(({ tag, text }, index) => {
    const heading = tag === "p" ? null : text.match(DAY_HEADING);
    if (!heading) return;
    const [, weekday, month, day] = heading;
    const date = dateFor(year, month, day, weekday);
    const program = schedule[index + 1]?.text.match(/^(\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?):\s*(\S.*)$/i);
    if (!program || date < first || date > last || programs.has(date)) throw scheduleError("dated programs");
    const programTime = clockFor(program[1]);
    if (!inExhibitHours(programTime)) throw scheduleError("program times");
    const programName = program[2].replace(/\s*\|\s*/g, " — ").replace(/\s+([,.])/g, "$1").replace(/\.$/, "");
    programs.set(date, `The ${programTime} program is ${programName}.`);
  });

  const occurrences = [];
  for (let date = first < today ? today : first; date <= last; date = addIsoDays(date, 1)) {
    occurrences.push({
      date, time, endTime,
      venue: venue[1], address: `${venue[2]}, Palo Alto, CA`,
      description: "See nativity scenes from around the world, with live marionette shows and evening performances.",
      // Keep the actual schedule visible when an event page leads with a blurb.
      attendanceNote: [
        `All-ages marionette shows at ${showList}.`,
        programs.get(date),
        freeParking ? "Free admission and parking." : "Free admission.",
      ].filter(Boolean).join(" "),
    });
  }
  return occurrences;
}
