import { LATEST_SEASON, CITY_GROUPS, sourceFor, type Program } from "./campFinder";
import { matchesAge } from "./campFormat";
import { buildGoogleCalendarUrl, compactDate } from "./calendarLink";

export function sourceFormat(url: string) {
  if (!URL.canParse(url)) return null;
  const parsed = new URL(url);
  if (/\.pdf$/i.test(parsed.pathname)) return "PDF";
  if (/(?:^|\.)(?:heyzine\.com|cld\.bz|cloudbz\.com|hflip\.co)$/i.test(parsed.hostname)) return "flipbook";
  return null;
}

function directRegistration(url: string): boolean {
  if (!URL.canParse(url)) return false;
  const { hostname, pathname } = new URL(url);
  if (sourceFormat(url)) return false;
  return /(?:^|\.)(?:activecommunities\.com|rec1\.com|myvscloud\.com|ultracamp\.com|campbrainregistration\.com|jumbula\.com)$/i.test(hostname)
    || /\/(?:register|registration)(?:\/|$)/i.test(pathname);
}

// These official city entry points redirect to their recreation catalogs.
const BROCHURE_PORTALS: Record<string, string> = {
  "city-of-campbell": "https://www.campbellca.gov/register",
  "city-of-morgan-hill": "https://www.mhparksandrec.com",
};

export function campRegistration(p: Program) {
  const registration = sourceFor(p, "registration")?.url;
  const direct = [registration, p.url].find((url) => url && directRegistration(url));
  const portal = sourceFormat(p.url) ? BROCHURE_PORTALS[p.operatorSlug] : undefined;
  if (direct) return { href: direct, label: "Registration page" };
  if (portal) return { href: portal, label: "City registration portal" };
  return null;
}

function agesOverlap(program: Program, candidate: Program) {
  if (!program.ages) return true;
  if (!candidate.ages) return false;
  const a = program.ages;
  const b = candidate.ages;
  const aStartsAt = a.min + (a.unit === "grades" ? 5 : 0);
  const bStartsAt = b.min + (b.unit === "grades" ? 5 : 0);
  return matchesAge([a.min, a.max], a.unit === "grades", bStartsAt)
    || matchesAge([b.min, b.max], b.unit === "grades", aStartsAt);
}

export function similarCamps(p: Program, limit = 6): Program[] {
  const city = CITY_GROUPS.find((group) => group.slug === p.citySlug);
  const filtered = (city?.programs ?? []).filter((candidate) => (
    candidate.id !== p.id &&
    candidate.name !== p.name &&
    candidate.topics.some((topic) => p.topics.includes(topic)) &&
    agesOverlap(p, candidate)
  ));
  const score = (candidate: Program) =>
    (candidate.term === p.term ? 8 : 0) +
    (candidate.operatorSlug !== p.operatorSlug ? 6 : 0) +
    (candidate.season === LATEST_SEASON && candidate.sessions.length > 0 ? 5 : 0) +
    (candidate.topics[0] === p.topics[0] ? 3 : 0) +
    candidate.topics.filter((topic) => p.topics.includes(topic)).length;
  const found = new Set<string>();
  return filtered.sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name))
    .filter((candidate) => {
      const key = candidate.operatorSlug + ":" + candidate.name;
      if (found.has(key)) return false;
      found.add(key);
      return true;
    }).slice(0, limit);
}

const icsText = (value: string) => value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([;,])/g, "\\$1");

// RFC 5545 folds long lines at 75 octets. Count UTF-8 bytes so accented
// program names survive import into calendar apps.
function foldIcsLine(line: string) {
  const encoder = new TextEncoder();
  let bytes = 0;
  let result = "";
  for (const char of line) {
    const length = encoder.encode(char).length;
    if (bytes + length > 75) {
      result += "\r\n ";
      bytes = 1;
    }
    result += char;
    bytes += length;
  }
  return result;
}

export function registrationReminder(p: Program, openDate: string, registrationUrl: string) {
  const title = p.name + " registration opens";
  const reminder = "Registration opens today. Check " + p.operator + " for the opening time.\n" + registrationUrl;
  const date = compactDate(openDate);
  const google = buildGoogleCalendarUrl({ title, date: openDate, description: reminder });
  if (!date || !google) return null;
  const timestamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const calendar = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//South Bay Today//Camp Finder//EN",
    "BEGIN:VEVENT",
    "UID:" + p.id + "-registration-" + date + "@southbaytoday.org",
    "DTSTAMP:" + timestamp,
    "DTSTART;VALUE=DATE:" + date,
    "SUMMARY:" + icsText(title),
    "DESCRIPTION:" + icsText(reminder),
    "URL:" + registrationUrl,
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT12H", "DESCRIPTION:" + icsText(title), "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", "",
  ].map(foldIcsLine).join("\r\n");
  return {
    ics: "data:text/calendar;charset=utf-8," + encodeURIComponent(calendar),
    google,
  };
}
