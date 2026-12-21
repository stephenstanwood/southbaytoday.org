import {
  confirmMeeting, isClosedSessionMeeting, isConfirmedMeeting, legistarEventBodyName, normalizeMeetingTime,
  legistarMeetingUrl, recentLegistarDenial, resolvePublicStart, storedMeetings, withFollowingMeeting,
} from "./civic-meetings.mjs";
import { stripHtml } from "./event-html.mjs";
import { ptClockString } from "../social/lib/pt-clock.mjs";

const UA = "SouthBaySignal/1.0 (stanwood.dev; public civic data aggregator)";
const DAY_MS = 86_400_000;
const CANCELLED = /\bcancel(?:led|ed|lation|ation)\b|\bpostponed\b/i;
const CLOSED_TITLE = /\b(?:closed|executive) session\b/i;
const COUNCIL_TITLE = /^(?:palo alto )?(?:city )?council(?: (?:regular|special|adjourned|joint|study))?(?: (?:meeting|session)){0,2}$/i;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const CAMPBELL = "https://campbellca.gov/m/calendar";
const CAMPBELL_COUNCIL = "https://www.campbellca.gov/189/City-Council";
const CUPERTINO = "https://www.cupertino.gov";
const CUPERTINO_SCHEDULE = CUPERTINO + "/Your-City/Divisions/Communications/City-Channel/Televised-Meeting-Schedule";
const MILPITAS_SCHEDULE = "https://www.milpitas.gov/881/Meeting-Schedule";
const PALO_ALTO = "https://www.paloalto.gov";

const attribute = (tag, name) => tag.match(new RegExp(`\\s${name}=(["'])(.*?)\\1`, "i"))?.[2];
const isoDate = (year, month, day) => {
  const value = [year, String(month).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
  const stamp = Date.parse(value);
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === value ? value : null;
};

export function inCouncilWindow(date, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isoDate(...date.split("-"))) return false;
  const days = (Date.parse(date) - Date.parse(today)) / DAY_MS;
  return days >= 0 && days <= 60;
}

export function compareCouncilMeetings(a, b) {
  // An untimed session might be first on a shared date. Keep its date-only evidence.
  return a.date.localeCompare(b.date) || (a.startTime ?? "").localeCompare(b.startTime ?? "");
}

/** The first of `meetings` and, as its following meeting, the first on a later date. */
export function nextAndFollowing(meetings) {
  const [next, ...rest] = [...meetings].sort(compareCouncilMeetings);
  return next ? { next, following: rest.find(meeting => meeting.date > next.date) ?? null } : null;
}

function calendarMeeting({ date, startTime, bodyName, location = null, url, closedSessionStart }, provider, sourceUrl) {
  return confirmMeeting({
    date, startTime, bodyName, location, url, closedSession: false, agendaItems: [],
    ...(closedSessionStart ? { closedSessionStart } : {}),
    displayDate: new Date(date + "T12:00:00Z").toLocaleDateString("en-US", {
      weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
    }),
  }, { provider, sourceUrl, observedDate: date });
}

async function getText(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": UA },
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw Error(`HTTP ${response.status}: ${url}`);
  return response.text();
}

const COUNCIL_SITES = new Set(["sanjose", "mountainview", "santaclara"]);

// A status or short meeting label is evidence. An agenda topic about
// cancellation of an agreement or postponement of a hearing is not.
export function isCouncilWithdrawalNotice(site, ...fields) {
  const label = /^(?:notice of )?(?:(?:city council )?meeting )?(?:cancell?ation|postponement)(?: notice)?[.!]?$/i;
  // In a label like "Cancellation Notice - Final", Final describes
  // the notice, not the meeting. Keep matching the whole label.
  return COUNCIL_SITES.has(site) && fields.some(value =>
    label.test(String(value ?? "").trim().replace(/\s*[-–—]\s*final$/i, "")));
}

// Calendar-only confirmations may have no API event number. Compare just
// the city's own record identifiers, never a shared calendar or department
// link. A public ID/GUID pair and an API LEGID are different namespaces.
export function legistarRecordKey(href) {
  const url = URL.parse(href ?? "");
  if (!url || url.username || url.password || url.pathname !== "/MeetingDetail.aspx") return null;
  const site = url.origin.match(/^https:\/\/([a-z]+)\.legistar\.com$/)?.[1];
  if (!COUNCIL_SITES.has(site)) return null;
  const params = url.searchParams;
  const single = key => params.getAll(key).length === 1 ? params.get(key) : "";
  if (params.has("LEGID")) {
    const event = single("LEGID");
    return !params.has("ID") && /^[1-9]\d*$/.test(event) ? site + ":event:" + event : null;
  }
  const id = single("ID"), guid = single("GUID").toLowerCase();
  return /^[1-9]\d*$/.test(id) && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/.test(guid)
    ? site + ":record:" + id + ":" + guid : null;
}

export function sameLegistarEvent(a, b) {
  if (Number.isSafeInteger(a.legistarEventId) && Number.isSafeInteger(b.legistarEventId)) {
    return a.legistarEventId === b.legistarEventId;
  }
  const key = legistarRecordKey(a.url);
  return key !== null && key === legistarRecordKey(b.url);
}

function sameCivicClerkEvent(a, b) {
  return Number.isSafeInteger(a.civicClerkEventId) && a.civicClerkEventId === b.civicClerkEventId;
}

export function isRegularCouncilMeeting({ bodyName, confirmation }) {
  return /^City Council (?:Regular )?Meeting$/i.test(bodyName)
    || (bodyName === "Town Council" && confirmation?.provider === "town-of-los-gatos-schedule");
}

export function isCancelledCalendarSlot(meeting, cancellations) {
  return cancellations.some(row => sameLegistarEvent(row, meeting) || sameCivicClerkEvent(row, meeting)
    || (row.date === meeting.date && (!row.regularOnly || isRegularCouncilMeeting(meeting))
    && (!row.scheduledTime || [meeting.startTime, meeting.closedSessionStart, meeting.scheduledTime].includes(row.scheduledTime))));
}

// An incomplete refresh can update a date or cancel a known slot explicitly.
// For the other dates it may only reuse exact, still-current published rows.
export function retainPublishedMeetings(previous, observed, cancellations, today, { generatedAt, lastStarted } = {}) {
  const clock = generatedAt && normalizeMeetingTime(ptClockString(new Date(generatedAt)));
  const unreplaced = row => isConfirmedMeeting(row) && !isCancelledCalendarSlot(row, cancellations)
    // A reviewed date has no public time or event ID to distinguish it from
    // a timed withdrawal on that day. Keep other sessions' matching rules.
    && !(fromReviewedCalendar(row) && cancellations.some(cancelled => cancelled.date === row.date))
    && !observed.some(meeting => meeting.date === row.date || sameLegistarEvent(meeting, row) || sameCivicClerkEvent(meeting, row));
  const started = row => row.date < today || (row.date === today && clock && row.startTime && row.startTime <= clock);
  const previousRows = storedMeetings(previous);
  const retained = previousRows.filter(row => unreplaced(row) && inCouncilWindow(row.date, today) && !started(row));
  // Removing an expired slot from the public list must not let the digest
  // fall back to an older agenda during the very same provider outage.
  const latest = [...previousRows, lastStarted].filter(row => unreplaced(row)
    && row.closedSession === false && started(row)).sort(compareCouncilMeetings).at(-1);
  const slots = nextAndFollowing([...observed, ...retained]);
  return {
    meeting: slots ? withFollowingMeeting(slots.next, slots.following) : null,
    retainedDates: slots ? [slots.next, slots.following].filter(row => retained.includes(row)).map(row => row.date) : [],
    ...(latest ? { lastStarted: latest } : {}),
  };
}

// Reviewed city documents paired with a dated public announcement for each
// council (ops/mini/data-refresh/README.md). Apply only to the empty snapshot
// we reviewed, during the original denial. A later refresh can retain, replace
// or withdraw a slot but can never seed it again from these documents.
const REVIEWED_CALENDARS = new Map([
  ["san-jose", {
    date: "2027-01-12", site: "sanjose", provider: "City of San José 2026–27 council calendar",
    sourceUrl: "https://legistar.granicus.com/sanjose/attachments/16ba8a02-a6c9-4809-b53e-df37a02a24ac.pdf",
  }],
  ["mountain-view", {
    date: "2027-01-12", site: "mountainview", provider: "City of Mountain View council swearing-in announcement",
    sourceUrl: "https://content.govdelivery.com/accounts/CAMOUNTAINVIEW/bulletins/431b36b",
  }],
]);

export function fromReviewedCalendar(row) {
  return [...REVIEWED_CALENDARS.values()].some(entry => row.confirmation?.sourceUrl === entry.sourceUrl);
}

export function reviewedCouncilDate(city, previous, schedule, today, now) {
  const entry = REVIEWED_CALENDARS.get(city);
  if (!entry || previous?.generatedAt !== "2026-12-16T04:10:45.686Z" || previous.meetings?.[city]
      || schedule.meeting || schedule.cancellations?.length || !inCouncilWindow(entry.date, today)) return null;
  const health = previous.sourceHealth?.[city];
  const denial = recentLegistarDenial(health, previous.generatedAt, now);
  if (health?.status !== "error" || health.cancellations?.length || !denial
      || denial.observedAt !== schedule.legistarDeniedAt || denial.detail !== schedule.detail?.split(" | ", 2).join(" | ")
      || !isConfirmedMeeting(health.lastStarted) || health.lastStarted.date !== "2026-12-15"
      || health.lastStarted.bodyName !== "City Council") return null;
  return calendarMeeting({
    date: entry.date, startTime: null, bodyName: "City Council", url: legistarMeetingUrl(entry.site, entry.date),
  }, entry.provider, entry.sourceUrl);
}

// The adjournment on page 4 of the Dec 8 agenda names the Dec 15 meeting.
// The Council's December calendar supplies the time. This one dated
// observation cannot establish continuing coverage or override a later edit.
export function santaClaraDecemberSchedule(schedule, previous, today, clock) {
  if (!schedule.detail || schedule.meeting || schedule.cancellations?.length
      || today !== "2026-12-11" || !clock || clock < "15:00" || !isConfirmedMeeting(previous)
      || previous.date !== today || previous.startTime !== "15:00" || previous.following
      || previous.bodyName !== "City Council and Authorities Concurrent") return schedule;
  const url = "https://santaclara.legistar.com/DepartmentDetail.aspx?GUID=32E11AAE-9E2A-411B-97B2-D576D68DEF1B&ID=35649&Mode=MainBody";
  return {
    ...schedule, partialCoverage: true,
    meeting: calendarMeeting({
      date: "2026-12-15", startTime: "19:00", bodyName: previous.bodyName,
      location: "City Hall Council Chambers", url,
    }, "City of Santa Clara December council calendar", url),
  };
}

export function confirmedCalendar(rows, today, provider, sourceUrl) {
  const upcoming = rows.filter(row => inCouncilWindow(row.date, today));
  const cancellations = upcoming.filter(row => row.cancelled && !row.closed)
    .map(({ date, scheduledTime, url }) => ({ date, scheduledTime, ...(legistarRecordKey(url) ? { url } : {}) }));
  const slots = nextAndFollowing(upcoming.filter(row =>
    !row.cancelled && !row.closed && !isCancelledCalendarSlot(row, cancellations)));
  const meeting = slots && withFollowingMeeting(
    calendarMeeting(slots.next, provider, sourceUrl),
    slots.following && calendarMeeting(slots.following, provider, sourceUrl),
  );
  return { meeting: meeting ?? null, cancellations };
}

function publicLegistarLink(href, calendarUrl) {
  const link = href && URL.parse(stripHtml(href), calendarUrl);
  return link?.origin === new URL(calendarUrl).origin && link.pathname === "/MeetingDetail.aspx"
    ? link.href : calendarUrl;
}

// The public Upcoming Meetings table includes dates before their agendas reach
// the Web API. Read the location and the schedule note separately.
function legistarListRows(html) {
  return Array.from(html.matchAll(/<tr\b[^>]*\bid="[^"]*_gridUpcomingMeetings_ctl00__\d+"[^>]*>([\s\S]*?)<\/tr>/gi), ([, row]) => {
    const cells = Array.from(row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi), match => match[1]);
    const [month, day, year] = stripHtml(cells[1]).split("/");
    const date = isoDate(year, month, day);
    if (!date || !cells[5]) throw Error("Unrecognized Legistar upcoming meeting row");
    return {
      date,
      bodyName: stripHtml(cells[0]),
      time: stripHtml(cells[3]),
      location: stripHtml(cells[4].split(/<br\s*\/?>/i)[0]) || null,
      note: stripHtml(cells[4].match(/<em\b[^>]*>([\s\S]*?)<\/em>/i)?.[1]?.replace(/<br\s*\/?>/gi, " | ")),
      meetingLink: cells[5].match(/<a\b[^>]*>/i)?.[0] ?? "",
      agenda: stripHtml(cells[6]),
    };
  });
}

// San José and Cupertino's department calendars expose a dated month grid.
// The main list can omit next-month appointments that are visible in this grid.
function legistarMonthRows(html, body) {
  const rows = [];
  for (const [, cell] of html.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)) {
    const date = cell.match(/href="#(\d{4}-\d{2}-\d{2})"[^>]*\bclass="rsDateHeader"/)?.[1];
    if (!date) continue;
    for (const [, entry] of cell.matchAll(/(<a\b[^>]*id="[^"]*_hypMeetingDetail"[^>]*>[\s\S]*?)(?=<a\b[^>]*id="[^"]*_hypMeetingDetail"|$)/gi)) {
      const meetingLink = entry.match(/^<a\b[^>]*>/i)[0];
      const title = stripHtml(entry.slice(meetingLink.length, entry.indexOf("</a>")));
      const [, name, time] = title.match(/^(.*?)\s+(\d{1,2}(?::\d{2})?\s*[AP]M)$/i) ?? [null, title];
      const note = stripHtml(entry.match(/<em\b[^>]*>([\s\S]*?)<\/em>/i)?.[1]?.replace(/<br\s*\/?>/gi, " | "));
      rows.push({ date, bodyName: /^CC$/i.test(name) ? body : name, time, note, meetingLink });
    }
  }
  return rows;
}

export function hasCupertinoPublicBlock(note) {
  return /\b(?<!non[- ])televised (?:regular|special|study) (?:meeting|session)\b/i.test(note);
}

export async function fetchLegistarCalendar({ site, body, departmentCalendar }, today, cleanLocation) {
  const url = departmentCalendar ?? `https://${site}.legistar.com/Calendar.aspx`;
  const html = await getText(url);
  const marker = departmentCalendar ? /\bclass="rsDateHeader"/ : /\bid="[^"]*_gridUpcomingMeetings_ctl00"/;
  if (!marker.test(html)) throw Error(`Missing Legistar calendar: ${url}`);
  const rows = departmentCalendar ? legistarMonthRows(html, body) : legistarListRows(html);
  const council = rows.filter(row => legistarEventBodyName({
    EventBodyName: row.bodyName, EventComment: row.note,
  }) === body).map(row => {
    const scheduledTime = normalizeMeetingTime(row.time);
    const closed = isClosedSessionMeeting({ bodyName: row.bodyName, comment: row.note })
      && !(site === "cupertino" && hasCupertinoPublicBlock(row.note));
    const publicStart = resolvePublicStart({ startTime: scheduledTime, comment: row.note });
    const href = attribute(row.meetingLink, "href");
    // Cupertino's calendar can open with a closed or draft special session.
    // A public detail link and an explicitly public block can confirm its time.
    const uncertain = site === "cupertino"
      && (!href || !hasCupertinoPublicBlock(row.note) || CLOSED_TITLE.test(row.note));
    return {
      ...row, ...publicStart, scheduledTime, closed,
      startTime: uncertain ? null : publicStart.startTime,
      cancelled: CANCELLED.test([row.time, row.location, row.note, row.agenda].join(" "))
        || isCouncilWithdrawalNotice(site, row.time, row.location, row.note, row.agenda),
      location: cleanLocation(row.location),
      url: publicLegistarLink(href, url),
    };
  });
  return confirmedCalendar(council, today, "legistar-public-calendar", url);
}

// The city posts its public broadcasts independently of Legistar. This
// schedule is useful for positive dates and explicit cancellations only.
async function cupertinoCouncilRows() {
  const allowed = publicCalendarAccess(await getText(CUPERTINO + "/robots.txt"), "Cupertino");
  if (!allowed(CUPERTINO_SCHEDULE)) throw Error("Cupertino televised schedule is excluded by robots.txt");
  const html = await getText(CUPERTINO_SCHEDULE);
  const section = html.match(/<h2\b[^>]*>\s*Live Televised Meeting\/Event Schedule\s*<\/h2>([\s\S]*?)<\/div>/i)?.[1];
  if (!section) throw Error("Missing Cupertino televised meeting schedule");
  const lines = section.split(/<br\b[^>]*>|<\/p>/i).map(stripHtml).filter(Boolean);
  const rows = [];
  for (const [index, title] of lines.entries()) {
    if (!/^(?:City Council(?: (?:Regular|Special|Study Session))?(?: Meeting)?|City Council (?:Oath of Office|Swearing-In) Ceremony)$/i.test(title)) continue;
    const [, month, day, year, time, status] = lines[index + 1]?.match(
      /^\w+,\s+([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})\s*[-–—]\s*(.+?)\s*\((Live|Canceled|Cancelled|Postponed)\)$/i,
    ) ?? [];
    const monthNumber = MONTHS.findIndex(value => value === month?.slice(0, 3)) + 1;
    const date = monthNumber && isoDate(year, monthNumber, day);
    const startTime = normalizeMeetingTime(time);
    if (!date || !startTime) throw Error("Unrecognized Cupertino televised council meeting");
    rows.push({
      date, startTime, scheduledTime: startTime, bodyName: "City Council", location: "Cupertino Community Hall",
      url: CUPERTINO_SCHEDULE, cancelled: CANCELLED.test(status),
    });
  }
  if (!rows.length) throw Error("Cupertino televised schedule has no dated council entries");
  return rows;
}

export async function fetchCupertinoSchedule(today) {
  const rows = await cupertinoCouncilRows();
  return confirmedCalendar(rows, today, "cupertino-televised-schedule", CUPERTINO_SCHEDULE);
}

// The broadcast list includes elapsed dates. Check every row before
// grouping by day so a cancellation or a second session cannot be hidden.
export async function cupertinoConfirmsAgenda(date, startTime, today, clock) {
  const rows = await cupertinoCouncilRows();
  const sameDay = rows.filter(row => row.date === date);
  const started = row => row.date < today || (row.date === today && row.startTime <= clock);
  return sameDay.length === 1 && !sameDay[0].cancelled && started(sameDay[0])
    && sameDay[0].startTime === startTime
    && !rows.some(row => row.date > date && !row.cancelled && started(row));
}

function shortDate(date) {
  const [year, month, day] = date.split("-");
  return `${month}/${day}/${year}`;
}

export async function fetchCampbellCalendar(today) {
  const end = new Date(Date.parse(today) + 60 * DAY_MS).toISOString().slice(0, 10);
  const query = new URLSearchParams({ cat: "22", startDate: shortDate(today), endDate: shortDate(end) });
  // CivicPlus's public City Council view supplies date, time and destination in
  // a single request. Campbell requests ten seconds between requests.
  const url = `${CAMPBELL}?${query}`;
  const html = await getText(url);
  if (!/\bid="categories-options"/.test(html)) throw Error("Missing Campbell calendar");
  const days = html.split(/id="calendar-events-header-(\d{4}-\d{2}-\d{2})"/);
  const rows = [];
  for (let i = 1; i < days.length; i += 2) {
    for (const [, event] of days[i + 1].matchAll(/<li\b[^>]*\bcalendar-list-event\b[^>]*>([\s\S]*?)<\/li>/gi)) {
      const [, href, label] = event.match(/<a\b[^>]*href="(\/m\/calendar\/event\/detail\/\d+)"[^>]*>([\s\S]*?)<\/a>/i) ?? [];
      const title = stripHtml(label);
      const bodyName = title.replace(CANCELLED, "").replace(/^[\s:–—-]+|[\s:–—-]+$/g, "");
      if (!href || !COUNCIL_TITLE.test(bodyName)) continue;
      const details = stripHtml(event);
      const startTime = normalizeMeetingTime(details.match(/\b(\d{1,2}(?::\d{2})?\s*[AP]M)\s*[-–—]/i)?.[1]);
      rows.push({
        date: days[i], bodyName, startTime, scheduledTime: startTime,
        location: stripHtml(event.match(/class="calendar-location-content"[^>]*>([\s\S]*?)<\/div>/i)?.[1]) || null,
        url: new URL(href, CAMPBELL).href,
        cancelled: CANCELLED.test(title),
      });
    }
  }
  return confirmedCalendar(rows, today, "campbell-city-calendar", url);
}

// The council page lists exact dates independently of the mobile calendar.
// It gives typical meeting hours separately, so leave each date untimed.
export async function fetchCampbellCouncilSchedule(today, cancelledDates = new Set()) {
  const html = await getText(CAMPBELL_COUNCIL);
  const schedule = html.match(/\b(\d{4})\s+CITY COUNCIL MEETING DATES\s*<\/strong>([\s\S]*?)<h[1-6]\b/i);
  if (!schedule) throw Error("Missing Campbell City Council meeting schedule");
  const rows = [];
  for (const fragment of schedule[2].split(/<br\b[^>]*>|<\/p>/i)) {
    const line = stripHtml(fragment);
    if (!line) continue;
    const [, month, day, year = schedule[1], note = ""] = line.match(
      /^(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:,\s*(\d{4}))?(?:\s*\(([^)]+)\))?$/i,
    ) ?? [];
    const monthNumber = MONTHS.findIndex(value => value.toLowerCase() === month?.slice(0, 3).toLowerCase()) + 1;
    const date = month && isoDate(year, monthNumber, day);
    if (!date) throw Error("Unrecognized Campbell City Council schedule date");
    rows.push({ date, bodyName: "City Council", startTime: null, url: CAMPBELL_COUNCIL,
      cancelled: CANCELLED.test(note) || cancelledDates.has(date) });
  }
  return confirmedCalendar(rows, today, "campbell-council-schedule", CAMPBELL_COUNCIL).meeting;
}

const MILPITAS_DATE = /\b([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,\s*(\d{4}))?\b/i;
const STRUCK = /<(?:s|strike|del)\b|text-decoration(?:-line)?\s*:\s*line-through/i;

function milpitasDate(fields, replacementDate) {
  if (!fields) return null;
  const [, month, day, explicitYear] = fields;
  const monthNumber = MONTHS.findIndex(value => value.toLowerCase() === month.slice(0, 3).toLowerCase()) + 1;
  if (!monthNumber || (!explicitYear && !replacementDate)) return null;
  const [replacementYear, replacementMonth] = replacementDate?.split("-").map(Number) ?? [];
  // An "in lieu of" note can omit the year for a move across New Year's Day.
  const monthOffset = monthNumber - replacementMonth;
  const year = explicitYear ?? replacementYear - (monthOffset > 6 ? 1 : monthOffset < -6 ? -1 : 0);
  return isoDate(year, monthNumber, day);
}

export async function fetchMilpitasCouncilSchedule(today) {
  // The public page pairs concrete dates, times and notes. Its 2027 table also
  // includes two December 2026 rows, so use each row's year.
  const sections = (await getText(MILPITAS_SCHEDULE)).split(/<h[2-6]\b[^>]*>/i);
  const meetings = [];
  const cancellations = [];
  const revisedRegularDates = new Set();
  let datedRows = 0;
  let currentCalendar = false;
  for (const section of sections) {
    const year = section.match(/^\s*(\d{4})\s+Meeting Dates\s*<\/h[2-6]>/i)?.[1];
    if (!year || !/\bAdopted by City Council\b/i.test(section)) continue;
    const table = section.match(/<table\b[^>]*>([\s\S]*?)<\/table>/i)?.[1];
    if (!table || !/Meeting Type and Notes/i.test(table)) throw Error("Unrecognized Milpitas council schedule table");
    if (year >= today.slice(0, 4)) currentCalendar = true;

    for (const [, row] of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const cells = Array.from(row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi), match => match[1]);
      if (!cells.length || (cells.length === 1 && /^No Meetings Scheduled\b/i.test(stripHtml(cells[0])))) continue;
      const date = milpitasDate(stripHtml(cells[0]).match(MILPITAS_DATE));
      if (!date || cells.length !== 3) throw Error("Unrecognized Milpitas council schedule date");
      datedRows++;

      const times = cells[1].split(/<br\b[^>]*>/i);
      const notes = cells[2].split(/<br\b[^>]*>/i);
      for (const [index, html] of notes.entries()) {
        const note = stripHtml(html);
        if (!note) continue;
        const timeHtml = times[index] ?? "";
        const time = stripHtml(timeHtml);
        const startTime = normalizeMeetingTime(time.replace(CANCELLED, "").trim());
        const cancelled = CANCELLED.test(`${time} ${note}`) || CANCELLED.test(stripHtml(cells[0]))
          || /\brescheduled to\b/i.test(note)
          || [cells[0], timeHtml, html].some(cell => STRUCK.test(cell));
        const bodyName = /\bstudy session\b/i.test(note) ? "City Council Study Session"
          : /\bspecial\b/i.test(note) ? "City Council Special Meeting" : "City Council Regular Meeting";
        if (CLOSED_TITLE.test(note)) continue;
        if (cancelled) {
          if (inCouncilWindow(date, today)) {
            cancellations.push({ date, scheduledTime: startTime, ...(!startTime && isRegularCouncilMeeting({ bodyName }) ? { regularOnly: true } : {}) });
          }
          continue;
        }
        if (/\b(?:tentative|if needed)\b/i.test(note)) continue;
        if (!/\b(?:regular meeting|special meeting|study session)\b/i.test(note)) {
          throw Error("Unrecognized Milpitas council schedule meeting type");
        }

        const replacementNote = note.match(/\b(?:in lieu of|rescheduled from)\s+(.+)/i)?.[1];
        const replacedDate = replacementNote && milpitasDate(replacementNote.match(MILPITAS_DATE), date);
        if (replacedDate && replacedDate !== date && inCouncilWindow(replacedDate, today)) {
          cancellations.push({ date: replacedDate, regularOnly: true });
        }
        if (!inCouncilWindow(date, today)) continue;
        if (!startTime) throw Error("Unrecognized Milpitas council schedule time");
        if (isRegularCouncilMeeting({ bodyName }) && /<(?:em|i)\b/i.test(timeHtml)) revisedRegularDates.add(date);
        meetings.push(calendarMeeting({ date, startTime, bodyName, url: MILPITAS_SCHEDULE },
          "City of Milpitas adopted meeting schedule", MILPITAS_SCHEDULE));
      }
    }
  }
  if (!currentCalendar || !datedRows) throw Error("Missing current adopted Milpitas council schedule");
  return { meetings, cancellations, revisedRegularDates };
}

// Saratoga's council page lists dated public meetings before the Agenda
// Center posts their packets. The widget does not publish times or rooms.
export async function fetchSaratogaCouncilSchedule(url, today, cancelledDates) {
  const html = await getText(url);
  const widget = html.match(/<div\b[^>]*\bdata-event-list-row="true"[^>]*>([\s\S]*?)<\/ol>/i)?.[1] ?? "";
  const input = widget.match(/<input\b[^>]*\bname="day-list"[^>]*>/i)?.[0] ?? "";
  const dates = JSON.parse(stripHtml(attribute(input, "value")) || "null");
  if (!Array.isArray(dates) || dates.some(date => typeof date !== "string" || isoDate(...date.split("-")) !== date)) {
    throw Error("Missing or invalid Saratoga council calendar dates");
  }

  const datesByHeading = new Map(dates.map(date => [
    new Date(date + "T12:00:00Z").toLocaleDateString("en-US", {
      weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
    }), date,
  ]));
  // An incomplete widget must reach the source-error path so it cannot
  // clear dates that were already confirmed.
  const missingDates = new Set(dates.filter(date => inCouncilWindow(date, today)));
  const rows = [];
  for (const [, entry] of widget.matchAll(/<li\b[^>]*\bdata-event-i-d="\d+"[^>]*>([\s\S]*?)<\/li>/gi)) {
    const heading = stripHtml(entry.match(/<(h[34])\b[^>]*>([\s\S]*?)<\/\1>/i)?.[2]).replaceAll(".", "");
    const date = datesByHeading.get(heading);
    if (!date) throw Error("Unrecognized Saratoga council calendar date heading");
    if (!inCouncilWindow(date, today)) continue;

    const [, href, label] = entry.match(/<a\b[^>]*\bhref="(\/Calendar\.aspx\?EID=\d+)"[^>]*>([\s\S]*?)<\/a>/i) ?? [];
    const title = stripHtml(label);
    if (!href || !/\bCity Council Meeting\b/i.test(title)) {
      throw Error(`Unrecognized Saratoga council calendar row for ${date}`);
    }
    missingDates.delete(date);
    rows.push({
      date,
      startTime: null,
      bodyName: /special meeting/i.test(title) ? "City Council Special Meeting" : "City Council",
      url: new URL(href, url).href,
      cancelled: cancelledDates.has(date) || CANCELLED.test(title),
      closed: isClosedSessionMeeting({ bodyName: title }),
    });
  }
  if (missingDates.size) {
    throw Error(`Missing Saratoga council calendar rows for ${[...missingDates].join(", ")}`);
  }
  return confirmedCalendar(rows, today, "civicengage-public-calendar", url).meeting;
}

function paloAltoIndex(today, page) {
  const [year, month, day] = today.split("-");
  const date = `${MONTHS[Number(month) - 1]} ${Number(day)} ${year}`;
  return `${PALO_ALTO}/Events-Directory?dlv_OC%20CL%20Public%20Events%20Listing=`
    + `(dd_OC%20Composite%20Date=${encodeURIComponent(date)})(dd_OC%20Event%20Categories=City%20Council%20Meetings)`
    + (page > 1 ? `(pageindex=${page})` : "");
}

// The city's current robots file has one wildcard group and path exclusions.
// Check it before following dynamic detail URLs, including future years.
function publicCalendarAccess(robots, city) {
  const agents = Array.from(robots.matchAll(/^User-agent:[ \t]*(\S+)[ \t\r]*$/gim), match => match[1]);
  if (agents.length !== 1 || agents[0] !== "*" || /^(?:Allow|Crawl-delay):/im.test(robots)) {
    throw Error(city + " robots policy changed");
  }
  const denied = Array.from(robots.matchAll(/^Disallow:[ \t]*(\S+)/gim), ([, value]) => {
    const anchored = value.endsWith("$");
    const path = anchored ? value.slice(0, -1) : value;
    const pattern = path.split("*").map(part => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*");
    return new RegExp("^" + pattern + (anchored ? "$" : ""));
  });
  return url => {
    const { pathname, search } = new URL(url);
    return !denied.some(rule => rule.test(pathname + search));
  };
}

function paloAltoListRows(html, url) {
  const count = html.match(/\b(\d+)\s+Result\(s\) Found\b/i)?.[1];
  if (count === undefined) throw Error("Missing Palo Alto event directory results");
  const rows = Array.from(html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi), ([, article]) => {
    const [day, month, year] = ["date", "month", "year"].map(part =>
      article.match(new RegExp(`class="part-${part}">([^<]+)<`))?.[1]);
    const date = day && year ? isoDate(year, MONTHS.indexOf(month) + 1, day) : null;
    const title = stripHtml(article.match(/<h2\b[^>]*class="list-item-title"[^>]*>([\s\S]*?)<\/h2>/i)?.[1]);
    const detail = URL.parse(stripHtml(attribute(article.match(/<a\b[^>]*>/i)?.[0] ?? "", "href")), url);
    const address = stripHtml(article.match(/class="list-item-address">([\s\S]*?)<\/p>/i)?.[1]);
    const slug = detail?.pathname.replace(/-/g, " ");
    const council = detail?.origin === PALO_ALTO && /^\/Events-Directory\/City-Clerk\//.test(detail.pathname)
      && COUNCIL_TITLE.test(title) && !CANCELLED.test(slug) && !CLOSED_TITLE.test(slug);
    return { date, council, title, url: detail?.href, location: address.split(",")[0] || null };
  }).filter(row => row.date);
  if (Number(count) && !rows.length) throw Error("Palo Alto directory returned results without dated event cards");
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

function paloAltoMeetingTime(html, date) {
  const title = stripHtml(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  if (CANCELLED.test(title) || CLOSED_TITLE.test(title)) return { ineligible: true, withdrawn: true };
  const datedTags = Array.from(html.matchAll(/<li\b[^>]*\bdata-start-year=(?:"[^"]+"|'[^']+')[^>]*>/gi), match => match[0]);
  if (!COUNCIL_TITLE.test(title) || !datedTags.length) throw Error("Missing dated Palo Alto council meeting details");
  const starts = new Set();
  for (const tag of datedTags) {
    const observed = isoDate(...["year", "month", "day"].map(key => attribute(tag, `data-start-${key}`)));
    if (observed !== date) continue;
    const hour = attribute(tag, "data-start-hour");
    const minute = attribute(tag, "data-start-mins");
    starts.add(hour != null && minute != null ? normalizeMeetingTime(`${hour}:${minute.padStart(2, "0")}`) : null);
  }
  if (starts.size === 0) return { ineligible: true };
  return { startTime: starts.size === 1 ? [...starts][0] : null };
}

// An empty directory can be an outage. Recheck only permitted, previously
// published Clerk pages. One detail page cannot establish a complete calendar.
async function recheckPaloAltoDetails(previous, today, allowed) {
  const meetings = [], cancellations = [];
  const errors = ["Palo Alto event directory returned no results"];
  for (const row of storedMeetings(previous)) {
    const url = URL.parse(row.url);
    if (!isConfirmedMeeting(row) || !inCouncilWindow(row.date, today)
        || url?.origin !== PALO_ALTO || !url.pathname.startsWith("/Events-Directory/City-Clerk/")
        || !allowed(url.href)) continue;
    try {
      const detail = paloAltoMeetingTime(await getText(url.href), row.date);
      if (detail.withdrawn) {
        cancellations.push({ date: row.date, scheduledTime: row.startTime });
      } else if (detail.ineligible) {
        errors.push(`Clerk page no longer confirms ${row.date}`);
      } else if (detail.startTime) {
        meetings.push(calendarMeeting({ ...row, startTime: detail.startTime }, "palo-alto-city-calendar", url.href));
      }
    } catch (error) {
      errors.push(error.message);
    }
  }
  const slots = nextAndFollowing(meetings);
  return { meeting: slots ? withFollowingMeeting(slots.next, slots.following) : null,
    detail: errors.join(" | "), partialCoverage: true, cancellations };
}

export async function fetchPaloAltoSchedule(today, previous) {
  const allowed = publicCalendarAccess(await getText(PALO_ALTO + "/robots.txt"), "Palo Alto");
  const candidates = [];
  // Read the public slots on the first two dates: the next meeting and the one after it.
  const lastNeededDate = () => [...new Set(candidates.map(meeting => meeting.date))][1];
  let pages = 1;
  for (let page = 1; page <= pages; page++) {
    const url = paloAltoIndex(today, page);
    if (!allowed(url)) throw Error("Palo Alto event directory is excluded by robots.txt");
    const html = await getText(url);
    if (page === 1 && (/<p\b[^>]*class="no-item-text"[^>]*>\s*No results found\./i.test(html)
        || /\b0\s+Result\(s\) Found\b/i.test(html))) {
      return recheckPaloAltoDetails(previous, today, allowed);
    }
    const rows = paloAltoListRows(html, url);
    const pagination = html.match(/\bPage (\d+) of (\d+)\b/);
    if (pagination && Number(pagination[1]) !== page) throw Error("Palo Alto event pagination changed");
    pages = Number(pagination?.[2] ?? 1);
    for (const row of rows.filter(row => row.council && inCouncilWindow(row.date, today))) {
      if (lastNeededDate() && row.date > lastNeededDate()) break;
      const detail = allowed(row.url) ? paloAltoMeetingTime(await getText(row.url), row.date) : {};
      if (detail.ineligible) continue;
      candidates.push(calendarMeeting({
        ...row, bodyName: row.title, startTime: detail.startTime ?? null,
      }, "palo-alto-city-calendar", detail.startTime ? row.url : url));
    }
    const lastDate = rows.at(-1)?.date;
    const neededDate = lastNeededDate();
    if (lastDate && ((neededDate && lastDate > neededDate) || (lastDate > today && !inCouncilWindow(lastDate, today)))) break;
    if (page === 8 && page < pages) {
      // The next meeting is settled once a later row appears. The one after
      // it is optional, so stop here rather than lose the next meeting.
      if (lastDate && lastDate > candidates[0]?.date) break;
      throw Error("Palo Alto calendar did not cover the upcoming window within eight pages");
    }
  }
  const slots = nextAndFollowing(candidates);
  return { meeting: slots ? withFollowingMeeting(slots.next, slots.following) : null };
}

export async function fetchPaloAltoMeeting(today) {
  const schedule = await fetchPaloAltoSchedule(today);
  if (schedule.detail) throw Error(schedule.detail);
  return schedule.meeting;
}
