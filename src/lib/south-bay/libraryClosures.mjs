import { isMilpitasBingoVisit } from "./eventSourceFacts.mjs";
import { parseMinutes } from "./timeHelpers.ts";

// Recurring programs can remain in BiblioCommons after a library posts its
// holiday hours. Use confirmed branch hours first. The regional fallback
// keeps explicitly holiday-themed events that may be special programs.

export const LIBRARY_CLOSURE_DATES = {
  "2026-05-25": ["memorial day"],
  "2026-07-04": ["independence day", "july 4", "4th of july", "fourth of july"],
  "2026-09-07": ["labor day"],
  "2026-11-11": ["veterans day", "veteran's day"],
  "2026-11-26": ["thanksgiving"],
  "2026-11-27": ["thanksgiving", "black friday"],
  "2026-12-24": ["christmas"],
  "2026-12-25": ["christmas"],
  "2026-12-31": ["new year"],
  "2027-01-01": ["new year"],
  "2027-01-18": ["mlk", "martin luther king", "king day"],
  "2027-02-15": ["presidents day", "presidents' day"],
};

const LIBRARY_SOURCE_PATTERNS = [
  /^San Jose Public Library$/i,
  /^Santa Clara County Library$/i,
  /^Palo Alto City Library$/i,
  /^Mountain View Public Library$/i,
  /^Sunnyvale Public Library$/i,
];

function isLibraryEvent(event) {
  const source = event.source || "";
  if (LIBRARY_SOURCE_PATTERNS.some((re) => re.test(source))) return true;
  const venue = event.venue || "";
  return /\bLibrary\b/i.test(venue);
}

function isHolidayEve(date) {
  return date === "2026-12-24" || date === "2026-12-31";
}

// An event may finish at closing time. If the start is unknown and the
// end does not rule it out, defer to the regional holiday filter.
function conflictsWithFivePmClose({ time, endTime }) {
  const closing = 17 * 60;
  const start = parseMinutes(time);
  const end = parseMinutes(endTime);
  if (end !== null && end > closing) return true;
  return start === null ? null : start >= closing;
}

// Santa Clara County Library District posts 5 PM closings on both eves.
// Only apply district hours to its own branches in our coverage area.
// https://sccld.org/closed/
function countyLibraryClosure(event) {
  const { date, venue, virtual } = event;
  if (!isHolidayEve(date) && date !== "2026-12-25" && date !== "2027-01-01") return null;
  if (virtual) return false;
  if (!/^(?:Campbell|Cupertino|Los Altos|Milpitas|Saratoga|Woodland) Library$/i.test(venue)) return null;
  // The verified all-day reading program follows branch hours on both eves.
  if (isHolidayEve(date) && isMilpitasBingoVisit(event)) return false;
  return isHolidayEve(date) ? conflictsWithFivePmClose(event) : true;
}

// The winter break covers only three branches. Mitchell Park and Rinconada
// have shorter hours on both eves. All five list March 28 as closed all day.
// https://library.cityofpaloalto.org/blogs/post/special-holiday-hours/
// https://library.cityofpaloalto.org/locations/D/
// https://library.cityofpaloalto.org/locations/R/
function paloAltoClosure(event) {
  const { date, venue, virtual } = event;
  const winterBreak = date >= "2026-12-24" && date <= "2027-01-01";
  if (!winterBreak && date !== "2027-03-28") return null;

  // Library-sponsored programs can also meet online or at a different site.
  if (virtual) return false;
  if (/^(?:Downtown|College Terrace|Children['’]s) Library$/i.test(venue)) return true;
  if (!/^(?:Mitchell Park|Rinconada) Library$/i.test(venue)) return false;
  if (isHolidayEve(date)) return conflictsWithFivePmClose(event);
  return date === "2026-12-25" || date === "2027-01-01" || date === "2027-03-28";
}

export function shouldDropLibraryEventOnClosure(event) {
  if (!event || !event.date) return false;
  // San José closes on New Year's Day. The regional December 31 rule
  // would hide branch programs and King Library's university exhibits.
  // https://www.sjpl.org/holidays/
  if (event.date === "2026-12-31") {
    if (event.source === "San Jose Public Library" && event.city === "san-jose"
        && /\bLibrary$/i.test(event.venue)) return false;
    if (event.source === "SJSU Events" && /^King Library(?:,|$)/i.test(event.venue)) return false;
  }
  if (event.source === "Palo Alto City Library") {
    const closed = paloAltoClosure(event);
    if (closed !== null) return closed;
  }
  if (event.source === "Santa Clara County Library") {
    const closed = countyLibraryClosure(event);
    if (closed !== null) return closed;
  }
  const themes = LIBRARY_CLOSURE_DATES[event.date];
  if (!themes) return false;
  if (!isLibraryEvent(event)) return false;
  const text = (
    (event.title || "") + " " + (event.description || "")
  ).toLowerCase();
  return !themes.some((kw) => text.includes(kw));
}

export function filterClosedLibraryEvents(events) {
  const dropped = [];
  const kept = events.filter((e) => {
    if (shouldDropLibraryEventOnClosure(e)) {
      dropped.push(e);
      return false;
    }
    return true;
  });
  return { kept, dropped };
}
