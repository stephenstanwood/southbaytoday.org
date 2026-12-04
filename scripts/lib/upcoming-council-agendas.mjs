import { agendaBodyLines, parseAgendaOutline } from "./agenda-outline.mjs";
import { stripHtml } from "./event-html.mjs";
import { extractPrimeGovAgendaItems, normalizeMeetingTime } from "./civic-meetings.mjs";

// Phrases that indicate a boilerplate/procedural agenda item to skip
const SKIP_PREFIXES = [
  "please scroll", "for live translation", "any member of the public",
  "you may speak", "to speak online", "by email", "members of the public", "to request",
  "the levine act", "how to", "fill out a", "each speaker", "notice to the public",
  "all public records", "page break", "open forum",
];
const SKIP_EXACT = new Set([
  "call to order", "roll call", "pledge of allegiance", "invocation",
  "adjournment", "closed session", "open session", "recess",
  "orders of the day", "postponements and orders of the day",
  "closed session report", "consent calendar", "end of consent calendar",
  "land use consent calendar", "ceremonial items", "strategic support",
  "public safety services", "transportation & aviation services",
  "environmental & utility services", "neighborhood services",
  "community & economic development", "redevelopment – successor agency",
  "land use", "land use - regular agenda", "regular agenda", "open forum",
  "adjournment recognition", "public hearings", "special meeting",
  "closed session, call to order in council chambers",
  "american disability act", "public comment in person only",
  "public comment", "public hearing",
  "final adoption of ordinances", "final adoption of ordinances.",
  "first reading of ordinances", "first reading of ordinances.",
]);

// Prefixes that indicate procedural/non-substantive items
const SKIP_STARTS_WITH = [
  "call to order", "roll call", "regular session,", "closed session,",
  "morning session,", "afternoon session,", "evening session,",
  "public comment", "subject:  conference with legal counsel",
  "subject:  conference with real property",
  // Invocation: drop the heading itself ("Invocation (District 5)") and the
  // clergy speaker line that often follows it (Father/Pastor/Rabbi/...).
  "invocation",
];

// Patterns matching purely procedural items that should never count as
// substantive even when their wording sneaks past the prefix lists.
const SKIP_REGEX = [
  // "Approval of [date] City Council meeting minutes" — pure ratification
  /^(?:approval of|approve)\s+(?:[\p{L}\p{N} ,.’'()/-]+?\s+)?minutes\b/iu,
  /^minutes of (?:the )?(?:(?:city|town) council|(?:regular|special|adjourned) meeting)\b/i,
  /^approv(?:e|ing) (?:the )?payment of bills and claims\b/i,
  /^monthly investment transactions report\b/i,
  /^remarks from (?:newly elected|outgoing)\b/i,
  /^recognition of outgoing\b/i,
  /^presentation (?:of a (?:proclamation|commendation)|to outgoing)\b/i,
  // "Monthly Treasurer's Report / Investment Report" — recurring filings
  /\bmonthly treasurer[’']?s\s+(?:investment\s+)?report\b/i,
  // Brown Act closed-session boilerplate without a "Subject:" wrapper.
  // Mountain View posts these as bare titles, e.g.
  // "Conference with Real Property Negotiator (California Government Code §54956.8)".
  /^conference with (?:legal counsel|real property|labor)/i,
  // Closed-session procedure. The council convening, or citing the Brown Act
  // section it is convening under, is not public business — Sunnyvale's Aug 25
  // agenda is nothing but these, and "Convene to Closed Session" shipped as the
  // city's lead civic highlight for the week.
  /^convene to closed session\b/i,
  /^closed session held pursuant to\b/i,
  /^adjourn(?:ment)? (?:from|to) closed session\b/i,
  // Any "Adjourn ..." line ("Adjourn Special Meeting", "Adjourn in memory of").
  // SKIP_EXACT only catches the bare word "adjournment".
  /^adjourn\b/i,
  // Sunnyvale's how-to-participate block is posted as one unnumbered item per
  // heading — "In person public comment:", "Online participation:", "Written
  // public comment:", "Public review of items:", "Planning a presentation for
  // a City Council meeting?" — none of which start with "public comment", so
  // the prefix lists missed them and "In person public comment:" shipped as
  // the city's lead civic highlight for Sep 19, 2026. A short label that ends
  // in a colon is a heading, never a business item.
  /^[^.?!]{0,60}:$/,
  /^(?:in[- ]person|online|written|virtual|remote|hybrid) (?:public )?(?:comment|participation)\b/i,
  /^planning (?:a presentation|to provide materials)\b/i,
  /^translation link\b/i,
  /americans with disabilities act\b|\(ada\) notice\b/i,
  // Personnel matters heard in closed session. Mountain View posts the bare
  // Brown Act title with no "Conference with" prefix, so the rule above misses
  // it: "Public Employee Performance Evaluation (California Government Code
  // §54957(b)(1))" was the city's only listed item and became its highlight.
  /^public (?:employee|employment)\b/i,
  /government code\s*§?\s*(?:section\s*)?5495[6-9]/i,
  // Standing procedural report slots that appear on every agenda: excused
  // absences, councilmember travel reports, liaison reports, and the manager's
  // verbal report. Recurring housekeeping, never news.
  /^(?:mayor and )?council(?:member)?s? (?:excused absence|travel report)/i,
  /^report (?:from|of) the (?:council liaison|city manager|city attorney|mayor)\b/i,
  /^(?:city )?council travel reports?\b/i,
  // "Public Participation and Access" — the how-to-attend block, sibling of the
  // "public comment" prefix already listed above.
  /^public participation\b/i,
  // Section banners like "CONSENT CALENDAR (Items 5-18)" that escape the
  // all-caps filter because of the parenthetical.
  /^consent calendar\s*\(/i,
  /^closed session\s*\(/i,
  /^public hearings?\s*\(/i,
  // Clergy invocation speaker lines. These are people's names attached to a
  // church/temple/congregation — e.g. "Father Hugo Rojas, Our Lady of
  // Guadalupe Church". Drop them; they are not agenda business.
  /^(?:father|reverend|rev\.|pastor|rabbi|imam|bishop|deacon|chaplain|minister|monsignor|sister|brother)\b[^.]*?,\s*(?:[a-z' ]+ )?(?:church|temple|synagogue|mosque|congregation|parish|chapel|cathedral|fellowship|ministr(?:y|ies))\b/i,
  // San José meta-procedural explainer attached to most agendas — text
  // describing how items get added/dropped, not actual business.
  /^items?\s+recommended\s+to\s+be\s+(?:added|dropped|deferred)/i,
  // San José boilerplate translation/interpretation block. Two heading
  // variants appear on different agendas — "Language Access Information:"
  // (how to request written translation) and "Language Access
  // Instructions / Instrucciones de interpretación / Hướng dẫn diễn giải"
  // (the trilingual live-interpretation explainer). Both are agenda
  // boilerplate, not business items.
  /^language access (?:information|instructions|and translation)\b/i,
  // The Spanish/Vietnamese halves of the trilingual block sometimes lead
  // when the English heading is split off — match those defensively.
  /^instrucciones de interpretaci[óo]n\b/i,
  /^h[ưu][ớo]ng d[ẫa]n di[ễe]n gi[ảa]i\b/i,
  // Payment ratification — recurring consent items, not news. Catches:
  //   "Approve the List(s) of Claims and Bills..." (Sunnyvale)
  //   "Ratifying Accounts Payable for the periods..." (Cupertino)
  /^approve the list\(?s?\)? of claims and bills\b/i,
  /^ratifying accounts payable\b/i,
  // "Receipt of [Audit|Treasurer's|Quarterly Treasurer's] Report" — quarterly
  // and annual financial filings the council just acknowledges receipt of.
  /^receipt of (?:single audit|the treasurer'?s|treasurer'?s|quarterly treasurer'?s)\b/i,
  // Items annotated "- DEFERRED TO MM/DD/YYYY PER ADMINISTRATION" aren't
  // happening at the current meeting — drop them from the preview.
  /\s[-–]\s*deferred\s+to\b[^.]*\bper\s+administration\b/i,
  // Section-banner items like "Closed Session Agenda", "Land Use Agenda",
  // "Consent Agenda" — these are navigation headers, not business items.
  /^(?:closed session|public hearings?|consent|regular|land use|ceremonial|strategic support|special order(?:s)? of business)\s+agenda$/i,
];

// Clean vendor formatting before applying length and procedural filters.
export function cleanAgendaTitle(value) {
  return String(value ?? "").split(/\r?\n/)[0]
    .replace(/^\s*subject:\s*/i, "")
    .replace(/\s*[-–—]\s*to be heard\b.*$/i, "")
    .replace(/\s*\((?:staff )?contacts?:[^)]+\)\s*$/i, "")
    .replace(/\s*\((?:(?:resolution|ordinance|introduction of ordinance)[ /]+)?roll call vote\)?\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function isSubstantiveItem(value) {
  const title = cleanAgendaTitle(value);
  if (title.length < 20 || title.length > 300) return false;
  const lower = title.toLowerCase();
  return !SKIP_EXACT.has(lower)
    && !SKIP_PREFIXES.some((prefix) => lower.startsWith(prefix))
    && !SKIP_STARTS_WITH.some((prefix) => lower.startsWith(prefix))
    && !SKIP_REGEX.some((re) => re.test(title))
    && !(title === title.toUpperCase() && /[A-Z]/.test(title))
    && !/^https?:\/\//i.test(title)
    && !(/^\d/.test(title) && title.length < 40);
}

export function agendaPreview(titles) {
  const clean = [...new Set(titles.map(cleanAgendaTitle))].filter(isSubstantiveItem);
  return clean.slice(0, 5).map((title, index) => ({ title, sequence: index + 1 }));
}

/** Legistar's public meeting page when the EventItems API is behind. */
export function extractLegistarPublicTitles(html, date) {
  const printed = stripHtml(html.match(/<span\b[^>]*id="[^"]*_lblDate"[^>]*>([\s\S]*?)<\/span>/i)?.[1]);
  const [year, month, day] = date.split("-");
  const [seenMonth, seenDay, seenYear] = printed.split("/").map(Number);
  if (seenMonth !== Number(month) || seenDay !== Number(day) || seenYear !== Number(year)) return [];

  return Array.from(html.matchAll(/<tr\b[^>]*id="[^"]*_gridMain_ctl00__\d+"[^>]*>([\s\S]*?)<\/tr>/gi), ([, row]) => {
    const cells = Array.from(row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi), ([, cell]) => stripHtml(cell));
    // File number, version and agenda number precede the legislation type and title.
    return cells.length >= 6 ? cells[5] : "";
  }).filter(Boolean);
}

/** Saratoga also publishes unnumbered special-meeting agendas in this layout. */
export function extractPdfAgendaTitles(text) {
  const numbered = parseAgendaOutline(text);
  if (numbered.length) return numbered.map(({ title }) => title);
  const lines = agendaBodyLines(text);
  const start = lines.findIndex((line) => /^agenda items$/i.test(line));
  if (start < 0) return [];
  return lines.slice(start + 2).flatMap((line, index) => /^recommended actions?:?$/i.test(line)
    ? [lines[start + index + 1]] : []);
}

const pacificDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" });
const pacificClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "America/Los_Angeles", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

/** Match an already-acquired PrimeGov HTML document to a confirmed city slot. */
export function extractPrimeGovPreview(html, meeting) {
  if (!meeting?.startTime) return [];
  const content = html.match(/<div\b[^>]*id=["']MeetingContents["'][^>]*>([\s\S]*)/i)?.[1];
  if (!content) return [];
  const header = content.split(/<td\b[^>]*class=["']number-cell["']/i)[0];
  const title = stripHtml(header.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]);
  const stamp = title.match(/^(.*?)\s+-\s+(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}:\d{2}):\d{2}\s+([AP]M)$/i);
  if (!stamp) return [];
  const [, body, month, day, year, clock, meridiem] = stamp;
  const normalizeBody = (value) => value.toLowerCase().replace(/\bregular\s+/g, "").replace(/\s+meeting$/, "").trim();
  if (normalizeBody(body) !== normalizeBody(meeting.bodyName)) return [];

  // The HTML title uses UTC; the agenda's own printed date is Pacific.
  const time = normalizeMeetingTime(`${clock} ${meridiem}`);
  if (!time) return [];
  const utc = new Date(`${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}T${time}:00Z`);
  if (!Number.isFinite(utc.getTime()) || pacificDate.format(utc) !== meeting.date || pacificClock.format(utc) !== meeting.startTime) return [];
  const printed = new Date(meeting.date).toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
  });
  const headerText = stripHtml(header).replace(/\b([A-Z][a-z]+) 0([1-9]),/g, "$1 $2,");
  if (!headerText.includes(printed)) return [];
  return agendaPreview(extractPrimeGovAgendaItems(content).map(({ title }) => title));
}

/** Keep an acquired preview only while the city's same dated slot is still confirmed. */
export function withPrimeGovPreview(meeting, { agendaHtml, previousMeeting } = {}) {
  if (!meeting?.startTime) return meeting;
  if (agendaHtml !== undefined) {
    const agendaItems = extractPrimeGovPreview(agendaHtml, meeting);
    if (agendaItems.length) return { ...meeting, agendaItems, agendaSource: "primegov-html" };
  }
  const sameSlot = previousMeeting?.agendaSource === "primegov-html"
    && previousMeeting.date === meeting.date && previousMeeting.startTime === meeting.startTime
    && previousMeeting.url === meeting.url && previousMeeting.bodyName === meeting.bodyName;
  return sameSlot ? { ...meeting, agendaItems: previousMeeting.agendaItems, agendaSource: "primegov-html" } : meeting;
}
