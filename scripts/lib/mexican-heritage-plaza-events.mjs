import { stripHtml } from "./event-html.mjs";
import { isoDate, isoDateParts } from "./dates.mjs";

export const MHP_CALENDAR_URL = "https://mhplaza.org/allevents";

function elements(html, tag, className) {
  const token = `\\sclass=["'](?:[^"']*\\s)?${className}(?=\\s|["'])`;
  return [...html.matchAll(new RegExp(`<${tag}\\b(?=[^>]*${token})[^>]*>([\\s\\S]*?)<\\/${tag}>`, "gi"))];
}

function hasClass(tag, name) {
  return tag.match(/\sclass=["']([^"']*)["']/i)?.[1].split(/\s+/).includes(name);
}

function parseOccurrence(tag, body, pastOnly, today) {
  const links = elements(body, "a", "eventlist-title-link");
  const href = links[0]?.[0].match(/\shref=["']([^"']+)["']/i)?.[1];
  const title = stripHtml(links[0]?.[1] ?? "");
  const dates = elements(body, "time", "event-date").map(([time]) =>
    time.match(/\sdatetime=["'](\d{4}-\d{2}-\d{2})["']/i)?.[1]);
  if (links.length !== 1 || !href || !title || !dates.length || dates.includes(undefined)) {
    throw new Error("MHP occurrence missing title, URL or date");
  }
  const url = new URL(href, MHP_CALENDAR_URL);
  if (url.origin !== new URL(MHP_CALENDAR_URL).origin || !/^\/allevents\/[^/]/.test(url.pathname)
    || url.search || url.hash || url.username || url.password) {
    throw new Error("MHP occurrence is not a public detail page");
  }
  // A multi-day card has two dates. Both must have elapsed in a past-only list.
  const missingEnd = hasClass(tag, "eventlist-event--multiday") && dates.length !== 2;
  if (pastOnly && (missingEnd || dates.length > 2 || dates.at(-1) < dates[0])) {
    throw new Error("MHP past calendar has an invalid date range");
  }
  for (const date of dates) {
    isoDateParts(date);
    if (pastOnly && date >= today) throw new Error("MHP past calendar includes a current or future date");
  }
  return { title, date: dates[0], url: url.href };
}

export function parseMhpCalendar(html, today) {
  isoDateParts(today);
  const markup = html.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi, "<$1/>");
  const lists = [...markup.matchAll(/<div\b[^>]*>/gi)].filter(([tag]) =>
    hasClass(tag, "eventlist--upcoming") || hasClass(tag, "eventlist--past"));
  const list = lists[0];
  if (!list || lists.slice(1).some(([tag]) => hasClass(tag, "eventlist--upcoming"))) {
    throw new Error("MHP calendar markup not recognized");
  }
  // On Dec 13 Squarespace left the upcoming slot blank and omitted its div.
  // A past list alone cannot distinguish this from a missing or changed feed.
  const pastOnly = hasClass(list[0], "eventlist--past");
  if (pastOnly) {
    const blankSlot = /<!--\s*Upcoming Events\s*-->\s*<!--\s*Past Events\s*-->\s*$/i;
    if (lists.length !== 1 || !blankSlot.test(markup.slice(0, list.index)) || /\beventlist(?:-event)?--upcoming\b/i.test(markup)) {
      throw new Error("MHP calendar markup not recognized");
    }
  }

  // Consume the whole selected list so a truncated or unrecognized card
  // cannot quietly disappear alongside valid ones.
  let rest = markup.slice(list.index + list[0].length).trimStart();
  if (pastOnly) rest = rest.replace(/^<hr\s+class=["']eventlist-past-upcoming-divider["']\s*\/?>\s*/i, "");
  const items = [];
  const cardClass = pastOnly ? "eventlist-event--past" : "eventlist-event--upcoming";
  while (!/^<\/div>/i.test(rest)) {
    const card = rest.match(/^(<article\b[^>]*>)([\s\S]*?)<\/article>/i);
    if (!card || !hasClass(card[1], cardClass) || /<article\b/i.test(card[2])) {
      throw new Error("MHP calendar markup not recognized");
    }
    items.push(parseOccurrence(card[1], card[2], pastOnly, today));
    rest = rest.slice(card[0].length).trimStart();
  }
  if (!items.length) throw new Error("MHP calendar markup not recognized");
  return items.filter((item) => item.date >= today);
}

export function parseMhpDetail(html, listing) {
  let event;
  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try { data = JSON.parse(match[1]); } catch { continue; }
    const items = Array.isArray(data) ? data : data["@graph"] || [data];
    event = items.find((item) => item?.["@type"] === "Event"
      && typeof item.startDate === "string" && Number.isFinite(Date.parse(item.startDate))
      && isoDate(new Date(item.startDate)) === listing.date);
    if (event) break;
  }
  const title = elements(html, "h1", "eventitem-title")[0]?.[1];
  const content = html.match(/<div\b[^>]*class=["'][^"']*\beventitem-column-content\b[^"']*["'][^>]*>([\s\S]*?)<div\b[^>]*class=["'][^"']*\beventitem-content-footer\b/i)?.[1];
  if (!event || !title || !content || !event.location?.name) throw new Error(`MHP detail incomplete: ${listing.url}`);
  if (stripHtml(title) !== listing.title) throw new Error(`MHP detail title mismatch: ${listing.url}`);
  if (event.endDate && (!Number.isFinite(Date.parse(event.endDate)) || Date.parse(event.endDate) <= Date.parse(event.startDate))) {
    throw new Error(`MHP closing time invalid: ${listing.url}`);
  }
  // Only the event's text blocks supply copy; its preview may describe a
  // different event. Image-only programs keep empty copy, never borrowed text.
  // Omit embeds, styles, navigation, tags and the site footer.
  const body = elements(content, "div", "sqs-html-content").map(([, text]) => text).join(" ");
  const programText = stripHtml(body);
  // The venue's name contains "Arts", but the dated Mercadito pages identify
  // a walk-up grocery distribution in their bilingual event headings.
  const walkUpDistribution = listing.title === "Mercadito"
    && /\bfree food distribution\s+walk[- ]up\b/i.test(programText);
  const queueNote = /\bline starts at 11\s*am\b/i.test(programText) ? " The line starts at 11 AM." : "";
  return {
    title: stripHtml(title), fullUrl: listing.url,
    startDate: Date.parse(event.startDate),
    ...(event.endDate ? { endDate: Date.parse(event.endDate) } : {}),
    location: { addressTitle: event.location.name }, body,
    ...(walkUpDistribution ? {
      category: "community",
      excerpt: "Pick up free groceries at this walk-up distribution." + queueNote,
    } : {}),
  };
}

export async function fetchMhpItems({ now = new Date(), fetchImpl = globalThis.fetch, headers = {} } = {}) {
  async function read(url) {
    const response = await fetchImpl(url, { headers, signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`MHP HTTP ${response.status}`);
    return response.text();
  }
  // MHP robots.txt excludes ?format=json. Read the public calendar and dated
  // HTML detail pages instead; no preview text or projected dates are used.
  const listings = parseMhpCalendar(await read(MHP_CALENDAR_URL), isoDate(now));
  const items = [];
  for (const listing of listings) items.push(parseMhpDetail(await read(listing.url), listing));
  return items;
}
