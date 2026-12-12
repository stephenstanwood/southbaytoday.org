import {
  isClosedSessionMeeting, normalizeMeetingTime, pickBodyByItemTitles, substantiveAgendaTitles,
} from "./civic-meetings.mjs";
import { archivedLegistarEventUrl, startedCouncilMeetings } from "./digest-source.mjs";
import { stripHtml } from "./event-html.mjs";

const ORIGIN = "https://www.docketcity.com";
const UA = "SouthBaySignal/1.0 (stanwood.dev; public civic data aggregator)";
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const PUBLIC_STATUS = new Set(["Final", "Revised"]);
const CANCELLED = /\bcancel(?:led|ed|lation)\b|\bpostponed\b/i;
const DATE_DISPLAY = { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" };

async function get(url, accept) {
  const response = await fetch(url, {
    headers: { "User-Agent": UA, Accept: accept },
    redirect: "error",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw Error(`Docket City HTTP ${response.status} at ${new URL(url).pathname}`);
  return response;
}

// The archive currently has one wildcard group. Fail closed if the rules
// become more complex than a root Allow and path exclusions.
async function publicAccess() {
  const robots = await (await get(ORIGIN + "/robots.txt", "text/plain")).text();
  const rules = robots.split(/\r?\n/).map(line => line.split("#")[0].trim()).filter(Boolean);
  const agents = rules.filter(line => /^user-agent:/i.test(line));
  if (agents.length !== 1 || !/^user-agent:\s*\*$/i.test(agents[0])
      || rules.some(line => !/^(user-agent:|sitemap:|disallow:|allow:\s*\/$)/i.test(line))) {
    throw Error("Docket City robots policy changed");
  }
  const denied = rules.flatMap(line => {
    const pattern = line.match(/^disallow:\s*(\S+)$/i)?.[1];
    if (!pattern) return [];
    const anchored = pattern.endsWith("$");
    const path = anchored ? pattern.slice(0, -1) : pattern;
    const regexp = path.split("*").map(part => part.replace(/[.*+?^$\{\}()|[\]\\]/g, "\\$&")).join(".*");
    return [new RegExp("^" + regexp + (anchored ? "$" : ""))];
  });
  return (url, accept) => {
    const { origin, pathname, search } = new URL(url);
    if (origin !== ORIGIN || denied.some(rule => rule.test(pathname + search))) {
      throw Error(`Docket City access policy excludes ${pathname}`);
    }
    return get(url, accept);
  };
}

function agendaLinks(html, city, row) {
  const date = new Date(row.date + "T12:00:00Z").toLocaleDateString("en-US", { ...DATE_DISPLAY, month: "short" });
  const prefix = `/ca/${city}/meeting/`;
  return Array.from(html.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi), ([, href, content]) => {
    if (!href.startsWith(prefix) || !/^\d+$/.test(href.slice(prefix.length))) return null;
    const body = stripHtml(content.match(/<span class="row-title">([^<]*)<\/span>/i)?.[1]);
    const meta = stripHtml(content.match(/<span class="row-meta">([\s\S]*)/i)?.[1]);
    return body === row.body_name && meta.startsWith(date) ? ORIGIN + href : null;
  }).filter(Boolean);
}

function readAgenda(html, row, sourceUrl) {
  const body = stripHtml(html.match(/<h1 class="doc">([^<]*)<\/h1>/i)?.[1]);
  const href = html.match(/<a\b[^>]*\bhref="([^"]+)"[^>]*>\s*Official record[^<]*<\/a>/i)?.[1];
  if (body !== row.body_name || stripHtml(href) !== sourceUrl) return null;

  const metadata = html.match(/<div class="docmeta">([\s\S]*?)<\/div>/i)?.[1];
  const [date, time, status, comment] = Array.from(metadata?.matchAll(/<span\b[^>]*>([^<]*)<\/span>/gi) ?? [],
    ([, value]) => stripHtml(value)).filter(value => value !== "·");
  if (date !== new Date(row.date + "T12:00:00Z").toLocaleDateString("en-US", DATE_DISPLAY)
      || normalizeMeetingTime(time) !== normalizeMeetingTime(row.time)) {
    throw Error(`Docket City agenda date or time disagrees with its index for ${row.date}`);
  }
  if (CANCELLED.test(`${status} ${comment}`) || isClosedSessionMeeting({ bodyName: body, comment })) {
    return { excluded: true };
  }

  const section = html.match(/<h2 class="sec">\s*Agenda\s+—\s+(\d+) items\s*<\/h2>\s*<ol class="agenda">([\s\S]*?)<\/ol>/i);
  if (!PUBLIC_STATUS.has(status) || Number(section?.[1]) !== row.item_count) {
    throw Error(`Docket City could not establish a complete published agenda for ${row.date}`);
  }
  const rows = Array.from(section[2].matchAll(/<li id="(item-\d+)">([\s\S]*?)<\/li>/gi), ([, id, item]) => {
    const agendaNumber = stripHtml(item.match(/<span class="num">([^<]*)<\/span>/i)?.[1]);
    const text = item.match(/<span class="t">([\s\S]*?)<\/span>/i)?.[1] ?? "";
    return { id, agendaNumber, title: stripHtml(text), heading: stripHtml(text.trim().split(/\r?\n/)[0]) };
  });
  if (rows.length !== row.item_count || new Set(rows.map(item => item.id)).size !== rows.length
      || rows.some(item => !item.agendaNumber || !item.title)) {
    throw Error(`Docket City agenda items are missing or incomplete for ${row.date}`);
  }
  return { rows, comment };
}

/** Recover a full agenda from an independent archive of published city records. */
export async function recoverDocketCityDigest({
  config, today, clock, publishedDate, calendar, lastStarted, stoaArchive = [],
}) {
  const { city, stoaCity, legistarApi, legistarBodies = ["City Council"] } = config;
  const startedCouncil = startedCouncilMeetings(calendar, legistarBodies, today, clock, lastStarted);
  const floor = [publishedDate, ...startedCouncil.map(slot => slot.date)].filter(Boolean).sort().at(-1);
  const request = await publicAccess();
  const index = await (await request(`${ORIGIN}/api/v1/jurisdictions/ca/${city}/meetings?limit=60`, "application/json")).json();
  if (!Array.isArray(index?.results) || !index.results.length) throw Error("Docket City meetings index is missing");
  const candidates = index.results.filter(row => legistarBodies.includes(row.body_name)
    && ISO_DATE.test(row.date) && PUBLIC_STATUS.has(row.status) && !CANCELLED.test(row.location)
    && (!floor || row.date >= floor)
    && (row.date < today || startedCouncil.some(slot => slot.date === row.date && slot.bodyName === row.body_name
      && normalizeMeetingTime(row.time) && normalizeMeetingTime(row.time) <= clock)))
    .sort((a, b) => b.date.localeCompare(a.date) || (normalizeMeetingTime(b.time) ?? "").localeCompare(normalizeMeetingTime(a.time) ?? ""));
  if (!candidates.length) throw Error(`Docket City has no eligible council agenda${floor ? " at or after " + floor : ""}`);

  const listing = await (await request(`${ORIGIN}/ca/${city}/meetings`, "text/html")).text();
  for (const candidate of candidates.slice(0, 3)) {
    const { date, body_name: body, ext_id: id } = candidate;
    const sourceUrl = archivedLegistarEventUrl(candidate.source_url, legistarApi, id);
    if (!/^\d+$/.test(id) || !sourceUrl || !Number.isSafeInteger(candidate.item_count) || candidate.item_count < 2) {
      throw Error(`Docket City lacks an exact city record or full agenda for ${date}`);
    }
    const peers = candidates.filter(row => row.date === date && row.body_name === body
      && normalizeMeetingTime(row.time) === normalizeMeetingTime(candidate.time));
    if (peers.length !== 1) throw Error(`Docket City has ambiguous council sessions on ${date}`);

    for (const archiveUrl of agendaLinks(listing, city, candidate).slice(0, 4)) {
      const html = await (await request(archiveUrl, "text/html")).text();
      const agenda = readAgenda(html, candidate, sourceUrl);
      if (!agenda) continue;
      if (agenda.excluded) break;

      // Stoa's Mini snapshot preserves the original Legistar body and event
      // ID. Its public search labels and clipped text are insufficient alone.
      const stoaRecords = stoaArchive.filter(row => row.city === stoaCity && String(row.legistarEventId) === String(id));
      if (stoaRecords.some(row => row.date !== date || row.legistarBodyName !== body)) {
        throw Error(`Stoa recorded a different date or body for Legistar event ${id}`);
      }
      const items = agenda.rows.map(({ agendaNumber, heading }) => ({ agendaNumber, title: heading }));
      const stoaMatch = stoaRecords.some(row => pickBodyByItemTitles([{ items }], row.fullAgendaText));
      const calendarMatch = startedCouncil.some(slot => slot.date === date && slot.bodyName === body
        && (String(slot.legistarEventId) === String(id) || (!slot.legistarEventId && slot.startTime
          && slot.startTime === normalizeMeetingTime(candidate.time))));
      if (!stoaMatch && !calendarMatch) {
        // Upcoming rows roll off after the meeting. The Clerk's calendar
        // still records past occurrences, exceptions and cancellations.
        let clerkMatch = false;
        if (city === "sunnyvale" && legistarApi === "sunnyvaleca" && body === "City Council") {
          const { fetchSunnyvaleCouncilCalendar } = await import("./sunnyvale-meetings.mjs");
          const schedule = await fetchSunnyvaleCouncilCalendar(date);
          const slots = startedCouncilMeetings(schedule.meeting, ["City Council", "City Council Meeting"], today, clock);
          clerkMatch = slots.length === 1 && slots[0].date === date && Boolean(slots[0].startTime)
            && slots[0].startTime === normalizeMeetingTime(candidate.time);
        }
        if (!clerkMatch) throw Error(`Official city records do not corroborate Docket City event ${id} on ${date}`);
      }
      const keywords = [...new Set(substantiveAgendaTitles(agenda.rows.map(item => item.heading)))];
      if (keywords.length < 2) throw Error(`Docket City agenda has too little public business on ${date}`);
      return {
        id: `docket-city-${legistarApi}-${id}`, date, meetingType: body, title: `${body} — ${date}`,
        fullAgendaText: [agenda.comment, ...agenda.rows.map(item => `${item.agendaNumber} ${item.title}`)].filter(Boolean).join("\n\n"),
        keywords: keywords.slice(0, 5), source: "docket-city", sourceUrl, archiveUrl,
      };
    }
  }
  throw Error("Docket City did not provide the indexed council agenda");
}
