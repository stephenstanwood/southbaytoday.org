import { TECH_INTERACTIVE_SCHEDULE_URL } from "../../src/lib/south-bay/eventOccurrence.mjs";
import { isClockTime, normalizeClockTime } from "./clock-time.mjs";
import { addIsoDays } from "./dates.mjs";

const dayLabel = month => new Intl.DateTimeFormat("en-US", {
  weekday: "long", month, day: "numeric", timeZone: "UTC",
});
const WEEK_LABEL = dayLabel("long");
const HOLIDAY_LABEL = dayLabel("short");
const CLOCK = String.raw`\d{1,2}(?::\d{2})?\s*[ap]m`;
const HOURS = new RegExp(
  String.raw`^(${CLOCK})\s*(?:to|[-–—])\s*(${CLOCK})(?:\s*\(Member Hour (\d{1,2}(?::\d{2})?)\s*([ap]m)?\s*[-–—]\s*(${CLOCK})\))?$`,
  "i",
);

export async function navigateTechPage(page, url) {
  const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
  if (!response?.ok() || response.url() !== url || page.url() !== url) {
    const status = response?.status();
    if (!response?.ok()) throw new Error(status ? `HTTP ${status} at ${url}` : `No response from ${url}`);
    throw new Error(`Unexpected navigation away from ${url}`);
  }
}

function dailySchedule() {
  const days = [...document.querySelectorAll("main .accordion-split")].flatMap(split => {
    const heading = split.querySelector(":scope > .accordion-description h2");
    if (!heading) return [];
    const hours = heading.nextElementSibling?.textContent.trim() || "";
    const panels = [...split.querySelectorAll(".accordion-item")]
      .filter(item => item.querySelector(":scope > h3")?.textContent.trim() === "IMAX");
    const panel = panels.length === 1 ? panels[0].querySelector(".accordion-panel-content") : null;
    const films = panel ? [...panel.querySelectorAll(":scope > h4")].map(title => {
      // The clock stays in the first paragraph. A later paragraph can hold
      // the ticket link, until the next film heading.
      const paragraph = title.nextElementSibling;
      const links = [];
      for (let node = paragraph; node && !node.matches("h4"); node = node.nextElementSibling) {
        if (node.matches("a[href]")) links.push(node.href);
        for (const link of node.querySelectorAll("a[href]")) links.push(link.href);
      }
      return {
        title: title.textContent.trim(),
        clock: paragraph?.matches("p") ? paragraph.querySelector("strong")?.textContent.trim() : null,
        links,
      };
    }) : [];
    return [{ label: heading.textContent.trim(), hours, closed: /^closed$/i.test(hours), films }];
  });
  const holidayHours = [...document.querySelectorAll("main .wysiwyg-block-grid-item")].flatMap(section => {
    if (!/^special holiday hours\b/i.test(section.querySelector("h6")?.textContent.trim() || "")) return [];
    return [...section.querySelectorAll("p")].flatMap(p => p.innerText.split("\n").map(line => {
      const match = /^(.+?\d)\s*:\s*(.+)$/.exec(line.trim());
      if (!match) return null;
      const [, label, hours] = match;
      return { label, hours, closed: /^closed$/i.test(hours), holiday: true };
    }).filter(Boolean));
  });
  return [...days, ...holidayHours];
}

export async function readTechDailySchedule(page) {
  await navigateTechPage(page, TECH_INTERACTIVE_SCHEDULE_URL);
  return page.evaluate(dailySchedule);
}

export function techScheduleDays(schedule, today, { holiday = false } = {}) {
  // Match yearless labels to the posted rolling week and the two weeks of
  // holiday exceptions. The printed weekday must agree with the Pacific date.
  const labels = new Map();
  const formats = holiday ? [HOLIDAY_LABEL, WEEK_LABEL] : [WEEK_LABEL];
  for (let offset = 0; offset < (holiday ? 14 : 7); offset++) {
    const date = addIsoDays(today, offset);
    for (const format of formats) {
      const label = format.format(new Date(`${date}T00:00:00Z`)).toLowerCase();
      labels.set(label, date);
      labels.set(`${label}, ${date.slice(0, 4)}`, date);
    }
  }
  const days = new Map();
  for (const row of schedule) {
    if (Boolean(row.holiday) !== holiday) continue;
    const date = labels.get(row.label.toLowerCase().replace(/\./g, "").replace(/\s+/g, " ").trim());
    if (!date) continue;
    // A duplicate date block cannot establish a unique schedule.
    days.set(date, days.has(date) ? null : row);
  }
  return days;
}

export function techClockMinutes(time) {
  const [hour, minute, period] = time.split(/[: ]/);
  return (Number(hour) % 12) * 60 + Number(minute) + (period === "PM" ? 720 : 0);
}

function publicHours(row) {
  if (row?.closed) return { closed: true };
  const clocks = HOURS.exec(row?.hours?.replace(/\./g, "").replace(/\s+/g, " ") || "");
  if (!clocks) return null;
  const [, opening, closing, memberStart, memberPeriod, memberEnd] = clocks;
  const time = normalizeClockTime(memberEnd || opening);
  const endTime = normalizeClockTime(closing);
  if (![opening, time, endTime].every(isClockTime) || techClockMinutes(time) >= techClockMinutes(endTime)) return null;
  const openTime = normalizeClockTime(opening);
  if (memberStart && (normalizeClockTime(`${memberStart} ${memberPeriod || time.slice(-2)}`) !== openTime
      || techClockMinutes(time) <= techClockMinutes(openTime))) return null;
  return { time, endTime, openTime };
}

export function techPublicHoursByDay(schedule, today) {
  const week = techScheduleDays(schedule, today);
  const holidays = techScheduleDays(schedule, today, { holiday: true });
  const hours = new Map();
  for (const date of new Set([...week.keys(), ...holidays.keys()])) {
    const daily = publicHours(week.get(date));
    const holiday = publicHours(holidays.get(date));
    if (daily?.closed || holiday?.closed) {
      hours.set(date, { closed: true });
      continue;
    }
    const ambiguous = week.get(date) === null || holidays.get(date) === null
      || (daily && holiday && (daily.endTime !== holiday.endTime
        || (daily.time !== holiday.openTime && daily.time !== holiday.time)));
    // The date-specific holiday note may delay public entry for a member hour.
    hours.set(date, ambiguous ? null : (holiday || daily));
  }
  return hours;
}
