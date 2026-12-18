import { setTimeout as delay } from 'node:timers/promises';
import { confirmMeeting, normalizeMeetingTime, pdfTextLines, ptDateISO, storedMeetings, withFollowingMeeting } from './civic-meetings.mjs';
import { stripHtml } from './event-html.mjs';

export const LOS_GATOS_MEETINGS_PAGE = 'https://www.losgatosca.gov/3044/Town-Council-Public-Meetings-Information';
export const LOS_GATOS_PROVIDER = 'Town of Los Gatos';
const UA = 'SouthBaySignal/1.0 (stanwood.dev; public civic data aggregator)';
const REORGANIZATION_NOTICE = {
  posted: '2026-11-20',
  date: '2026-12-08',
  url: 'https://www.losgatosca.gov/m/newsflash/home/detail/3046',
};
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december'];
const ROW = new RegExp(`^\\s*\\*?\\s*(${MONTHS.join('|')})\\s+(\\d{1,2}),?\\s+(\\d{4})\\s+Regular\\s+Council\\s+Meeting(?:\\s+(CANCELLED|CANCELED))?\\s*$`, 'i');

const SCHEDULE_LABEL = /^(?:(\d{4})\s+)?Town Council Meeting Schedule(?:\s+(\d{4}))?(?:\s+\(PDF\))?$/i;
const REPLACED_SCHEDULE = 'https://www.losgatosca.gov/DocumentCenter/View/16888/Town-Council-Meeting-Schedule-';
const AMBIGUOUS = 'Los Gatos council page must link one unambiguous meeting schedule per year';
const EXHAUSTED = 'Los Gatos published schedule has no future uncancelled meeting to verify';

// The town puts the year in a widget heading above a generic document link.
// Multiple documents need explicit, distinct years. Never use link order or filenames.
function scheduleLinks(html) {
  const links = new Map();
  let headingYear;
  let hasDatedLink = false;
  const tags = /<\/section>|<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>|<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  for (const [, heading, attrs, content] of String(html).matchAll(tags)) {
    const label = stripHtml(heading ?? content).match(SCHEDULE_LABEL);
    const year = label?.[1] ?? label?.[2];
    if (label?.[1] && label[2]) throw Error(AMBIGUOUS);
    if (attrs == null) {
      headingYear = year;
      continue;
    }
    if (!label) continue;
    if (year) hasDatedLink = true;
    const href = attrs.match(/\shref\s*=\s*(["'])(.*?)\1/i)?.[2];
    if (!href || (headingYear && year && headingYear !== year)) throw Error(AMBIGUOUS);
    const url = new URL(href.replace(/&amp;/g, '&'), LOS_GATOS_MEETINGS_PAGE);
    if (url.origin !== new URL(LOS_GATOS_MEETINGS_PAGE).origin || url.username || url.password
      || !/^\/DocumentCenter\/View\/\d+(?:\/|$)/.test(url.pathname)) {
      throw Error('Los Gatos schedule link is not an official town document');
    }
    url.hash = '';
    const expected = year ?? headingYear;
    if (links.has(url.href) && links.get(url.href) !== expected) throw Error(AMBIGUOUS);
    links.set(url.href, expected);
  }
  const years = new Set(links.values());
  if (!links.size || years.size !== links.size || (links.size > 1 && years.has(undefined))) throw Error(AMBIGUOUS);
  // On Dec 17 the town replaced 16888 in place with its 2027 PDF but left
  // the 2026 widget title. Only this single, undated link can span that edit.
  // Explicit link years and separate annual documents still bind exactly.
  if (links.size === 1 && !hasDatedLink && links.get(REPLACED_SCHEDULE) === '2026') {
    return [{ sourceUrl: REPLACED_SCHEDULE, years: ['2026', '2027'] }];
  }
  return [...links].map(([sourceUrl, year]) => ({ sourceUrl, years: year ? [year] : [] }));
}

export function losGatosScheduleUrl(html) {
  const links = scheduleLinks(html);
  if (links.length !== 1) throw Error(AMBIGUOUS);
  return links[0].sourceUrl;
}

function meetingWindow(today, maxDays = 60) {
  const start = Date.parse(today);
  const end = new Date(start + maxDays * 86_400_000);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today) || !Number.isSafeInteger(maxDays) || maxDays < 0
    || !Number.isFinite(end.getTime()) || new Date(start).toISOString().slice(0, 10) !== today) {
    throw Error('Invalid Los Gatos meeting window');
  }
  const lastDate = end.toISOString().slice(0, 10);
  const firstYear = today.slice(0, 4);
  const covers = year => year === firstYear || (Number(year) === Number(firstYear) + 1 && year <= lastDate.slice(0, 4));
  return { today, lastDate, covers };
}

// Validate each document in isolation, even the rows outside the publication window.
function scheduleRows(text, window, expectedYears = []) {
  const headings = [...String(text).matchAll(/\bTOWN\s+COUNCIL\s+MEETING\s+SCHEDULE\s+(\d{4})\s+CALENDAR\s+YEAR\b/gi)];
  const year = headings[0]?.[1];
  if (headings.length !== 1 || !window.covers(year) || (expectedYears.length && !expectedYears.includes(year))) {
    throw Error('Los Gatos meeting schedule is missing or inconsistent with the current calendar year or rollover window');
  }
  const rows = [];
  const seen = new Set();
  for (const line of String(text).split(/\r?\n/)) {
    if (!/Regular\s+Council\s+Meeting|\bCANCELLED\b|\bCANCELED\b/i.test(line)) continue;
    const match = line.match(ROW);
    if (!match) throw Error(`Unrecognized Los Gatos schedule row: ${line.trim()}`);
    const [, month, day, rowYear, cancelled] = match;
    const iso = `${rowYear}-${String(MONTHS.indexOf(month.toLowerCase()) + 1).padStart(2, '0')}-${day.padStart(2, '0')}`;
    const timestamp = Date.parse(iso);
    if (rowYear !== year || !Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== iso || seen.has(iso)) {
      throw Error(`Invalid or duplicate Los Gatos schedule date: ${iso}`);
    }
    seen.add(iso);
    rows.push({ date: iso, cancelled: Boolean(cancelled) });
  }
  if (!rows.length) throw Error('No dated council meetings parsed from the Los Gatos schedule');
  return rows;
}

function upcomingRows(rows, { today, lastDate }) {
  const upcoming = rows.filter(row => !row.cancelled && row.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const slots = upcoming.filter(row => row.date <= lastDate).slice(0, 2);
  const cancellations = rows.filter(row => row.cancelled && row.date >= today && row.date <= lastDate)
    .map(({ date }) => ({ date, regularOnly: true }));
  return { slots, cancellations, exhausted: !upcoming.length };
}

/** Exact dated rows, including cancellations and moved meetings; never recurrence math. */
export function nextLosGatosScheduleDate(text, options) {
  return losGatosScheduleDates(text, options)[0] ?? null;
}

export function losGatosScheduleDates(text, { today = ptDateISO(), maxDays = 60 } = {}) {
  const window = meetingWindow(today, maxDays);
  const { slots, exhausted } = upcomingRows(scheduleRows(text, window), window);
  if (exhausted) throw Error(EXHAUSTED);
  return slots.map(row => row.date);
}

function scheduledMeeting(date, sourceUrl) {
  // The annual schedule supplies a date. It includes no time, venue or agenda.
  return confirmMeeting({
    date,
    displayDate: new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
    }),
    startTime: null,
    bodyName: 'Town Council',
    location: null,
    closedSession: false,
    url: LOS_GATOS_MEETINGS_PAGE,
    agendaItems: [],
  }, { provider: 'town-of-los-gatos-schedule', sourceUrl });
}

function reorganizationStartTime(html) {
  const title = stripHtml(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]);
  const text = stripHtml(html.match(/<div class="article-content\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i)?.[1]);
  if (/\b(?:cancell?ed|cancell?ation|postponed)\b/i.test(`${title} ${text}`)) return null;
  const time = text.match(/\bThis Special Council Meeting will be on December 8, 2026 at (\d{1,2}:\d{2}\s*[ap]\.?\s*m\.?) in Council Chambers at 110 E\.? Main St\b/i)?.[1];
  return normalizeMeetingTime(time);
}

export async function fetchLosGatosSchedule({ fetchFn = globalThis.fetch, today = ptDateISO(), previousMeeting,
  pdfToText = pdfTextLines, sleep = delay } = {}) {
  // MuniCode's acquisition path is restricted. The town independently publishes
  // a dated, cancellation-aware schedule here. These page/document paths were
  // permitted by the town's robots policy when verified on 2026-10-21; its
  // calendar, RSS and iCalendar endpoints are restricted and are never requested.
  const get = async url => {
    const response = await fetchFn(url, {
      headers: { 'User-Agent': UA },
      redirect: 'error',
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw Error(`Los Gatos meeting source HTTP ${response.status}: ${url}`);
    return response;
  };
  const window = meetingWindow(today);
  const page = await get(LOS_GATOS_MEETINGS_PAGE);
  const documents = scheduleLinks(await page.text())
    .filter(link => !link.years.length || link.years.some(window.covers))
    .sort((a, b) => a.years[0].localeCompare(b.years[0]));
  if (!documents.length) throw Error('Los Gatos has no schedule for the current calendar year or rollover window');
  const rows = [];
  let detail;
  for (const { sourceUrl, years } of documents) {
    await sleep(10_000); // The town requests a ten-second delay before each document.
    try {
      const document = await get(sourceUrl);
      const bytes = new Uint8Array(await document.arrayBuffer());
      if (new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-') {
        throw Error('Los Gatos meeting schedule response is not a PDF');
      }
      const dates = scheduleRows(await pdfToText(bytes), window, years);
      rows.push(...dates.map(row => ({ ...row, sourceUrl })));
    } catch (error) {
      if (!rows.length) throw error;
      // Preserve verified December dates and withdrawals if January's PDF fails.
      detail = error.message;
      break;
    }
  }
  const { slots, cancellations, exhausted } = upcomingRows(rows, window);
  // Replacing a PDF early cannot withdraw a confirmed slot in the missing year.
  const missingYear = storedMeetings(previousMeeting).some(slot => slot.date >= today
    && !rows.some(row => row.date.slice(0, 4) === slot.date.slice(0, 4)));
  if (exhausted) detail ??= EXHAUSTED;
  if (missingYear) detail ??= 'Los Gatos no longer links the schedule for a previously confirmed date';
  if (!slots.length && !rows.some(row => row.date.slice(0, 4) === today.slice(0, 4))) {
    detail ??= 'Los Gatos next-year schedule has no meeting in the current window';
  }
  const regularDate = slots[0]?.date;
  // The annual PDF covers regular meetings. Check the town's dated special
  // meeting notice while its announced slot could be the next public meeting.
  let specialTime = null;
  if (today >= REORGANIZATION_NOTICE.posted && today <= REORGANIZATION_NOTICE.date
      && (!regularDate || REORGANIZATION_NOTICE.date <= regularDate)) {
    await sleep(10_000);
    try {
      const notice = await get(REORGANIZATION_NOTICE.url);
      specialTime = reorganizationStartTime(await notice.text());
    } catch (error) {
      console.warn(`Los Gatos special meeting notice unavailable: ${error.message}`);
    }
  }

  const date = specialTime ? REORGANIZATION_NOTICE.date : regularDate;
  if (!date) return { meeting: null, detail, cancellations };
  // The notice supplies this special meeting's time and venue, but no agenda.
  const next = specialTime ? confirmMeeting({
    date,
    displayDate: new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
    }),
    startTime: specialTime,
    bodyName: 'Town Council Special Meeting',
    location: 'Council Chambers, 110 E Main St',
    closedSession: false,
    url: REORGANIZATION_NOTICE.url,
    agendaItems: [],
  }, {
    provider: 'town-of-los-gatos-notice',
    sourceUrl: REORGANIZATION_NOTICE.url,
  }) : scheduledMeeting(date, slots[0].sourceUrl);
  const following = slots.find(row => row.date > date);
  return {
    meeting: withFollowingMeeting(next, following && scheduledMeeting(following.date, following.sourceUrl)),
    detail, cancellations, partialCoverage: Boolean(detail),
  };
}

export async function fetchLosGatosMeeting(options) {
  const { meeting, detail } = await fetchLosGatosSchedule(options);
  if (!meeting && detail) throw Error(detail);
  return meeting;
}
