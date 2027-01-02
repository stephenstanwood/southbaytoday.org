import {
  isClosedSessionMeeting, isTestMeetingLabel, normalizeMeetingTime, pickBodyByItemTitles, resolvePublicStart,
  substantiveAgendaTitles,
} from "./civic-meetings.mjs";
import { archivedLegistarEventUrl, startedCouncilMeetings } from "./digest-source.mjs";
import { stripHtml } from "./event-html.mjs";
import { inCouncilWindow } from "./upcoming-council-calendars.mjs";

const ORIGIN = "https://www.docketcity.com";
const UA = "SouthBaySignal/1.0 (stanwood.dev; public civic data aggregator)";
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const PUBLIC_STATUS = new Set(["Final", "Revised", "Final-revised"]);
const CANCELLED = /\bcancell?(?:ed|ation)\b|\bpostpon(?:ed|ement)\b/i;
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
  if (CANCELLED.test(`${status} ${comment}`)) return { excluded: "cancellation or postponement" };
  if (isTestMeetingLabel(comment)) return { excluded: "test meeting" };
  if (isClosedSessionMeeting({ bodyName: body, comment })) return { excluded: "closed session" };

  const section = html.match(/<h2 class="sec">\s*Agenda(?:\s+—\s+|,\s+)(\d+) items\s*<\/h2>\s*<ol class="agenda(?:\s+rec-agenda)?">([\s\S]*?)<\/ol>/i);
  if (!PUBLIC_STATUS.has(status) || status !== row.status || Number(section?.[1]) !== row.item_count) {
    throw Error(`Docket City could not establish a complete published agenda for ${row.date}`);
  }
  const rows = Array.from(section[2].matchAll(/<li id="(item-\d+)">([\s\S]*?)<\/li>/gi), ([, id, item]) => {
    const agendaNumber = stripHtml(item.match(/<span class="num">([^<]*)<\/span>/i)?.[1]);
    // New pages put the complete text of long titles in expandable details.
    const [, preview = "", details] = item.match(/<span class="t">([\s\S]*?)<\/span>(?:\s*<details class="ftext">([\s\S]*))?/i) ?? [];
    const text = details === undefined ? preview
      : details.match(/^\s*<summary>[\s\S]*?<\/summary>\s*<div>([\s\S]*?)<\/div>\s*<\/details>/i)?.[1] ?? "";
    return { id, agendaNumber, title: stripHtml(preview) && stripHtml(text), heading: stripHtml(text.trim().split(/\r?\n/)[0]) };
  });
  if (rows.length !== row.item_count || new Set(rows.map(item => item.id)).size !== rows.length
      || rows.some(item => !item.agendaNumber || !item.title)) {
    throw Error(`Docket City agenda items are missing or incomplete for ${row.date}`);
  }
  // Santa Clara lists the closed opening in the index and the public
  // meeting in a separate running order at the top of the agenda.
  const order = rows.slice(0, 5).find(item => /^Closed Session\s*[-–—:]/i.test(item.heading));
  const { startTime } = resolvePublicStart({
    startTime: normalizeMeetingTime(time), comment, description: order?.heading,
  });
  return { rows, comment, startTime };
}

async function openArchive(city) {
  const request = await publicAccess();
  const index = await (await request(`${ORIGIN}/api/v1/jurisdictions/ca/${city}/meetings?limit=60`, "application/json")).json();
  if (!Array.isArray(index?.results) || !index.results.length) throw Error("Docket City meetings index is missing");
  let listing;
  return {
    rows: index.results,
    async agendaFor(row, sourceUrl) {
      listing ??= await (await request(`${ORIGIN}/ca/${city}/meetings`, "text/html")).text();
      for (const archiveUrl of agendaLinks(listing, city, row).slice(0, 4)) {
        const html = await (await request(archiveUrl, "text/html")).text();
        const agenda = readAgenda(html, row, sourceUrl);
        if (agenda) return { ...agenda, archiveUrl };
      }
      throw Error(`Docket City did not provide the indexed council agenda for ${row.date}`);
    },
  };
}

// The archive can flag a conflict while the official calendar is down.
// It cannot publish, change or withdraw any independently confirmed slot.
export async function checkRetainedCouncilDates({ city, client, body }, slots, today, knownDates = []) {
  const archive = await openArchive(city);
  const rows = archive.rows.filter(row => row.body_name === body && inCouncilWindow(row.date, today));
  const withdrawn = row => [row.status, row.time, row.location].some(value => CANCELLED.test(value));
  const identified = row => /^[1-9]\d*$/.test(row.ext_id) && archivedLegistarEventUrl(row.source_url, client, row.ext_id);
  const warning = row => `possible cancellation or postponement (event ${row.ext_id})`;
  const findings = [];
  for (const slot of slots) {
    const matches = rows.filter(row => row.date === slot.date);
    const describe = result => findings.push(`${slot.date} ${result}`);
    if (matches.length !== 1 || slot.bodyName !== body) {
      describe(matches.length ? "ambiguous council listing" : "no matching council listing");
      for (const row of matches.filter(row => identified(row) && withdrawn(row))) describe(warning(row));
      continue;
    }
    const [row] = matches;
    const source = identified(row);
    if (!source || (slot.legistarEventId && String(slot.legistarEventId) !== row.ext_id)) {
      describe("event identity mismatch");
    } else if (withdrawn(row)) {
      describe(warning(row));
    } else if (!PUBLIC_STATUS.has(row.status) || !Number.isSafeInteger(row.item_count) || row.item_count < 2) {
      describe("no complete final agenda");
    } else {
      let agenda;
      try {
        agenda = await archive.agendaFor(row, source);
      } catch (error) {
        // Keep any earlier findings and stop requesting after a denial.
        describe(`agenda check failed (${error.message})`);
        break;
      }
      if (agenda.excluded) describe(`check ${agenda.excluded} (event ${row.ext_id})`);
      else if (!agenda.startTime || !slot.startTime) describe("public start unclear");
      else if (agenda.startTime !== slot.startTime) describe(`public time differs (${agenda.startTime} PT)`);
      else describe(`agenda lists ${agenda.startTime} PT (event ${row.ext_id})`);
    }
  }
  // A meeting can move later, including beyond the last retained slot.
  // All leads below come from the same index response. Do not fetch extra
  // agendas or pass archive entries into the calendar reconciliation.
  const seen = new Set([...knownDates, ...slots.map(slot => slot.date)]);
  for (const row of rows) {
    if (seen.has(row.date) || !identified(row)) continue;
    if (withdrawn(row)) findings.push(`${row.date} ${warning(row)}`);
    else if (PUBLIC_STATUS.has(row.status)) findings.push(`check additional council listing on ${row.date} (event ${row.ext_id})`);
  }
  return findings.join("; ") || "no additional council listing identified in the archive";
}

/** Recover a full agenda from an independent archive of published city records. */
export async function recoverDocketCityDigest({
  config, today, clock, publishedDate, calendar, lastStarted, stoaArchive = [], captured,
}) {
  const { city, stoaCity, legistarApi, legistarBodies = ["City Council"] } = config;
  const startedCouncil = startedCouncilMeetings(calendar, legistarBodies, today, clock, lastStarted);
  const floor = [publishedDate, ...startedCouncil.map(slot => slot.date)].filter(Boolean).sort().at(-1);
  const archive = await openArchive(city);
  const candidates = archive.rows.filter(row => legistarBodies.includes(row.body_name)
    && ISO_DATE.test(row.date) && PUBLIC_STATUS.has(row.status) && !CANCELLED.test(row.location)
    && (!floor || row.date >= floor)
    && (row.date < today || startedCouncil.some(slot => slot.date === row.date && slot.bodyName === row.body_name
      && normalizeMeetingTime(row.time) && normalizeMeetingTime(row.time) <= clock)))
    .sort((a, b) => b.date.localeCompare(a.date) || (normalizeMeetingTime(b.time) ?? "").localeCompare(normalizeMeetingTime(a.time) ?? ""));
  if (!candidates.length) throw Error(`Docket City has no eligible council agenda${floor ? " at or after " + floor : ""}`);

  for (const candidate of candidates.slice(0, 3)) {
    const { date, body_name: body, ext_id: id } = candidate;
    const sourceUrl = archivedLegistarEventUrl(candidate.source_url, legistarApi, id);
    if (!/^\d+$/.test(id) || !sourceUrl || !Number.isSafeInteger(candidate.item_count) || candidate.item_count < 2) {
      throw Error(`Docket City lacks an exact city record or full agenda for ${date}`);
    }
    const peers = candidates.filter(row => row.date === date && row.body_name === body
      && normalizeMeetingTime(row.time) === normalizeMeetingTime(candidate.time));
    if (peers.length !== 1) throw Error(`Docket City has ambiguous council sessions on ${date}`);

    const agenda = await archive.agendaFor(candidate, sourceUrl);
    if (agenda.excluded) continue;
    if (date === today && (!agenda.startTime || agenda.startTime > clock)) continue;

    // Stoa's Mini snapshot preserves the original Legistar body and event
    // ID. Its public search labels and clipped text are insufficient alone.
    const stoaRecords = stoaArchive.filter(row => row.city === stoaCity && String(row.legistarEventId) === String(id));
    if (stoaRecords.some(row => row.date !== date || row.legistarBodyName !== body)) {
      throw Error(`Stoa recorded a different date or body for Legistar event ${id}`);
    }
    const items = agenda.rows.map(({ agendaNumber, heading }) => ({ agendaNumber, title: heading }));
    const keywords = [...new Set(substantiveAgendaTitles(agenda.rows.map(item => item.heading)))];
    if (keywords.length < 2) throw Error(`Docket City agenda has too little public business on ${date}`);
    // Keep the independently reviewed capture when the archive catches up to
    // that exact sitting. A newer eligible agenda still takes precedence.
    if (captured?.sourceUrl === sourceUrl && captured.date === date && captured.meetingType === body
        && config.capturedAgenda?.startTime === agenda.startTime
        && pickBodyByItemTitles([{ items }], captured.fullAgendaText)) return captured;
    const stoaMatch = stoaRecords.some(row => pickBodyByItemTitles([{ items }], row.fullAgendaText));
    const calendarMatch = startedCouncil.some(slot => slot.date === date && slot.bodyName === body
      && (String(slot.legistarEventId) === String(id) || (!slot.legistarEventId && slot.startTime
        && slot.startTime === agenda.startTime)));
    if (!stoaMatch && !calendarMatch) {
      // A city schedule may still show an elapsed entry that has rolled
      // out of upcoming-meetings. Never override a conflicting city slot.
      let clerkMatch = false;
      if (city === "cupertino" && legistarApi === "cupertino" && body === "City Council"
          && !startedCouncil.some(slot => slot.date === date)) {
        const { cupertinoConfirmsAgenda } = await import("./upcoming-council-calendars.mjs");
        clerkMatch = await cupertinoConfirmsAgenda(date, agenda.startTime, today, clock);
      } else if (city === "sunnyvale" && legistarApi === "sunnyvaleca" && body === "City Council") {
        const { fetchSunnyvaleCouncilCalendar } = await import("./sunnyvale-meetings.mjs");
        const schedule = await fetchSunnyvaleCouncilCalendar(date);
        const slots = startedCouncilMeetings(schedule.meeting, ["City Council", "City Council Meeting"], today, clock);
        clerkMatch = slots.length === 1 && slots[0].date === date && Boolean(slots[0].startTime)
          && slots[0].startTime === normalizeMeetingTime(candidate.time);
      }
      if (!clerkMatch) throw Error(`Official city records do not corroborate Docket City event ${id} on ${date}`);
    }
    return {
      id: `docket-city-${legistarApi}-${id}`, date, meetingType: body, title: `${body} — ${date}`,
      fullAgendaText: [agenda.comment, ...agenda.rows.map(item => `${item.agendaNumber} ${item.title}`)].filter(Boolean).join("\n\n"),
      keywords: keywords.slice(0, 5), source: "docket-city", sourceUrl, archiveUrl: agenda.archiveUrl,
    };
  }
  throw Error("Docket City did not provide the indexed council agenda");
}
