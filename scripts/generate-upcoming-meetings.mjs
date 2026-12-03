#!/usr/bin/env node
/**
 * generate-upcoming-meetings.mjs
 *
 * Reads official feeds and public calendars to find each South Bay city's
 * next scheduled council meeting and writes the results to
 * src/data/south-bay/upcoming-meetings.json.
 *
 * Also fetches the top substantive agenda items for each meeting so the
 * Government tab can show a forward-looking preview of what's on the docket.
 *
 * Run: node scripts/generate-upcoming-meetings.mjs
 */

import { join, dirname, resolve } from "path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "url";
import { writeFileAtomic } from "./lib/io.mjs";
import {
  confirmMeeting,
  escribeMeetingUrl,
  escribePost,
  isCancelledLegistarEvent,
  isClosedSessionMeeting,
  legistarEventBodyName,
  legistarMeetingUrl,
  normalizeMeetingTime,
  onlyConfirmedMeetings,
  parseCivicEngageAgendaLinks,
  pdfTextLines,
  pickCivicClerkMeeting,
  ptDateISO,
  resolvePublicStart,
} from "./lib/civic-meetings.mjs";
import { fetchLosGatosMeeting, LOS_GATOS_PROVIDER } from "./lib/los-gatos-meetings.mjs";
import {
  compareCouncilMeetings,
  fetchCampbellCalendar,
  fetchCampbellCouncilSchedule,
  fetchLegistarCalendar,
  fetchPaloAltoMeeting,
  fetchSaratogaCouncilSchedule,
  hasCupertinoPublicBlock,
  inCouncilWindow,
  isCancelledCalendarSlot,
} from "./lib/upcoming-council-calendars.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = join(__dirname, "..", "src", "data", "south-bay", "upcoming-meetings.json");

const UA = "SouthBaySignal/1.0 (stanwood.dev; public civic data aggregator)";

export const LEGISTAR_CITIES = [
  {
    city: "san-jose", client: "sanjose", site: "sanjose", body: "City Council",
    departmentCalendar: "https://sanjose.legistar.com/DepartmentDetail.aspx?G=920296E4-80BE-4CA2-A78F-32C5EFCF78AF&GUID=ACCCCFF5-F14A-4E1A-8540-9065F45A8A90&ID=21676",
  },
  { city: "mountain-view", client: "mountainview", site: "mountainview", body: "City Council" },
  { city: "sunnyvale",     client: "sunnyvaleca",  site: "sunnyvaleca",  body: "City Council" },
  {
    city: "cupertino", client: "cupertino", site: "cupertino", body: "City Council",
    departmentCalendar: "https://cupertino.legistar.com/DepartmentDetail.aspx?GUID=759DE527-B7CF-4B4C-88AB-B83875AB732D&ID=22534",
  },
  { city: "santa-clara",   client: "santaclara",   site: "santaclara",   body: "City Council and Authorities Concurrent" },
];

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
  /\bapproval of (?:the )?(?:[a-z\d ,]+ )?(?:meeting )?minutes\b/i,
  // "Monthly Treasurer's Report / Investment Report" — recurring filings
  /\bmonthly treasurer'?s\s+(?:investment\s+)?report\b/i,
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

// Strip raw addresses, Brown Act teleconference disclosures, and noise from
// scraped Legistar EventLocation strings so they render as a short venue label.
function cleanLocation(raw) {
  if (!raw) return null;
  let s = String(raw).trim();

  // Strip Brown Act teleconference compliance disclosures
  s = s.replace(/[;,]?\s*(and\s+)?Teleconference\s+Location[\s\S]*$/i, "").trim();
  s = s.replace(/[;,]?\s*Pursuant\s+to\s+Gov\.?\s+Code[\s\S]*$/i, "").trim();
  s = s.replace(/\s+and\s+via\s+Teleconference\s*$/i, "").trim();

  // Strip leading street addresses ("10300 Torre Avenue, Council Chamber" → "Council Chamber")
  const streetSuffix = "(?:Avenue|Ave\\.?|Street|St\\.?|Boulevard|Blvd\\.?|Road|Rd\\.?|Drive|Dr\\.?|Way|Lane|Ln\\.?|Court|Ct\\.?|Place|Pl\\.?|Plaza|Parkway|Pkwy\\.?)";
  const leadingAddr = new RegExp(`^\\d+\\s+\\S[^,]*?${streetSuffix}\\b[^,]*,\\s*`, "i");
  while (leadingAddr.test(s)) s = s.replace(leadingAddr, "").trim();
  s = s.replace(new RegExp(`^and\\s+\\d+\\s+\\S[^,]*?${streetSuffix}\\b[^,]*,\\s*`, "i"), "").trim();

  // Legistar also flattens venue and address into a single unpunctuated line.
  // Require the city/state/ZIP tail before treating a space as the delimiter.
  const addressSeparator = "(?:,\\s*|\\s+(?=\\d+\\s+[^,]+,\\s*[A-Z]{2}\\s+\\d{5}\\b))";
  const trailingAddr = new RegExp(`${addressSeparator}\\d+\\s+\\S[^,]*?${streetSuffix}\\.?[\\s\\S]*$`, "i");
  s = s.replace(trailingAddr, "").trim();
  // Also strip a trailing ", City, ST zip" tail with no street number.
  s = s.replace(/,\s*[A-Za-z][A-Za-z\s]+,\s*[A-Z]{2}\s+\d{5}.*$/, "").trim();

  // Strip meeting join links and anything trailing them. These feed
  // civicMeetingSchema's `venue`, and the 80-char truncation below was cutting
  // San José's Zoom link mid-URL ("... and Virtually - https://sanjoseca.zoom.us/j...").
  s = s.replace(/https?:\/\/\S*[\s\S]*$/i, "").trim();
  // Drop the now-orphaned connector that introduced the link.
  s = s.replace(
    /[\s,;:—–-]*\b(?:and\s+)?(?:virtually|via\s+zoom|via\s+teleconference|online|teleconference|remotely)\b[\s,;:—–-]*$/i,
    "",
  ).trim();

  // Trim trailing punctuation
  s = s.replace(/[,;:—–-]+\s*$/, "").trim();

  if (!s) return null;
  if (s.length > 80) s = s.slice(0, 77) + "...";
  return s;
}

// Tidy a Legistar agenda title for display: take the first line, strip the
// "Subject:" wrapper that Cupertino/Saratoga/etc. prepend to every item, and
// collapse whitespace.
function cleanAgendaTitle(rawTitle) {
  if (!rawTitle) return "";
  let t = rawTitle.split(/\r?\n/)[0].trim();
  t = t.replace(/^subject:\s*/i, "").trim();
  t = t.replace(/\s+/g, " ");
  return t;
}

export function isSubstantiveItem(rawTitle) {
  if (!rawTitle) return false;
  // Use only the first line (some items have addresses/details appended via \r\n)
  const t = rawTitle.split(/\r?\n/)[0].trim();
  if (t.length < 20 || t.length > 300) return false;

  const lower = t.toLowerCase();

  // Skip exact boilerplate
  if (SKIP_EXACT.has(lower)) return false;

  // Skip known boilerplate prefixes
  for (const prefix of SKIP_PREFIXES) {
    if (lower.startsWith(prefix)) return false;
  }

  // Skip SKIP_STARTS_WITH patterns
  for (const prefix of SKIP_STARTS_WITH) {
    if (lower.startsWith(prefix)) return false;
  }

  // Some Legistar feeds prefix every item with "Subject:" or "Subject:  ".
  // Run prefix/regex checks against the unwrapped title too so a procedural
  // item doesn't sneak through just because it's wrapped in a Subject:.
  const unwrapped = lower.replace(/^subject:\s*/, "");
  if (unwrapped !== lower) {
    if (SKIP_EXACT.has(unwrapped)) return false;
    for (const prefix of SKIP_PREFIXES) if (unwrapped.startsWith(prefix)) return false;
    for (const prefix of SKIP_STARTS_WITH) if (unwrapped.startsWith(prefix)) return false;
  }

  // Skip purely procedural / ratification / section-banner items
  for (const re of SKIP_REGEX) {
    if (re.test(t) || re.test(unwrapped)) return false;
  }

  // Skip all-caps section headers (e.g. "CONSENT CALENDAR", "PUBLIC PARTICIPATION INFORMATION")
  // Check: no lowercase letters present = it's a header/banner
  if (t === t.toUpperCase() && /[A-Z]/.test(t)) return false;

  // Skip items that are just a URL
  if (/^https?:\/\//.test(t)) return false;

  // Skip items that are just phone numbers or generic procedural notices
  if (/^\d/.test(t) && t.length < 40) return false;

  return true;
}

async function fetchAgendaItems(client, eventId) {
  const url = `https://webapi.legistar.com/v1/${client}/Events/${eventId}/EventItems`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      // Was silent — swallowing a bad status here (rate limit, client
      // rename, dead eventId) is indistinguishable from "meeting genuinely
      // has no substantive items", which is how staleness investigations
      // for this file kept coming up empty-handed. D30/D31.
      console.warn(`[upcoming-meetings] fetchAgendaItems: ${client}/${eventId} -> HTTP ${res.status} (${url})`);
      return [];
    }
    const items = await res.json();

    // When the feed numbers its agenda items, an item with no number is not
    // business — it is a boilerplate text block or a ceremonial name-only entry.
    // San José's "Association of Indo Americans" (a commendation, unnumbered)
    // otherwise became the city's lead civic highlight while every numbered item
    // on the agenda was procedural. Self-calibrating: cities that never populate
    // EventItemAgendaNumber are unaffected.
    const hasNumbering = items.some((i) => String(i.EventItemAgendaNumber ?? "").trim());
    const numbered = (item) => !hasNumbering || String(item.EventItemAgendaNumber ?? "").trim();

    // Filter to substantive items and take up to 5
    return items
      .filter((item) => isSubstantiveItem(item.EventItemTitle) && numbered(item))
      .slice(0, 5)
      .map((item) => ({
        title: cleanAgendaTitle(item.EventItemTitle),
        sequence: item.EventItemAgendaSequence,
      }));
  } catch (err) {
    console.warn(`[upcoming-meetings] fetchAgendaItems: ${client}/${eventId} -> ${err.message} (${url})`);
    return [];
  }
}

export async function fetchNextMeeting(client, site, body, today = ptDateISO()) {
  const url =
    `https://webapi.legistar.com/v1/${client}/Events` +
    `?$filter=EventBodyName eq '${body}' and EventDate ge datetime'${today}T00:00:00'` +
    `&$orderby=EventDate asc&$top=10`;

  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const events = await res.json();
  const candidates = [];
  for (const event of events) {
    const date = String(event.EventDate).slice(0, 10);
    const bodyName = legistarEventBodyName(event);
    const comment = event.EventComment;
    const description = event.EventDescription;
    if (event.EventBodyName?.trim() !== body || !inCouncilWindow(date, today)
      || isCancelledLegistarEvent(event) || /cancel(?:led|ed)|postponed/i.test(description ?? "")) continue;

    const closed = isClosedSessionMeeting({ bodyName, comment, description });
    const mixedCupertinoSession = site === "cupertino" && hasCupertinoPublicBlock(`${comment ?? ""} ${description ?? ""}`);
    if (closed && !mixedCupertinoSession) continue;

    // Sunnyvale may post one row covering several blocks, with the real
    // running order in the note rather than the calendar's opening time.
    const publicStart = resolvePublicStart({ startTime: normalizeMeetingTime(event.EventTime), comment, description });
    const startTime = closed && !publicStart.closedSessionStart ? null : publicStart.startTime;
    candidates.push({
      date, bodyName, startTime, closedSession: false,
      ...(publicStart.closedSessionStart ? { closedSessionStart: publicStart.closedSessionStart } : {}),
      location: cleanLocation(event.EventLocation),
      url: legistarMeetingUrl(site, date, event.EventInSiteURL),
      legistarEventId: event.EventId,
    });
  }
  const meeting = candidates.sort(compareCouncilMeetings)[0];
  if (!meeting) return null;

  const { date, legistarEventId } = meeting;
  return confirmMeeting({
    ...meeting,
    displayDate: new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
      weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
    }),
    agendaItems: await fetchAgendaItems(client, legistarEventId),
  }, { provider: "legistar", sourceUrl: url, observedDate: date });
}

// A calendar can publish an earlier session or mark a feed entry cancelled.
// Keep the feed's agenda preview when both sources agree on the first slot.
export async function findNextCouncilMeeting(fetchPrimary, fetchCalendar) {
  const [feed, calendar] = await Promise.allSettled([fetchPrimary(), fetchCalendar()]);
  const cancellations = calendar.value?.cancellations ?? [];
  const fromFeed = feed.value && !isCancelledCalendarSlot(feed.value, cancellations) ? feed.value : null;
  const candidates = [fromFeed, calendar.value?.meeting].filter(Boolean);
  if (candidates.length) return candidates.sort(compareCouncilMeetings)[0];
  const errors = [feed, calendar].filter(source => source.status === "rejected");
  if (errors.length) throw Error(errors.map(source => source.reason.message).join(" | "));
  return null;
}

// ── CivicEngage HTML scraping (Saratoga) ────────────────────────────────────

function civicEngagePublicSession(text, date) {
  const agendaDate = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
  });
  const lines = text.split(/\r?\n/).map(line => line.trim());
  const dateIndex = lines.slice(0, 12).indexOf(agendaDate);
  if (dateIndex < 0) return {};

  for (let i = dateIndex + 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^(?:pledge of allegiance|roll call|consent calendar|adjournment)$/i.test(line)) break;
    const clock = line.match(/^(\d{1,2}:\d{2}\s*[AP]\.?\s*M\.?)\s+(?:joint|regular|open|study|special) (?:session|meeting)$/i)?.[1];
    const startTime = normalizeMeetingTime(clock);
    if (!startTime) continue;
    const venue = lines[i + 1]?.match(/^([^|]+)\s*\|\s*\d+\s+\S/)?.[1];
    return { startTime, location: cleanLocation(venue) };
  }
  return {};
}

export async function fetchCivicEngageMeeting(baseUrl, calendarId, {
  sleep = delay, pdfToText = pdfTextLines, scheduleUrl,
} = {}) {
  // CivicEngage uses named months in headings and MMDDYYYY in agenda links.
  const url = `${baseUrl}/AgendaCenter/${calendarId}`;
  const res = await fetch(url, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(15_000),
    redirect: "error",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const todayIso = ptDateISO();
  const origin = new URL(baseUrl).origin;
  const cancelledDates = new Set();
  const agendas = parseCivicEngageAgendaLinks(await res.text(), {
    baseUrl, today: todayIso, includeUpcoming: true, cancelledDates,
  }).filter(agenda => URL.parse(agenda.url)?.origin === origin);
  const newest = agendas[0]?.date;
  if (!newest) throw new Error("no dated agendas found on the council agenda page");
  const staleDays = (Date.parse(todayIso) - Date.parse(newest)) / 86_400_000;
  if (staleDays > 120) throw new Error(`agenda page frozen — newest posting ${newest} (${Math.round(staleDays)}d old)`);

  const next = agendas.findLast(({ date, label }) => date >= todayIso
    && !isClosedSessionMeeting({ bodyName: label.replace(/\s+agenda(?:\s*\(PDF\))?$/i, "") }));
  if (!next || !inCouncilWindow(next.date, todayIso)) {
    if (!scheduleUrl) return null;
    await sleep(10_000); // Saratoga requests ten seconds between requests.
    return fetchSaratogaCouncilSchedule(scheduleUrl, todayIso, cancelledDates);
  }

  let session = {};
  try {
    await sleep(10_000); // Saratoga requests ten seconds between requests.
    const agenda = await fetch(next.url, {
      headers: { "User-Agent": UA, Accept: "application/pdf" },
      signal: AbortSignal.timeout(20_000),
      redirect: "error",
    });
    if (!agenda.ok) throw Error(`HTTP ${agenda.status}`);
    const bytes = new Uint8Array(await agenda.arrayBuffer());
    if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") throw Error("response is not a PDF");
    session = civicEngagePublicSession(await pdfToText(bytes), next.date);
  } catch (error) {
    // The calendar still confirms the date when the agenda cannot be read.
    console.warn(`CivicEngage agenda details unavailable for ${next.date}: ${error.message}`);
  }

  const meeting = {
    date: next.date,
    displayDate: new Date(`${next.date}T12:00:00Z`).toLocaleDateString("en-US", {
      weekday: "short", month: "short", day: "numeric",
      timeZone: "America/Los_Angeles",
    }),
    startTime: null,
    bodyName: "City Council",
    location: null,
    closedSession: false,
    url: next.url,
    agendaItems: [],
    ...session,
  };
  return confirmMeeting(meeting, {
    provider: "civicengage",
    sourceUrl: next.url,
  });
}

const CIVICENGAGE_CITIES = [
  {
    city: "saratoga", baseUrl: "https://www.saratoga.ca.us", calendarId: "City-Council-13",
    scheduleUrl: "https://www.saratoga.ca.us/241/City-Council",
  },
];

// ── eScribe (Campbell) ──────────────────────────────────────────────────────
//
// Campbell left CivicEngage for eScribe in late 2025; the old Agenda Center is
// frozen at 2025-10-07 and must never be read for council records again.
// eScribe exposes a JSON calendar endpoint, but it answers one *rendered month*
// at a time — a Jan–Dec range returns an empty array, while Aug 1–31 returns
// August. So walk month by month rather than asking for a single wide window.

const ESCRIBE_MONTHS_AHEAD = 2; // current month + 2 covers the 60-day horizon

function monthWindows(startIso, monthsAhead) {
  const [y, m] = startIso.split("-").map(Number);
  const windows = [];
  for (let i = 0; i <= monthsAhead; i++) {
    const first = new Date(Date.UTC(y, m - 1 + i, 1));
    const last = new Date(Date.UTC(y, m + i, 0));
    windows.push([first.toISOString().slice(0, 10), last.toISOString().slice(0, 10)]);
  }
  return windows;
}

async function fetchEscribeMeeting(host, today, cancelledDates) {
  const url = `https://${host}/MeetingsCalendarView.aspx/GetCalendarMeetings`;
  let sawAnyMeeting = false;

  for (const [calendarStartDate, calendarEndDate] of monthWindows(today, ESCRIBE_MONTHS_AHEAD)) {
    const payload = await escribePost(url, { calendarStartDate, calendarEndDate }, { ua: UA });
    const rows = Array.isArray(payload?.d) ? payload.d : [];
    if (rows.length) sawAnyMeeting = true;

    // eScribe StartDate is "YYYY/MM/DD HH:mm:ss" in the city's local time.
    const council = rows
      .map((row) => ({ row, date: String(row.StartDate || "").slice(0, 10).replace(/\//g, "-") }))
      .filter(({ row, date }) =>
        inCouncilWindow(date, today)
        && /council/i.test(row.MeetingName || "")
        && !/executive session|closed session/i.test(row.MeetingName || "")
        && !isClosedSessionMeeting({ bodyName: row.MeetingName, description: row.Description }));
    const upcoming = council
      .filter(({ row, date }) => {
        const cancelled = /cancel(?:led|ed)|postponed/i.test(`${row.MeetingName || ""} ${row.Description || ""}`);
        if (cancelled) cancelledDates.add(date);
        return !cancelled;
      })
      .map(({ row, date }) => ({
        row, date, ...resolvePublicStart({
          startTime: normalizeMeetingTime(row.StartDate),
          description: row.Description,
        }),
      }))
      .sort(compareCouncilMeetings);

    if (!upcoming.length) continue;

    const { row, date, startTime, closedSessionStart } = upcoming[0];
    const d = new Date(`${date}T12:00:00Z`);

    const meeting = {
      date,
      displayDate: d.toLocaleDateString("en-US", {
        weekday: "short", month: "short", day: "numeric",
        timeZone: "America/Los_Angeles",
      }),
      startTime,
      ...(closedSessionStart ? { closedSessionStart } : {}),
      bodyName: row.MeetingName || "City Council",
      location: cleanLocation(row.Location),
      closedSession: false,
      // The calendar payload's `Url` is the SPA route
      // `MeetingsCalendarView.aspx/Meeting?Id=<guid>`, which eScribe only
      // resolves inside its calendar page — opened directly it is an ASP.NET
      // 404, which is where the 2026-09-15 issue's Campbell "Civic meetings
      // today" link sent readers. The server-rendered meeting page is
      // `Meeting.aspx?Id=<guid>`, the same form the digests already link
      // through escribeAgendaUrl; fall back to the portal home when the row
      // carries no id.
      url: escribeMeetingUrl(host, row),
      agendaItems: [],
    };
    return confirmMeeting(meeting, { provider: "escribe", sourceUrl: url, observedDate: date });
  }

  // No council meeting posted in the window. An eScribe calendar that returns
  // nothing at all for three straight months is more likely a moved portal
  // than a three-month recess — say so rather than reporting a clean recess.
  if (!sawAnyMeeting) throw new Error("eScribe calendar returned no meetings for the next 3 months");
  return null;
}

const ESCRIBE_CITIES = [
  { city: "campbell", host: "pub-campbell.escribemeetings.com" },
];

// ── CivicClerk (Milpitas, Los Altos) ────────────────────────────────────────

async function fetchCivicClerkMeeting({ apiHost, location = null, meetingUrl }) {
  const today = ptDateISO();
  const apiUrl = new URL(`https://${apiHost}/v1/Events`);
  apiUrl.searchParams.set("$filter", `categoryName eq 'City Council' and eventDate ge ${today}T00:00:00Z`);
  apiUrl.searchParams.set("$orderby", "eventDate asc");
  apiUrl.searchParams.set("$top", "100");
  const res = await fetch(apiUrl, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const payload = await res.json();
  const event = pickCivicClerkMeeting(payload.value, today);
  if (!event) return null;

  const date = String(event.eventDate).slice(0, 10);
  const dateObject = new Date(`${date}T12:00:00Z`);
  // CivicClerk stamps the city's own wall clock with a trailing Z that is not
  // UTC (see normalizeMeetingTime). Milpitas's 2026-08-11 special meeting
  // reads "…T16:00:00Z" and starts at 4:00 PM, not 9:00 AM. Milpitas and Los
  // Altos post each session as its own event, so the resolution below is a
  // no-op today — it runs anyway so every provider follows the same rule.
  const { startTime, closedSessionStart } = resolvePublicStart({
    startTime: normalizeMeetingTime(event.startDateTime || event.eventDate),
    description: event.eventDescription,
  });

  const meeting = {
    date,
    displayDate: dateObject.toLocaleDateString("en-US", {
      weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
    }),
    startTime,
    ...(closedSessionStart ? { closedSessionStart } : {}),
    bodyName: event.eventName || "City Council",
    location,
    closedSession: isClosedSessionMeeting({
      bodyName: event.eventName,
      description: event.eventDescription,
    }),
    url: meetingUrl(event),
    civicClerkEventId: event.id,
    agendaItems: [],
  };
  return confirmMeeting(meeting, {
    provider: "civicclerk",
    sourceUrl: apiUrl.href,
    observedDate: date,
  });
}

const CIVICCLERK_CITIES = [
  {
    city: "milpitas",
    apiHost: "milpitasca.api.civicclerk.com",
    location: "Milpitas City Hall",
    meetingUrl: () => "https://www.milpitas.gov/129/Agendas-Minutes",
  },
  {
    // Los Altos moved off CivicEngage too — losaltosca.gov/AgendaCenter now
    // self-identifies as "Archived Agenda Center" and stops at 2025-04-22.
    city: "los-altos",
    apiHost: "losaltosca.api.civicclerk.com",
    meetingUrl: (event) => `https://losaltosca.portal.civicclerk.com/event/${event.id}/overview`,
  },
];

// ── Main ────────────────────────────────────────────────────────────────────

async function main() {
  console.log("Fetching upcoming council meetings...\n");

  const candidates = {};
  const sourceHealth = {};

  // Run one city's fetcher and record whether it succeeded, genuinely had no
  // meeting on the calendar, or failed — so a broken scraper is never silently
  // indistinguishable from a council in recess.
  async function runSource(city, provider, fetchFn) {
    process.stdout.write(`  ⏳ ${city} (${provider})...`);
    try {
      const next = await fetchFn();
      if (next) {
        candidates[city] = next;
        sourceHealth[city] = { provider, status: "ok" };
        const itemCount = next.agendaItems?.length ?? 0;
        console.log(` ✅ ${next.displayDate}${itemCount ? ` (${itemCount} agenda items)` : ""}`);
      } else {
        sourceHealth[city] = { provider, status: "no-meeting" };
        console.log(` — none scheduled`);
      }
    } catch (err) {
      sourceHealth[city] = { provider, status: "error", detail: err.message };
      console.log(` ⚠️  ${err.message}`);
    }
  }

  const today = ptDateISO();
  for (const config of LEGISTAR_CITIES) {
    const { city, client, site, body } = config;
    await runSource(city, "Legistar", () => findNextCouncilMeeting(
      () => fetchNextMeeting(client, site, body, today),
      () => fetchLegistarCalendar(config, today, cleanLocation),
    ));
  }

  // PrimeGov disallows automated collection. The city's own public event
  // directory includes special and regular council meetings.
  await runSource("palo-alto", "City of Palo Alto public calendar", () => fetchPaloAltoMeeting(today));

  for (const { city, baseUrl, calendarId, scheduleUrl } of CIVICENGAGE_CITIES) {
    await runSource(city, "CivicEngage", () => fetchCivicEngageMeeting(baseUrl, calendarId, { scheduleUrl }));
  }

  for (const { city, host } of ESCRIBE_CITIES) {
    await runSource(city, "eScribe", async () => {
      const cancelledDates = new Set();
      try {
        return await findNextCouncilMeeting(
          () => fetchEscribeMeeting(host, today, cancelledDates),
          () => fetchCampbellCalendar(today),
        );
      } catch (error) {
        // A dated agenda or working calendar takes priority over the annual
        // schedule. Use the independent city page during gateway failures.
        if (!/HTTP 5\d\d: https:\/\/campbellca\.gov\/m\/calendar\?/.test(error.message)) throw error;
        await delay(10_000);
        const scheduled = await fetchCampbellCouncilSchedule(today, cancelledDates);
        if (!scheduled) throw error;
        return scheduled;
      }
    });
  }

  for (const { city, ...config } of CIVICCLERK_CITIES) {
    await runSource(city, "CivicClerk", () => fetchCivicClerkMeeting(config));
  }

  await runSource("los-gatos", LOS_GATOS_PROVIDER, () => fetchLosGatosMeeting());

  const meetings = onlyConfirmedMeetings(candidates);
  const rejected = Object.keys(candidates).length - Object.keys(meetings).length;
  if (rejected > 0) console.warn(`⚠️  publication gate rejected ${rejected} unconfirmed meeting(s)`);

  const output = {
    generatedAt: new Date().toISOString(),
    meetings,
    // Per-city fetch outcome. A city absent from `meetings` is ambiguous on its
    // own — summer recess and a dead scraper look identical. This records which
    // one it was so health-report can flag broken sources instead of counting
    // them as "missing cities".
    sourceHealth,
  };

  writeFileAtomic(OUT_PATH, JSON.stringify(output, null, 2) + "\n");
  const count = Object.keys(meetings).length;
  const broken = Object.entries(sourceHealth).filter(([, s]) => s.status === "error");
  console.log(`\n✅ Done — ${count} cities with upcoming meetings → ${OUT_PATH}`);
  if (broken.length > 0) {
    console.warn(`\n⚠️  ${broken.length} source(s) failed — these are NOT "no meeting scheduled":`);
    for (const [city, s] of broken) console.warn(`   ${city} (${s.provider}): ${s.detail}`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error("Fatal:", err);
    process.exitCode = 1;
  });
}
