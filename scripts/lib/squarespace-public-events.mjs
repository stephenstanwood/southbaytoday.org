import { stripHtml } from "./event-html.mjs";
import { addIsoDays, displayDate, displayTime, isoDate, isoDateParts, parseDatePT } from "./dates.mjs";
import { normalizeClockTime } from "./clock-time.mjs";

export const MOAH_CALENDAR_URL = "https://www.moah.org/moahevents";

export const PUBLIC_SQUARESPACE_CALENDARS = new Set([
  MOAH_CALENDAR_URL,
  "https://www.keplers.org/upcoming-events-internal",
  "https://www.eastwestbooks.org/events",
]);

// Squarespace supplies the first and last dates. Only the museum's
// event-specific visiting hours establish which days inside the range are open.
export function moahBayLugOccurrences(item, today) {
  if (!/^BayLUG Holiday LEGO®? Show$/i.test(item.title) || !item.endDate) return null;
  const first = isoDate(new Date(item.startDate));
  const last = isoDate(new Date(item.endDate));
  if (first === last) return null;
  if (last < today) return [];

  const text = stripHtml(item.body);
  const hours = text.match(/\bSaturdays? (?:and|&) Sundays?(?: only)?[,.]?\s+(\d{1,2}(?::\d{2})?\s*[ap]m)\s*(?:[-–—]|to)\s*(\d{1,2}(?::\d{2})?\s*[ap]m)\b/i);
  const time = displayTime(new Date(item.startDate));
  const advertisedEnd = displayTime(new Date(item.endDate));
  if (!hours || !time || !advertisedEnd
    || normalizeClockTime(hours[1]) !== time || normalizeClockTime(hours[2]) !== advertisedEnd
    || /\b(?:except|closed|cancell?ed|postponed)\b/i.test(text) || last > addIsoDays(first, 90)) {
    throw new Error(`Unrecognized BayLUG Holiday Show schedule: ${item.fullUrl}`);
  }

  // The club distinguishes last admission from closing for the 2026 run.
  // https://baylug.org/baylug_event/annual-holiday-show-2026-2027/
  const confirmed2026Hours = first === "2026-12-05" && last === "2027-01-09"
    && time === "11:00 AM" && advertisedEnd === "3:30 PM";
  const endTime = confirmed2026Hours ? "4:00 PM" : advertisedEnd;
  const ticketPrice = /\btickets?\s+\$(\d+(?:\.\d{1,2})?)\s*\/\s*person\b/i.exec(text)?.[1];
  const admission = {};
  if (ticketPrice !== undefined) {
    const amount = Number(ticketPrice);
    admission.cost = amount === 0 ? "free" : amount < 15 ? "low" : "paid";
    admission.costNote = `$${ticketPrice} per person.`;
    if (/\bmuseum members\s*=\s*free admission\b/i.test(text)) {
      admission.costNote += " Museum members enter free.";
    }
    // BayLUG and the museum confirm free admission for carried children.
    // https://baylug.org/holiday-show/ and https://www.moah.org/baylug-lego-holidays
    if (confirmed2026Hours && amount === 4) {
      admission.costNote += " Children under 3 enter free when carried by an adult, one child per adult.";
    }
  }
  const attendanceNote = confirmed2026Hours
    ? [`Last admission at ${advertisedEnd}.`, admission.costNote].filter(Boolean).join(" ")
    : null;
  const hasSpaceDisplay = /\bouter space\b/i.test(text) && /\btens of thousands of LEGO\b/i.test(text);
  const occurrences = [];
  for (let date = first < today ? today : first; date <= last; date = addIsoDays(date, 1)) {
    if (![0, 6].includes(isoDateParts(date).weekday)) continue;
    occurrences.push({
      date, displayDate: displayDate(parseDatePT(date)), time, endTime,
      ...admission,
      ...(attendanceNote ? { attendanceNote } : {}),
      ...(hasSpaceDisplay ? { description: "Explore outer space built from tens of thousands of LEGO bricks by the Bay Area LEGO Users Group." } : {}),
    });
  }
  return occurrences;
}

/** Read only links in the public calendar's upcoming-event cards. */
export function parseSquarespacePublicCalendar(html, calendarUrl) {
  if (!/\beventlist--upcoming\b/.test(html)) throw new Error("Squarespace calendar markup not recognized");
  const listings = [];
  for (const match of html.matchAll(/<article\b[^>]*class=["'][^"']*\beventlist-event--upcoming\b[^"']*["'][^>]*>([\s\S]*?)<\/article>/gi)) {
    const card = match[1];
    const link = card.match(/<a\b[^>]*href=["']([^"']+)["'][^>]*class=["'][^"']*\beventlist-title-link\b[^"']*["'][^>]*>([\s\S]*?)<\/a>/i);
    const date = card.match(/<time\b[^>]*class=["']event-date["'][^>]*datetime=["'](\d{4}-\d{2}-\d{2})["']/i)?.[1];
    if (!link || !date) throw new Error("Squarespace occurrence missing title, URL or date");
    const url = new URL(link[1], calendarUrl);
    if (url.origin !== new URL(calendarUrl).origin || !url.pathname.startsWith(new URL(calendarUrl).pathname + "/") || url.search || url.hash) {
      throw new Error("Squarespace occurrence is not a public detail page");
    }
    const excerpt = card.match(/<div\b[^>]*class=["'][^"']*\beventlist-excerpt\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1] || "";
    listings.push({ title: stripHtml(link[2]), date, url: url.href, excerpt });
  }
  return listings;
}

/** Parse event data, never execute scripts from a fetched page. */
export function parseSquarespacePublicDetail(html, listing) {
  const events = [];
  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try { data = JSON.parse(match[1]); } catch { continue; }
    events.push(...(Array.isArray(data) ? data : data["@graph"] || [data]));
  }
  const heading = stripHtml(html.match(/<h1\b[^>]*class=["'][^"']*\beventitem-title\b[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i)?.[1] || "");
  const event = events.find((item) => item?.["@type"] === "Event"
    && Number.isFinite(Date.parse(item.startDate)) && isoDate(new Date(item.startDate)) === listing.date
    && heading === listing.title
    && (stripHtml(item.name) === listing.title || stripHtml(item.name).startsWith(listing.title + " — ")
      // East West's schema names the collection; its visible detail heading
      // and dated calendar card identify the event itself.
      || (new URL(listing.url).hostname === "www.eastwestbooks.org" && item.name === "All Events")));
  if (!event) throw new Error(`Squarespace detail identity mismatch: ${listing.url}`);
  const startDate = Date.parse(event.startDate);
  const endDate = event.endDate ? Date.parse(event.endDate) : null;
  if (event.endDate && (!Number.isFinite(endDate) || endDate <= startDate)) throw new Error(`Squarespace closing time invalid: ${listing.url}`);
  const content = html.match(/<div\b[^>]*class=["'][^"']*\beventitem-column-content\b[^"']*["'][^>]*>([\s\S]*?)<div\b[^>]*class=["'][^"']*\beventitem-content-footer\b/i)?.[1];
  if (content === undefined) throw new Error(`Squarespace event body missing: ${listing.url}`);
  const body = [...content.matchAll(/<div\b[^>]*class=["'][^"']*\bsqs-html-content\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi)].map((m) => m[1]).join(" ");
  const location = event.location || {};
  const address = typeof location.address === "string" ? location.address : [
    location.address?.streetAddress, location.address?.addressLocality,
    location.address?.addressRegion, location.address?.postalCode,
  ].filter(Boolean).join(", ");
  return {
    title: listing.title, fullUrl: listing.url, startDate,
    ...(endDate ? { endDate } : {}), excerpt: listing.excerpt, body,
    location: { addressTitle: stripHtml(location.name || ""), addressLine1: address.replace(/\\n|\n/g, ", ") },
  };
}

export async function fetchSquarespacePublicItems(calendarUrl, { fetchImpl = globalThis.fetch, headers = {}, wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) } = {}) {
  async function read(url) {
    const response = await fetchImpl(url, { headers, signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`Squarespace HTTP ${response.status}`);
    return response.text();
  }
  const listings = parseSquarespacePublicCalendar(await read(calendarUrl), calendarUrl);
  const items = [];
  for (const listing of listings) {
    // One ordinary public page at a time; these sites publish no crawl delay.
    await wait(1100);
    items.push(parseSquarespacePublicDetail(await read(listing.url), listing));
  }
  return items;
}
