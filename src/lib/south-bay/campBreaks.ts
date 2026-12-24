// ---------------------------------------------------------------------------
// South Bay Today — which camps belong to which school break
// ---------------------------------------------------------------------------
// The rules behind /camps/winter-break, /camps/spring-break and
// /camps/school-days-off, and the city pages under them. Every rule takes the
// day as an argument: a session that has ended is never current, so the pages
// follow the calendar from one build to the next.
//
// No camp data and no extensionless imports here: astro.config.mjs and
// scripts/lib/camp-finder.mjs load this file with plain Node.

import type { Program } from "./campFinder";
import { formatRange, fullDate, monthDay, type CampTerm } from "./campFormat.ts";
import { NAMED_HOLIDAYS, holidayOn } from "./holidays.ts";

export type BreakSlug = "winter-break" | "spring-break" | "school-days-off";

export interface SchoolBreak {
  /** Its address under /camps. scripts/lib/camp-finder.mjs keeps camp ids off these. */
  slug: BreakSlug;
  /** What the camp data calls it. */
  term: CampTerm;
  name: string;
  /** Its camps, in a heading or a sentence. */
  camps: string;
  /** The same in a short link. */
  link: string;
}

export const SCHOOL_BREAKS: readonly SchoolBreak[] = [
  { slug: "winter-break", term: "winter-break", name: "Winter break", camps: "Winter break camps", link: "Winter break camps" },
  { slug: "spring-break", term: "spring-break", name: "Spring break", camps: "Spring break camps", link: "Spring break camps" },
  { slug: "school-days-off", term: "in-service", name: "School days off", camps: "Camps for school days off", link: "School days off" },
];

/** A city gets its own page for a break once this many current programs run there. */
export const BREAK_CITY_PAGE_MIN = 12;

type Session = Program["sessions"][number];

// ── Calendar days, compared at midnight UTC ─────────────────────────────────

const DAY_MS = 86_400_000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const dayOfWeek = (iso: string) => new Date(iso).getUTCDay();
const isWeekday = (iso: string) => dayOfWeek(iso) % 6 !== 0;
const mondayOf = (iso: string) => isoDay(Date.parse(iso) - ((dayOfWeek(iso) + 6) % 7) * DAY_MS);

function daysIn({ start, end }: Session): string[] {
  const days = [];
  for (let t = Date.parse(start); t <= Date.parse(end); t += DAY_MS) days.push(isoDay(t));
  return days;
}

// ── Which programs a break lists ────────────────────────────────────────────

/** "5–8 p.m.": a drop-off evening, not a day of camp. */
const isEvening = (hours: string) => !hours.includes("a.m.") && /^(?:[4-9]|1[01])\b/.test(hours);

/** A program's sessions for one break. The sessions decide, not the program's
 *  own term: one listing can run in Presidents' Week and again in April. */
function sessionsFor(p: Program, { slug, term }: SchoolBreak): Session[] {
  const sessions = p.sessions.filter((s) => s.term === term);
  if (slug !== "school-days-off") return sessions;
  // The data files every one-day camp under "in-service", weekend clinics and
  // evening events included. Neither covers a day off from school.
  if (p.hours?.length && p.hours.every(isEvening)) return [];
  return sessions.filter((s) => daysIn(s).some(isWeekday));
}

type WinterPart = "december-break" | "presidents-week";

const winterPart = (iso: string): WinterPart =>
  ["02", "03"].includes(iso.slice(5, 7)) ? "presidents-week" : "december-break";

/** Without dates, only a name like "President's Day Camp" places a winter camp. */
function namedWinterPart(name: string): WinterPart | null {
  if (/\bpresident|\bski[- ]week|\bfebruary\b/i.test(name)) return "presidents-week";
  return /\bdecember\b|\bchristmas\b|\bholiday|\bnew year/i.test(name) ? "december-break" : null;
}

/** The Friday of a year's Presidents' Week. */
function presidentsWeekEnd(year: number): string {
  const monday = NAMED_HOLIDAYS.find((holiday) => holiday.id === "presidents-day")!.computeIso(year);
  return isoDay(Date.parse(monday) + 4 * DAY_MS);
}

/** The last day a listing without dates can still be about the break ahead. */
function lastDayWithoutDates(p: Program, slug: BreakSlug): string {
  if (slug === "spring-break") return `${p.season}-04-30`;
  if (slug === "winter-break" && namedWinterPart(p.name) === "presidents-week") return presidentsWeekEnd(p.season);
  return `${p.season}-12-31`;
}

/** Soonest first; listings without dates last. */
export function bySession(programs: Program[]): Program[] {
  const first = (p: Program) => p.sessions[0]?.start ?? "9999";
  return [...programs].sort((a, b) =>
    first(a).localeCompare(first(b)) || a.name.localeCompare(b.name) || a.city.localeCompare(b.city));
}

/**
 * One break's programs on `today`. `current` has the ones with a session still
 * ahead, and the ones whose dates aren't posted yet; `past` has the rest from
 * the last twelve months. Each keeps only this break's sessions, and a current
 * program only the sessions still ahead.
 */
export function breakLists(programs: Program[], slug: BreakSlug, today: string): { current: Program[]; past: Program[] } {
  const school = SCHOOL_BREAKS.find((b) => b.slug === slug)!;
  const yearAgo = `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`;
  const current: Program[] = [];
  const past: Program[] = [];
  for (const p of programs) {
    if (!p.sessions.length) {
      if (p.term === school.term && today <= lastDayWithoutDates(p, slug)) current.push(p);
      continue;
    }
    const sessions = sessionsFor(p, school);
    const ahead = sessions.filter((s) => s.end >= today);
    if (ahead.length) current.push({ ...p, term: school.term, sessions: ahead });
    else if (sessions.some((s) => s.end >= yearAgo)) past.push({ ...p, term: school.term, sessions });
  }
  return { current: bySession(current), past: bySession(past) };
}

export interface BreakPart {
  id: string;
  /** Null when the break is one list. */
  name: string | null;
  note?: string;
  programs: Program[];
}

/** Winter is two breaks to a parent, so its page is two lists. */
export function breakParts(slug: BreakSlug, programs: Program[]): BreakPart[] {
  if (slug !== "winter-break") return [{ id: "city", name: null, programs }];
  const inPart = (part: WinterPart | null) => programs.flatMap((p) => {
    if (!p.sessions.length) return namedWinterPart(p.name) === part ? [p] : [];
    const sessions = p.sessions.filter((s) => winterPart(s.start) === part);
    return sessions.length ? [{ ...p, sessions }] : [];
  });
  const starts = (part: BreakPart) => part.programs[0]?.sessions[0]?.start ?? "9999";
  return [
    { id: "december-break", name: "December break", note: "Also called Christmas break or the winter holidays.", programs: bySession(inPart("december-break")) },
    { id: "presidents-week", name: "Presidents’ Week", note: "Also called February break or ski week.", programs: bySession(inPart("presidents-week")) },
    { id: "no-dates", name: "Dates not posted yet", programs: bySession(inPart(null)) },
  ].filter((part) => part.programs.length).sort((a, b) => starts(a).localeCompare(starts(b)));
}

// ── Dates as the pages write them ───────────────────────────────────────────

/** "2027", or "2026–27" while a winter break still has both years ahead. */
export function breakYears(programs: Program[]): string | null {
  const years = programs.flatMap((p) => p.sessions.length
    ? p.sessions.flatMap((s) => [s.start.slice(0, 4), s.end.slice(0, 4)])
    : [String(p.season)]).sort();
  const [first, last] = [years[0], years.at(-1)];
  if (!first || !last) return null;
  return first === last ? first : `${first}–${last.slice(2)}`;
}

/** "Feb 15–19, 2027": the first day to the last, leaving out days before `from`. */
export function breakSpan(programs: Program[], from = ""): string | null {
  const sessions = programs.flatMap((p) => p.sessions);
  if (!sessions.length) return null;
  const first = sessions.map((s) => s.start).sort()[0];
  const start = first < from ? from : first;
  const end = sessions.map((s) => s.end).sort().at(-1)!;
  return start.slice(0, 4) === end.slice(0, 4)
    ? `${formatRange(start, end)}, ${end.slice(0, 4)}`
    : `${fullDate(start)} – ${fullDate(end)}`;
}

/** The choices a program answers to in its page's date filter: the Mondays of
 *  the weeks it runs, or for days off the days themselves. */
export function breakDates(p: Program, slug: BreakSlug, today: string): string[] {
  const days = p.sessions.flatMap(daysIn).filter((day) => day >= today);
  return [...new Set(slug === "school-days-off" ? days.filter(isWeekday) : days.map(mondayOf))].sort();
}

/** "MLK Day" for a public holiday, else null. */
export function holidayName(iso: string): string | null {
  const holiday = holidayOn(iso);
  return holiday?.federal ? holiday.label.replace("'", "’") : null;
}

/** "Week of Apr 5", or "Mon, Jan 18 (MLK Day)" for a day off. */
export function breakDateLabel(iso: string, slug: BreakSlug): string {
  if (slug !== "school-days-off") return `Week of ${monthDay(iso)}`;
  const holiday = holidayName(iso);
  return `${WEEKDAYS[dayOfWeek(iso)]}, ${monthDay(iso)}${holiday ? ` (${holiday})` : ""}`;
}

// ── City pages ──────────────────────────────────────────────────────────────

const citiesOf = (p: Program) => new Set([p.citySlug, ...(p.cities ?? [])]);

/** The cities with a page of their own for a break, given its current programs. */
export function breakCitySlugs(current: Program[]): Set<string> {
  const counts = new Map<string, number>();
  for (const p of current) for (const slug of citiesOf(p)) counts.set(slug, (counts.get(slug) ?? 0) + 1);
  return new Set([...counts].filter(([, count]) => count >= BREAK_CITY_PAGE_MIN).map(([slug]) => slug));
}

/**
 * City pages come and go: Sunnyvale can have twenty winter camps in December
 * and four in January. Every city without a page sends its address to the
 * county page, temporarily, since the next dates bring the city page back.
 */
export function breakCityRedirects(programs: Program[], today: string): Record<string, { status: 302; destination: string }> {
  const cities = new Set(programs.flatMap((p) => [...citiesOf(p)]));
  const redirects: Record<string, { status: 302; destination: string }> = {};
  for (const { slug } of SCHOOL_BREAKS) {
    const { current, past } = breakLists(programs, slug, today);
    if (!current.length && !past.length) continue;
    const pages = breakCitySlugs(current);
    for (const city of cities) {
      if (!pages.has(city)) redirects[`/camps/${slug}/${city}`] = { status: 302, destination: `/camps/${slug}` };
    }
  }
  return redirects;
}
