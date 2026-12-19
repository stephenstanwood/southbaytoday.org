#!/usr/bin/env node
/**
 * generate-upcoming-meetings.mjs
 *
 * Reads official feeds and public calendars to find each South Bay city's
 * next scheduled council meeting and writes the results to
 * src/data/south-bay/upcoming-meetings.json.
 *
 * Each city's row is its next meeting. It also carries the meeting after that
 * under `following`, so readers roll forward the morning after a meeting
 * instead of losing the city until the next evening refresh.
 *
 * Also fetches the top substantive agenda items for each meeting so the
 * Government tab can show a forward-looking preview of what's on the docket.
 *
 * Run: node scripts/generate-upcoming-meetings.mjs
 * SBT_PALO_ALTO_AGENDA_FILE may point at an already-acquired PrimeGov HTML
 * agenda. The city's calendar independently verifies the date, time and body.
 */

import { readFile } from "node:fs/promises";
import { join, dirname, resolve } from "path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "url";
import { writeFileAtomic } from "./lib/io.mjs";
import { ptClockString } from "./social/lib/pt-clock.mjs";
import {
  confirmMeeting,
  escribeMeetingUrl,
  escribePost,
  fetchCivicClerkAgenda,
  fetchEscribeAgendaTitles,
  isCancelledCivicClerkEvent,
  isCancelledLegistarEvent,
  isClosedSessionMeeting,
  legistarEventBodyName,
  legistarMeetingUrl,
  normalizeMeetingTime,
  onlyConfirmedMeetings,
  parseCivicEngageAgendaLinks,
  pdfTextLines,
  pickCivicClerkMeetings,
  ptDateISO,
  recentLegistarDenial,
  resolvePublicStart,
  storedMeetings,
  withFollowingMeeting,
  withoutFollowingMeeting,
} from "./lib/civic-meetings.mjs";
import {
  agendaPreview, extractLegistarPublicTitles, extractPdfAgendaTitles, withPrimeGovPreview,
} from "./lib/upcoming-council-agendas.mjs";
import { fetchLosGatosSchedule, LOS_GATOS_PROVIDER } from "./lib/los-gatos-meetings.mjs";
import { checkRetainedCouncilDates } from "./lib/docket-city-digest.mjs";
import {
  compareCouncilMeetings,
  fetchCampbellCalendar,
  fetchCampbellCouncilSchedule,
  fetchCupertinoSchedule,
  fetchLegistarCalendar,
  fetchMilpitasCouncilSchedule,
  fetchPaloAltoSchedule,
  fetchSaratogaCouncilSchedule,
  hasCupertinoPublicBlock,
  inCouncilWindow,
  isCancelledCalendarSlot,
  isCouncilWithdrawalNotice,
  isRegularCouncilMeeting,
  legistarRecordKey,
  nextAndFollowing,
  retainPublishedMeetings,
  reviewedCouncilDate,
  sameLegistarEvent,
  santaClaraDecemberSchedule,
} from "./lib/upcoming-council-calendars.mjs";

export { isSubstantiveItem } from "./lib/upcoming-council-agendas.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = join(__dirname, "..", "src", "data", "south-bay", "upcoming-meetings.json");

const UA = "SouthBaySignal/1.0 (stanwood.dev; public civic data aggregator)";

export const LEGISTAR_CITIES = [
  {
    city: "san-jose", client: "sanjose", site: "sanjose", body: "City Council",
    departmentCalendar: "https://sanjose.legistar.com/DepartmentDetail.aspx?G=920296E4-80BE-4CA2-A78F-32C5EFCF78AF&GUID=ACCCCFF5-F14A-4E1A-8540-9065F45A8A90&ID=21676",
  },
  { city: "mountain-view", client: "mountainview", site: "mountainview", body: "City Council" },
  {
    city: "sunnyvale", client: "sunnyvaleca", site: "sunnyvaleca", body: "City Council",
    municipalProvider: "Sunnyvale public meetings calendar",
    fetchMunicipalSchedule: async today => {
      const { fetchSunnyvaleCouncilCalendar } = await import("./lib/sunnyvale-meetings.mjs");
      return fetchSunnyvaleCouncilCalendar(today);
    },
  },
  {
    city: "cupertino", client: "cupertino", site: "cupertino", body: "City Council",
    departmentCalendar: "https://cupertino.legistar.com/DepartmentDetail.aspx?GUID=759DE527-B7CF-4B4C-88AB-B83875AB732D&ID=22534",
    municipalProvider: "Cupertino televised schedule",
    fetchMunicipalSchedule: fetchCupertinoSchedule,
  },
  { city: "santa-clara",   client: "santaclara",   site: "santaclara",   body: "City Council and Authorities Concurrent" },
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

// Santa Clara can post only the closed opening on both calendars. Read
// the running order from this meeting's own agenda before removing the
// unnumbered headings. Do not infer a public time from a different opening.
function legistarAgenda(meeting, titles, previewTitles = titles) {
  const order = meeting.bodyName === "City Council and Authorities Concurrent"
    && titles.slice(0, 5).find(title => /^Closed Session\s*[-–—:]/i.test(String(title ?? "").trim()));
  const agendaItems = agendaPreview(order ? previewTitles.filter(title => title !== order) : previewTitles);
  if (!order || meeting.closedSessionStart) return { agendaItems };
  const start = resolvePublicStart({ startTime: meeting.startTime, description: order });
  return start.closedSessionStart ? { ...start, agendaItems } : { agendaItems };
}

async function fetchAgendaItems(client, meeting) {
  const eventId = meeting.legistarEventId;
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
      return { agendaItems: [] };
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

    items.sort((a, b) => a.EventItemAgendaSequence - b.EventItemAgendaSequence);
    const title = item => item.EventItemTitle;
    return legistarAgenda(meeting, items.map(title), items.filter(numbered).map(title));
  } catch (err) {
    console.warn(`[upcoming-meetings] fetchAgendaItems: ${client}/${eventId} -> ${err.message} (${url})`);
    return { agendaItems: [] };
  }
}

// Run one meeting-level step on the next meeting and on the one after it.
async function eachStoredMeeting(meeting, step) {
  const [next, following] = storedMeetings(meeting);
  if (!next) return meeting ?? null;
  return withFollowingMeeting(await step(next), following && await step(following));
}

async function addPublicLegistarPreview(meeting) {
  // The public record may be posted before Web API publishes the items or
  // even the event itself. Use its own detailed page, only for that slot.
  if (!meeting || meeting.agendaItems.length || new URL(meeting.url).pathname !== "/MeetingDetail.aspx") return meeting;
  try {
    const response = await fetch(meeting.url, {
      headers: { "User-Agent": UA, Accept: "text/html" },
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    const titles = extractLegistarPublicTitles(await response.text(), meeting.date);
    return { ...meeting, ...legistarAgenda(meeting, titles) };
  } catch (error) {
    console.warn(`Legistar public agenda unavailable for ${meeting.date}: ${error.message}`);
    return meeting;
  }
}

export async function fetchLegistarSchedule(client, site, body, today = ptDateISO()) {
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
  const cancellations = [];
  for (const event of events) {
    const date = String(event.EventDate).slice(0, 10);
    const bodyName = legistarEventBodyName(event);
    const comment = event.EventComment;
    const description = event.EventDescription;
    if (!bodyName || event.EventBodyName?.trim() !== body || !inCouncilWindow(date, today)) continue;

    const closed = isClosedSessionMeeting({ bodyName, comment, description });
    const mixedCupertinoSession = site === "cupertino" && hasCupertinoPublicBlock(`${comment ?? ""} ${description ?? ""}`);
    if (closed && !mixedCupertinoSession) continue;

    // Sunnyvale may post one row covering several blocks, with the real
    // running order in the note rather than the calendar's opening time.
    const scheduledTime = normalizeMeetingTime(event.EventTime);
    const publicStart = resolvePublicStart({ startTime: scheduledTime, comment, description });
    const recordUrl = legistarMeetingUrl(site, date, event.EventInSiteURL);
    if (isCancelledLegistarEvent(event) || /cancel(?:led|ed)|postponed/i.test(description ?? "")
        || isCouncilWithdrawalNotice(site, event.EventAgendaStatusName, event.EventTime, event.EventLocation, comment, description)) {
      cancellations.push({ date, scheduledTime, legistarEventId: event.EventId,
        ...(legistarRecordKey(recordUrl) ? { url: recordUrl } : {}) });
      continue;
    }
    const startTime = closed && !publicStart.closedSessionStart ? null : publicStart.startTime;
    candidates.push({
      date, bodyName, startTime, closedSession: false,
      ...(publicStart.closedSessionStart ? { closedSessionStart: publicStart.closedSessionStart } : {}),
      location: cleanLocation(event.EventLocation),
      url: recordUrl,
      legistarEventId: event.EventId,
    });
  }
  const slots = nextAndFollowing(candidates.filter(row => !isCancelledCalendarSlot(row, cancellations)));
  if (!slots) return { meeting: null, cancellations };

  const confirmed = async (meeting) => confirmMeeting({
    ...meeting,
    displayDate: new Date(`${meeting.date}T12:00:00Z`).toLocaleDateString("en-US", {
      weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
    }),
    ...await fetchAgendaItems(client, meeting),
  }, { provider: "legistar", sourceUrl: url, observedDate: meeting.date });
  const next = await confirmed(slots.next);
  return { meeting: withFollowingMeeting(next, next && slots.following && await confirmed(slots.following)), cancellations };
}

export async function fetchNextMeeting(client, site, body, today = ptDateISO()) {
  return (await fetchLegistarSchedule(client, site, body, today)).meeting;
}

// A calendar can publish an earlier session or mark a feed entry cancelled.
// Keep the feed's agenda preview when both sources agree on a slot.
export async function findNextCouncilMeeting(fetchPrimary, fetchCalendar) {
  const [feed, calendar] = await Promise.allSettled([fetchPrimary(), fetchCalendar()]);
  const cancellations = calendar.value?.cancellations ?? [];
  // Feed meetings come first so they win ties in the stable sort.
  const fromFeed = storedMeetings(feed.value).filter(meeting => !isCancelledCalendarSlot(meeting, cancellations));
  const slots = nextAndFollowing([...fromFeed, ...storedMeetings(calendar.value?.meeting)]);
  if (slots) return withFollowingMeeting(slots.next, slots.following);
  const errors = [feed, calendar].filter(source => source.status === "rejected");
  if (errors.length) throw Error(errors.map(source => source.reason.message).join(" | "));
  return null;
}

export async function findLegistarCouncilMeeting(fetchPrimary, fetchCalendar, fetchMunicipalSchedule) {
  const results = await Promise.allSettled([fetchPrimary(), fetchCalendar()]);
  if (fetchMunicipalSchedule && results.some(result => result.status === "rejected")) {
    results.push(...await Promise.allSettled([fetchMunicipalSchedule()]));
  }
  const names = ["Legistar Web API", "Legistar calendar", "city schedule"];
  const detail = results.flatMap((result, index) => {
    const problem = result.status === "rejected" ? result.reason.message : result.value?.detail;
    return problem ? [names[index] + ": " + problem] : [];
  }).join(" | ");
  const cancellations = results.flatMap(result => result.value?.cancellations ?? []);
  const active = schedule => storedMeetings(schedule?.meeting).filter(row => !isCancelledCalendarSlot(row, cancellations));
  const records = [...active(results[0].value), ...active(results[1].value)];
  // A second copy of Santa Clara's closed opening must not win the sort
  // over the public time on the same record. Keep distinct sittings.
  const legistar = records.filter(row => row.bodyName !== "City Council and Authorities Concurrent"
    || !row.startTime || !records.some(other => other.date === row.date
      && other.closedSessionStart === row.startTime && sameLegistarEvent(row, other)));
  const municipal = active(results[2]?.value).filter(row => !legistar.some(meeting => meeting.date === row.date && meeting.startTime));
  const slots = nextAndFollowing([
    ...legistar.filter(row => row.startTime || !municipal.some(meeting => meeting.date === row.date)),
    ...municipal,
  ]);
  return { meeting: slots ? withFollowingMeeting(slots.next, slots.following) : null, detail, cancellations };
}

export async function fetchLegistarCitySchedule(config, today, denial) {
  const { client, site, body, fetchMunicipalSchedule } = config;
  if (denial) {
    let municipal;
    try {
      municipal = await fetchMunicipalSchedule?.(today);
    } catch (error) {
      municipal = { detail: error.message };
    }
    return {
      ...municipal, legistarDeniedAt: denial.observedAt,
      detail: denial.detail + (municipal?.detail ? " | city schedule: " + municipal.detail : ""),
    };
  }
  const schedule = await findLegistarCouncilMeeting(
    () => fetchLegistarSchedule(client, site, body, today),
    () => fetchLegistarCalendar(config, today, cleanLocation),
    fetchMunicipalSchedule && (() => fetchMunicipalSchedule(today)),
  );
  return { ...schedule, meeting: await eachStoredMeeting(schedule.meeting, addPublicLegistarPreview) };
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
    return { startTime, location: cleanLocation(venue), verifiedDate: true };
  }
  return { verifiedDate: true };
}

async function civicEngageAgendaMeeting(agendaLink, { sleep, pdfToText }) {
  let session = {};
  let agendaItems = [];
  try {
    await sleep(10_000); // Saratoga requests ten seconds between requests.
    const agenda = await fetch(agendaLink.url, {
      headers: { "User-Agent": UA, Accept: "application/pdf" },
      signal: AbortSignal.timeout(20_000),
      redirect: "error",
    });
    if (!agenda.ok) throw Error(`HTTP ${agenda.status}`);
    const bytes = new Uint8Array(await agenda.arrayBuffer());
    if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") throw Error("response is not a PDF");
    const text = await pdfToText(bytes);
    const { verifiedDate, ...details } = civicEngagePublicSession(text, agendaLink.date);
    session = details;
    // A replacement PDF must match the date in the agenda link.
    if (verifiedDate) agendaItems = agendaPreview(extractPdfAgendaTitles(text));
  } catch (error) {
    // The calendar still confirms the date when the agenda cannot be read.
    console.warn(`CivicEngage agenda details unavailable for ${agendaLink.date}: ${error.message}`);
  }

  const meeting = {
    date: agendaLink.date,
    displayDate: new Date(`${agendaLink.date}T12:00:00Z`).toLocaleDateString("en-US", {
      weekday: "short", month: "short", day: "numeric",
      timeZone: "America/Los_Angeles",
    }),
    startTime: null,
    bodyName: "City Council",
    location: null,
    closedSession: false,
    url: agendaLink.url,
    agendaItems,
    ...session,
  };
  return confirmMeeting(meeting, {
    provider: "civicengage",
    sourceUrl: agendaLink.url,
  });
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

  // Agendas arrive newest first. Reversed, the soonest public agenda leads.
  const upcoming = agendas.filter(({ date, label }) => date >= todayIso
    && !isClosedSessionMeeting({ bodyName: label.replace(/\s+agenda(?:\s*\(PDF\))?$/i, "") })).reverse();
  const next = upcoming[0];
  if (!next || !inCouncilWindow(next.date, todayIso)) {
    if (!scheduleUrl) return null;
    await sleep(10_000); // Saratoga requests ten seconds between requests.
    return fetchSaratogaCouncilSchedule(scheduleUrl, todayIso, cancelledDates);
  }

  const meeting = await civicEngageAgendaMeeting(next, { sleep, pdfToText });
  if (!meeting) return null;
  // The meeting after it comes from its own posted agenda, or else from the
  // council's dated schedule. Either can fail without losing the next meeting.
  const posted = upcoming.find(({ date }) => date > next.date && inCouncilWindow(date, todayIso));
  let following = null;
  if (posted) {
    following = await civicEngageAgendaMeeting(posted, { sleep, pdfToText });
  } else if (scheduleUrl) {
    try {
      await sleep(10_000); // Saratoga requests ten seconds between requests.
      const scheduled = await fetchSaratogaCouncilSchedule(scheduleUrl, todayIso, cancelledDates);
      following = storedMeetings(scheduled).find(({ date }) => date > next.date) ?? null;
    } catch (error) {
      console.warn(`CivicEngage schedule unavailable for the meeting after ${next.date}: ${error.message}`);
    }
  }
  return withFollowingMeeting(meeting, following);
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

async function escribeCouncilMeeting(host, sourceUrl, { row, date, startTime, closedSessionStart }) {
  const d = new Date(`${date}T12:00:00Z`);
  const meetingUrl = escribeMeetingUrl(host, row);
  let agendaItems = [];
  if (new URL(meetingUrl).pathname === "/Meeting.aspx") {
    try {
      agendaItems = agendaPreview(await fetchEscribeAgendaTitles(meetingUrl));
    } catch (error) {
      console.warn(`eScribe agenda unavailable for ${date}: ${error.message}`);
    }
  }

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
    url: meetingUrl,
    agendaItems,
  };
  return confirmMeeting(meeting, { provider: "escribe", sourceUrl, observedDate: date });
}

export async function fetchEscribeMeeting(host, today, cancelledDates = new Set()) {
  const url = `https://${host}/MeetingsCalendarView.aspx/GetCalendarMeetings`;
  let sawAnyMeeting = false;
  const found = [];

  for (const [calendarStartDate, calendarEndDate] of monthWindows(today, ESCRIBE_MONTHS_AHEAD)) {
    let payload;
    try {
      payload = await escribePost(url, { calendarStartDate, calendarEndDate }, { ua: UA });
    } catch (error) {
      // Once the next meeting is known, the one after it is optional.
      if (!found.length) throw error;
      console.warn(`eScribe calendar unavailable after ${found[0].date}: ${error.message}`);
      break;
    }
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

    found.push(...upcoming);
    // Two dates settle the next meeting and the one after it.
    if (new Set(found.map(({ date }) => date)).size > 1) break;
  }

  const slots = nextAndFollowing(found);
  if (!slots) {
    // No council meeting posted in the window. An eScribe calendar that returns
    // nothing at all for three straight months is more likely a moved portal
    // than a three-month recess — say so rather than reporting a clean recess.
    if (!sawAnyMeeting) throw new Error("eScribe calendar returned no meetings for the next 3 months");
    return null;
  }
  const meeting = await escribeCouncilMeeting(host, url, slots.next);
  return withFollowingMeeting(meeting, meeting && slots.following && await escribeCouncilMeeting(host, url, slots.following));
}

const ESCRIBE_CITIES = [
  { city: "campbell", host: "pub-campbell.escribemeetings.com" },
];

// ── CivicClerk (Milpitas, Los Altos) ────────────────────────────────────────

async function fetchCivicClerkEvents(apiHost, today) {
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
  return { sourceUrl: apiUrl.href, events: payload.value };
}

export async function fetchCivicClerkMeeting({ apiHost, meetingUrl, today = ptDateISO() }) {
  const { sourceUrl, events } = await fetchCivicClerkEvents(apiHost, today);
  const [event, ...later] = pickCivicClerkMeetings(events, today);
  if (!event) return null;

  const eventDay = (candidate) => String(candidate.eventDate).slice(0, 10);
  const followingEvent = later.find((candidate) => eventDay(candidate) > eventDay(event));
  const meeting = await civicClerkCouncilMeeting({ apiHost, meetingUrl, sourceUrl }, event);
  return withFollowingMeeting(meeting, meeting && followingEvent
    && await civicClerkCouncilMeeting({ apiHost, meetingUrl, sourceUrl }, followingEvent));
}

function civicClerkStart(event) {
  // CivicClerk stamps the city's own wall clock with a trailing Z that is not
  // UTC (see normalizeMeetingTime). Milpitas's 2026-08-11 special meeting
  // reads "…T16:00:00Z" and starts at 4:00 PM, not 9:00 AM. Milpitas and Los
  // Altos post each session as its own event, so the resolution below is a
  // no-op today — it runs anyway so every provider follows the same rule.
  return resolvePublicStart({
    startTime: normalizeMeetingTime(event.startDateTime || event.eventDate),
    description: event.eventDescription,
  });
}

async function civicClerkCouncilMeeting({ apiHost, meetingUrl, sourceUrl }, event) {
  const date = String(event.eventDate).slice(0, 10);
  const dateObject = new Date(`${date}T12:00:00Z`);
  const { startTime, closedSessionStart } = civicClerkStart(event);

  let agendaItems = [];
  try {
    const outline = await fetchCivicClerkAgenda(apiHost, event);
    agendaItems = agendaPreview(outline.map(({ title }) => title));
  } catch (error) {
    console.warn(`CivicClerk agenda unavailable for ${date}: ${error.message}`);
  }

  const meeting = {
    date,
    displayDate: dateObject.toLocaleDateString("en-US", {
      weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
    }),
    startTime,
    ...(closedSessionStart ? { closedSessionStart } : {}),
    bodyName: event.eventName || "City Council",
    location: cleanLocation(event.eventLocation?.address1),
    closedSession: isClosedSessionMeeting({
      bodyName: event.eventName,
      description: event.eventDescription,
    }),
    url: meetingUrl(event, agendaItems.length > 0),
    civicClerkEventId: event.id,
    agendaItems,
  };
  return confirmMeeting(meeting, {
    provider: "civicclerk",
    sourceUrl,
    observedDate: date,
  });
}

const MILPITAS_API = "milpitasca.api.civicclerk.com";
const MILPITAS_NOTICE = /\b(?:notice of (?:cancell?ation|postponement|rescheduling)|meeting (?:has been |is )(?:cancel(?:led|ed)|postponed|rescheduled to))\b/i;

function isMilpitasScheduleNotice(event) {
  const name = event.eventName || "";
  return isCancelledCivicClerkEvent(event) || /\brescheduled to\b/i.test(name)
    || (!event.hasAgenda && /\brescheduled\s*$/i.test(name))
    || [event.eventNotice, event.eventDescription].some(text => MILPITAS_NOTICE.test(text || ""))
    || (event.publishedFiles ?? []).some(file => file?.type === "Agenda"
      && /\b(?:rescheduling notice|notice of rescheduling)\b/i.test(file.name || ""));
}

async function fetchMilpitasCivicClerkSchedule(today) {
  const { sourceUrl, events } = await fetchCivicClerkEvents(MILPITAS_API, today);
  if (!Array.isArray(events)) throw Error("Unrecognized Milpitas CivicClerk events response");
  const council = events.filter(event => event?.categoryName === "City Council" && !event.isDeleted
    && event.isPublished !== false && inCouncilWindow(String(event.eventDate).slice(0, 10), today)
    && !isClosedSessionMeeting({ bodyName: event.eventName, description: event.eventDescription }));
  const notices = council.filter(isMilpitasScheduleNotice);
  const cancellations = notices.map(event => ({
    date: event.eventDate.slice(0, 10),
    scheduledTime: normalizeMeetingTime(event.startDateTime || event.eventDate),
    civicClerkEventId: event.id,
  }));
  const meetings = council.filter(event => !notices.includes(event)).map(event => ({
    date: event.eventDate.slice(0, 10), ...civicClerkStart(event),
    bodyName: event.eventName, civicClerkEventId: event.id, event,
  }));
  return { sourceUrl, meetings, cancellations };
}

export async function fetchMilpitasCouncilMeeting(today = ptDateISO()) {
  const [feed, calendar] = await Promise.allSettled([
    fetchMilpitasCivicClerkSchedule(today),
    fetchMilpitasCouncilSchedule(today),
  ]);
  const cancellations = [...feed.value?.cancellations ?? [], ...calendar.value?.cancellations ?? []];
  const active = source => (source.value?.meetings ?? []).filter(row => !isCancelledCalendarSlot(row, cancellations));
  const scheduled = active(calendar);
  const feedMeetings = active(feed);
  const fromFeed = feedMeetings.filter(row => {
    const regular = scheduled.find(slot => slot.date === row.date && isRegularCouncilMeeting(slot));
    if (!regular || !isRegularCouncilMeeting(row) || row.startTime === regular.startTime) return true;
    // A revised schedule can supersede a stale agenda. Otherwise a posted
    // regular agenda can update the usual hour, but an agenda-less stub cannot.
    return row.event.hasAgenda && !calendar.value.revisedRegularDates.has(row.date)
      && !feedMeetings.some(slot => slot.date === row.date && slot.startTime === regular.startTime && slot.event.hasAgenda);
  });
  const withoutAgenda = scheduled.filter(slot => !fromFeed.some(row => row.event.hasAgenda && row.date === slot.date
    && (row.startTime === slot.startTime || (isRegularCouncilMeeting(row) && isRegularCouncilMeeting(slot)))));
  const slots = nextAndFollowing([...withoutAgenda, ...fromFeed]);
  const confirm = row => row?.event ? civicClerkCouncilMeeting({
    apiHost: MILPITAS_API,
    sourceUrl: feed.value.sourceUrl,
    meetingUrl: event => `https://milpitasca.portal.civicclerk.com/event/${event.id}/${event.hasAgenda ? "files" : "overview"}`,
  }, row.event) : row;
  const detail = [
    feed.status === "rejected" ? `CivicClerk: ${feed.reason.message}` : "",
    calendar.status === "rejected" ? `adopted schedule: ${calendar.reason.message}` : "",
  ].filter(Boolean).join(" | ");
  const meeting = slots ? withFollowingMeeting(await confirm(slots.next), await confirm(slots.following)) : null;
  return { meeting, detail, cancellations };
}

// ── Palo Alto (city calendar, PrimeGov agenda previews) ─────────────────────

/** PrimeGov previews for both stored meetings. Yesterday's following meeting
 * can be today's next one, so a carried-over preview is matched by date. */
export function withPaloAltoPreviews(meeting, { agendaHtml, previousMeeting } = {}) {
  const previous = storedMeetings(previousMeeting);
  return eachStoredMeeting(meeting, slot => withPrimeGovPreview(slot, {
    agendaHtml, previousMeeting: previous.find(({ date }) => date === slot.date),
  }));
}

// ── Main ────────────────────────────────────────────────────────────────────

/** The publication gate: confirmed rows only. A row keeps its following
 * meeting only when that meeting is confirmed too and inside the window. */
export function publishableMeetings(candidates, today) {
  return Object.fromEntries(Object.entries(onlyConfirmedMeetings(candidates)).map(([city, meeting]) => [
    city,
    meeting.following && !inCouncilWindow(meeting.following.date, today) ? withoutFollowingMeeting(meeting) : meeting,
  ]));
}

export function cityMeetingOutcome(provider, { meeting, detail, cancellations = [], partialCoverage, legistarDeniedAt }, previous, today, context) {
  if (!detail) return { meeting, health: { provider, status: meeting ? "ok" : "no-meeting" } };
  const recovered = retainPublishedMeetings(previous, storedMeetings(meeting), cancellations, today, context);
  return { meeting: recovered.meeting, health: {
    provider,
    status: recovered.meeting && !partialCoverage && !recovered.retainedDates.length ? "ok" : "error",
    detail,
    ...(legistarDeniedAt ? { legistarDeniedAt } : {}),
    ...(partialCoverage && recovered.meeting ? { partialCoverage: true } : {}),
    ...(recovered.lastStarted ? { lastStarted: recovered.lastStarted } : {}),
    ...(recovered.retainedDates.length ? { retainedDates: recovered.retainedDates } : {}),
    ...(cancellations.length ? { cancellations } : {}),
  } };
}

// Keep the archive strictly advisory. Even after the last slot rolls off,
// the same bounded index check can flag a new date or a withdrawal.
export async function withCouncilArchiveCheck(config, outcome, today) {
  const { meeting, health } = outcome;
  if (config.fetchMunicipalSchedule || health.status !== "error") return outcome;
  const published = storedMeetings(meeting);
  const slots = published.filter(slot => health.partialCoverage || health.retainedDates?.includes(slot.date));
  const known = [...published, health.lastStarted, ...(health.cancellations ?? [])].filter(Boolean);
  let note;
  try {
    const report = await checkRetainedCouncilDates(config, slots, today, known.map(row => row.date));
    note = "Docket City (archive only): " + report;
  } catch (error) {
    note = "Archive check failed: " + error.message;
  }
  return { meeting, health: { ...health, detail: health.detail + " | " + note } };
}

// A scoped repair can supply the clerk’s calendar from a permitted calendar
// client through fetchMunicipalSchedule. Keep the normal denial and publication checks.
export async function generateUpcomingMeetings(legistarCities = LEGISTAR_CITIES) {
  console.log("Fetching upcoming council meetings...\n");

  const now = new Date();
  const today = ptDateISO(now);
  const generatedAt = now.toISOString();
  const previous = await readFile(OUT_PATH, "utf8").then(JSON.parse).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  const candidates = {};
  const sourceHealth = {};

  async function runSource(city, provider, fetchSchedule, legistar) {
    process.stdout.write(`  ⏳ ${city} (${provider})...`);
    let schedule;
    try {
      schedule = await fetchSchedule();
    } catch (err) {
      schedule = { meeting: null, detail: err.message };
    }
    const prior = previous?.meetings?.[city];
    if (legistar && !legistar.fetchMunicipalSchedule) {
      const reviewed = reviewedCouncilDate(city, previous, schedule, today, now);
      if (reviewed) schedule = { ...schedule, meeting: reviewed, partialCoverage: true };
    }
    if (city === "santa-clara") {
      schedule = santaClaraDecemberSchedule(schedule, prior, today, normalizeMeetingTime(ptClockString(now)));
    }
    const outcome = cityMeetingOutcome(provider, schedule, prior, today, {
      generatedAt, lastStarted: previous?.sourceHealth?.[city]?.lastStarted,
    });
    const { meeting, health } = legistar ? await withCouncilArchiveCheck(legistar, outcome, today) : outcome;
    sourceHealth[city] = health;
    if (meeting) {
      candidates[city] = meeting;
      const following = meeting.following ? " · then " + meeting.following.displayDate : "";
      console.log(" " + meeting.displayDate + following + (health.retainedDates ? " (retained published dates)" : ""));
    } else if (health.status === "no-meeting") {
      console.log(" — none scheduled");
    }
    if (health.detail) console.log(" ⚠️  " + health.detail);
  }

  const runMeetingSource = (city, provider, fetchMeeting) =>
    runSource(city, provider, async () => ({ meeting: await fetchMeeting() }));
  for (const config of legistarCities) {
    const { city, municipalProvider } = config;
    const provider = municipalProvider ? "Legistar / " + municipalProvider : "Legistar";
    const denial = recentLegistarDenial(previous?.sourceHealth?.[city], previous?.generatedAt, now);
    if (denial) console.log(`  ${city}: reusing Legistar denial observed ${denial.observedAt}`);
    await runSource(city, provider, () => fetchLegistarCitySchedule(config, today, denial), config);
  }

  // PrimeGov disallows automated collection. Confirm the public slot on the
  // city's own website and use a separately acquired agenda only if supplied.
  await runSource("palo-alto", "City of Palo Alto public calendar", async () => {
    const previousMeeting = previous?.meetings?.["palo-alto"];
    const schedule = await fetchPaloAltoSchedule(today, previousMeeting);
    if (!schedule.meeting) return schedule;
    let agendaHtml;
    if (process.env.SBT_PALO_ALTO_AGENDA_FILE) {
      try {
        agendaHtml = await readFile(process.env.SBT_PALO_ALTO_AGENDA_FILE, "utf8");
      } catch (error) {
        console.warn(`Palo Alto captured agenda unavailable: ${error.message}`);
      }
    }
    return { ...schedule, meeting: await withPaloAltoPreviews(schedule.meeting, { agendaHtml, previousMeeting }) };
  });

  for (const { city, baseUrl, calendarId, scheduleUrl } of CIVICENGAGE_CITIES) {
    await runMeetingSource(city, "CivicEngage", () => fetchCivicEngageMeeting(baseUrl, calendarId, { scheduleUrl }));
  }

  for (const { city, host } of ESCRIBE_CITIES) {
    await runMeetingSource(city, "eScribe", async () => {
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

  await runSource("milpitas", "CivicClerk / City of Milpitas adopted meeting schedule", () => fetchMilpitasCouncilMeeting(today));
  // Los Altos moved off CivicEngage too. Its archived agenda center stops at April 2025.
  await runMeetingSource("los-altos", "CivicClerk", () => fetchCivicClerkMeeting({
    apiHost: "losaltosca.api.civicclerk.com",
    meetingUrl: (event, hasItems) => `https://losaltosca.portal.civicclerk.com/event/${event.id}/${hasItems ? "files" : "overview"}`,
  }));

  await runSource("los-gatos", LOS_GATOS_PROVIDER, () => fetchLosGatosSchedule({
    today, previousMeeting: previous?.meetings?.["los-gatos"],
  }));

  const meetings = publishableMeetings(candidates, today);
  const rejected = Object.keys(candidates).length - Object.keys(meetings).length;
  if (rejected > 0) console.warn(`⚠️  publication gate rejected ${rejected} unconfirmed meeting(s)`);

  const output = {
    generatedAt,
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
    console.warn(`\n⚠️  ${broken.length} source(s) had unresolved failures:`);
    for (const [city, s] of broken) console.warn(`   ${city} (${s.provider}): ${s.detail}`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  generateUpcomingMeetings().catch((err) => {
    console.error("Fatal:", err);
    process.exitCode = 1;
  });
}
