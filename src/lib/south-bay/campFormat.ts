// ---------------------------------------------------------------------------
// South Bay Today — Camp Finder display helpers
// ---------------------------------------------------------------------------
// Pure formatting shared by the /camps directory island and the static camp
// pages. No data imports here: the island ships this module, so it must stay
// small (the data itself arrives as camp-finder-index.json in the island and
// camp-finder.json at build time; see scripts/lib/camp-finder.mjs).

import { formatCampDateRange, formatCampSessions, sessionDays, sessionWeeks } from "./campSchedule.mjs";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const TOPIC_LABELS: Record<string, string> = {
  stem: "STEM",
  sports: "Sports",
  arts: "Arts",
  general: "All-around",
  animals: "Animals",
  academic: "Academic",
  adventure: "Adventure",
  nature: "Nature",
  culinary: "Cooking",
  music: "Music",
  swim: "Swim",
  language: "Language",
  faith: "Faith-based",
  "special-needs": "Special needs",
};

/** The illustration for an interest: one committed WebP per topic in
 *  public/images/camps/ (scripts/camps/generate-camp-art.mjs). */
export const TOPIC_ART = (topic: string): string => `/images/camps/${topic in TOPIC_LABELS ? topic : "general"}.webp`;

const NAME_ART: Array<[RegExp, string]> = [
  [/\b(?:sail(?:ing)?|kayak(?:ing)?|paddl(?:e|ing)|surf(?:ing)?|windsurf(?:ing)?|swim(?:ming)?|div(?:e|ing)|water polo|aquatics?|rowing|canoe(?:ing)?)\b/i, "swim"],
  [/\b(?:climb(?:ing)?|ropes course|zip ?lin(?:e|ing)|camping|backpacking)\b/i, "adventure"],
  [/\b(?:martial arts|karate|taekwondo|judo|kung fu|soccer|basketball|baseball|softball|tennis|volleyball|golf|fencing|gymnastics|lacrosse|football|hockey|cheer(?:leading)?|track and field)\b/i, "sports"],
  [/\b(?:art camp|art beat|fine art|painting|drawing|ceramics?|pottery|crafts?|theat(?:er|re)|drama|acting|dance)\b/i, "arts"],
  [/\b(?:cook(?:ing)?|chefs?|bak(?:e|ing)|culinary|kitchen)\b/i, "culinary"],
  [/\b(?:robots?|robotics|coding|programming|engineer(?:ing)?|lego|minecraft|3d|drones?|science|stem|math)\b/i, "stem"],
  [/\b(?:chess|debate|writing|reading|spelling|tutoring|speech)\b/i, "academic"],
  [/\b(?:music|guitar|piano|drums?|choir|ukulele|violin|singing|rock band)\b/i, "music"],
  [/\b(?:horse(?:back)?|equestrian|farm|zoo|animal|veterinary|pet)s?\b/i, "animals"],
  [/\b(?:hik(?:e|ing)|nature|outdoors?|garden(?:ing|s)?|ecology|wildlife|naturalist)\b/i, "nature"],
];

/** Use a provider's specific topic; the name can clarify a broad category. */
export function artTopic(name: string, topics: string[]): string | undefined {
  const primary = topics[0];
  if (primary && !["general", "sports"].includes(primary)) return primary;
  const title = name.replace(/\b(?:the )?art of\b/gi, "");
  const namedTopic = NAME_ART.find(([pattern]) => pattern.test(title))?.[1];
  if (primary === "sports" && namedTopic !== "swim" && namedTopic !== "adventure") return primary;
  return namedTopic ?? primary;
}

/** Each interest's color from the SBT day arc; camps.css maps the name to a
 *  token (data-color="…"), so tiles, cards and page heads agree. */
export const TOPIC_COLOR: Record<string, "violet" | "coral" | "teal" | "gold" | "sunset"> = {
  stem: "violet",
  arts: "coral",
  sports: "teal",
  academic: "gold",
  adventure: "sunset",
  general: "violet",
  nature: "teal",
  music: "coral",
  animals: "gold",
  culinary: "sunset",
  swim: "teal",
  language: "violet",
  faith: "gold",
  "special-needs": "coral",
};

/** A city, interest or camp gets its own page once it has this many programs;
 *  below that the directory filter is the better destination. */
export const CITY_PAGE_MIN = 3;
export const TOPIC_PAGE_MIN = 3;
export const OPERATOR_PAGE_MIN = 2;

export type PricePer = "day" | "week" | "session";
export type CampTerm = "summer" | "winter-break" | "spring-break" | "in-service";

/** 61900 → "$619", 35550 → "$355.50", 117500 → "$1,175" */
export function formatCents(cents: number): string {
  const dollars = cents / 100;
  return dollars.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

/** [min, max, per] → "$619/week", "$588–$626/week" */
export function formatPriceRange(price: [number, number, PricePer] | undefined | null): string | null {
  if (!price) return null;
  const [min, max, per] = price;
  if (max === 0) return "Free";
  const amount = min === max ? formatCents(min) : `${formatCents(min)}–${formatCents(max)}`;
  return `${amount}/${per}`;
}

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split("-").map(Number);
  return [y, m, d];
}

// Non-breaking space between month and day, so "Jun 7–Aug 13" never wraps
// between "Jun" and "7".
const NBSP = "\u00a0";

/** "2027-07-12" → "Jul 12" */
export function monthDay(iso: string): string {
  const [, m, d] = parts(iso);
  return `${MONTHS[m - 1]}${NBSP}${d}`;
}

/** "2027-07-12" → "Jul 12, 2027" */
export function fullDate(iso: string): string {
  const [y, m, d] = parts(iso);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

/** "8:59 p.m. PT" from a Pacific "HH:MM" cutoff; "9 a.m. PT" on the hour. */
export function formatCutoffTime(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const hour = h % 12 || 12;
  return `${hour}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "a.m." : "p.m."} PT`;
}

/** One session: "Jul 12–16", "Jun 28–Jul 2", or a single day "Jul 12". */
export function formatRange(start: string, end: string): string {
  return formatCampDateRange(start, end);
}

/** Sessions as one short phrase for a card or list row. */
export function formatSessions(sessions: Array<[string, string]> | undefined, season: number): string {
  return formatCampSessions(sessions, season);
}

export function sessionLength(start: string, end: string): string {
  const days = sessionDays(start, end);
  if (!Number.isFinite(days) || days < 1) return "";
  const weeks = sessionWeeks(days);
  if (weeks && weeks > 1) return `${weeks} weeks`;
  return days === 1 ? "1 day" : `${days} days`;
}

/** A camp's published ages: [7, 9], or [12, null] when it gives only a minimum. */
export type AgeRange = readonly [number, number | null];

/** Some camps start partway through a year: 3.5 → "3½", 4.42 → "4 yr 5 mo". */
function ageText(years: number): string {
  const months = Math.round(years * 12);
  const [y, m] = [Math.floor(months / 12), months % 12];
  if (!m) return String(y);
  if (!y) return `${m} mo`;
  return m === 6 ? `${y}½` : `${y} yr ${m} mo`;
}

/** [7, 9] → "Ages 7–9"; [12, null] → "Ages 12 and up"; [4.42, 12] → "Ages 4 yr 5 mo to 12";
 *  grade ranges read "Grades K–5". */
export function formatAges(ages: AgeRange | undefined | null, grades = false): string {
  if (!ages) return "Ages not stated";
  const [min, max] = ages;
  if (grades) {
    const g = (n: number) => n < 0 ? "TK" : n === 0 ? "K" : String(n);
    if (max == null) return `Grade ${g(min)} and up`;
    return min === max ? `Grade ${g(min)}` : `Grades ${g(min)}–${g(max)}`;
  }
  const from = ageText(min);
  if (max == null) return `Ages ${from} and up`;
  return min === max ? `Age ${from}` : `Ages ${from}${from.endsWith("mo") ? " to " : "–"}${ageText(max)}`;
}

/** Published grades match the typical ages during that grade, e.g. K is
 * ages 5–6. A camp that starts at 4 years 5 months still matches a 4-year-old.
 * The finder can surface unstated ages separately. */
export function matchesAge(ages: AgeRange | null | undefined, grades: boolean | undefined, age: number): boolean {
  if (!ages || !Number.isFinite(age)) return false;
  const [min, max] = ages;
  const top = max ?? Infinity;
  return grades ? age >= min + 5 && age <= top + 6 : age >= Math.floor(min) && age <= top;
}

/** A dated listing whose last session hasn't ended yet. */
export function hasUpcomingSession(sessions: ReadonlyArray<readonly [string, string]> | undefined, todayIso: string): boolean {
  return !!sessions?.some(([, end]) => end >= todayIso);
}

/** Registration line for a reader on `todayIso`, or null when nothing useful
 *  is posted (or the dates have passed). */
export function formatRegistration(
  opens: string | undefined,
  deadline: string | undefined,
  todayIso: string,
  deadlineTime?: string,
): string | null {
  if (opens && opens > todayIso) return `Registration opens ${fullDate(opens)}`;
  if (deadline && deadline >= todayIso) return `Register by ${fullDate(deadline)}${deadlineTime ? `, ${formatCutoffTime(deadlineTime)}` : ""}`;
  if (opens) return `Registration opened ${fullDate(opens)}`;
  return null;
}

/** Does any session overlap the Monday–Friday week starting `weekStart`? */
export function runsDuringWeek(sessions: Array<[string, string]> | undefined, weekStart: string, weekEnd: string): boolean {
  return !!sessions?.some(([start, end]) => start <= weekEnd && end >= weekStart);
}
