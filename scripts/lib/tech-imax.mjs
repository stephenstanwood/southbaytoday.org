import {
  isTechInteractiveTicketUrl,
  TECH_INTERACTIVE_SCHEDULE_URL,
} from "../../src/lib/south-bay/eventOccurrence.mjs";
import { isClockTime, normalizeClockTime } from "./clock-time.mjs";
import { navigateTechPage, techScheduleDays } from "./tech-daily-schedule.mjs";

const IMAX_URL = "https://www.thetech.org/explore/imax-dome-theater/";

export function techTicketUrl(url) {
  return isTechInteractiveTicketUrl(url) ? url.replace(/\/$/, "") : null;
}

// Ticket URLs are read from the museum's page. This adapter does not request
// the ticket host, and the film catalog is only a way to identify movie runs.
function filmCards() {
  const section = [...document.querySelectorAll("main section.card-block")].find((block) =>
    [...block.querySelectorAll("h2")].some(h => h.textContent.trim() === "Hollywood IMAX Films"));
  return section && [...section.querySelectorAll(".card-item-title a")].map(a => ({
    title: a.textContent.trim(), link: a.href,
  }));
}

function titleKey(title) {
  return title.toLowerCase().replace(/\s+/g, " ").trim();
}

export async function collectTechImax(page, ranges, today, readSchedule) {
  const result = { omittedTickets: new Set(), showtimes: [], coveredDays: new Set(), error: null };
  if (!ranges.length) return result;

  let catalog;
  try {
    await navigateTechPage(page, IMAX_URL);
    catalog = await page.evaluate(filmCards);
    if (!catalog?.length || catalog.some(film => !film.title || !techTicketUrl(film.link))) {
      throw new Error("could not read the Hollywood IMAX film cards");
    }
  } catch (err) {
    // A range for an unclassified ticket could be a film run. Its opening
    // timestamp is not a safe fallback when the film index is unavailable.
    result.omittedTickets = new Set(ranges.map(({ event }) => techTicketUrl(event.url)));
    result.error = `IMAX film index: ${err.message}`;
    return result;
  }

  const catalogByTicket = new Map(catalog.map(film => [techTicketUrl(film.link), titleKey(film.title)]));
  const filmRuns = ranges.filter(({ event }) => catalogByTicket.has(techTicketUrl(event.url)));
  if (!filmRuns.length) return result;
  const byTicket = new Map();
  for (const { event } of filmRuns) {
    const ticket = techTicketUrl(event.url);
    byTicket.set(ticket, { event, title: catalogByTicket.get(ticket) });
  }
  result.omittedTickets = new Set(byTicket.keys());
  const expectedTitles = new Set([...byTicket.values()].map(film => film.title));

  let schedule;
  try {
    schedule = await readSchedule();
  } catch (err) {
    result.error = `IMAX Daily Schedule: ${err.message}`;
    return result;
  }

  const days = techScheduleDays(schedule, today);
  const checkedAt = new Date().toISOString();
  for (const [date, day] of days) {
    if (!day || (!day.closed && !day.films.length)) continue;
    if (day.closed && day.films.length) continue;
    let complete = true;
    for (const film of day.films) {
      const tickets = [...new Set(film.links.map(techTicketUrl).filter(Boolean))];
      const title = titleKey(film.title);
      const clock = film.clock?.trim() || "";
      if (expectedTitles.has(title) && /^(?:cancell?ed|postponed)$/i.test(clock)) continue;
      const [ticket] = tickets;
      const known = tickets.length === 1 ? byTicket.get(ticket) : null;
      if (known?.title !== title) {
        if (expectedTitles.has(title) || tickets.some(candidate => byTicket.has(candidate))) complete = false;
        continue;
      }
      const sameTitle = titleKey(known.event.title) === title;
      for (const slot of clock.split("|")) {
        const time = normalizeClockTime(slot.replace(/\./g, "").trim());
        if (!isClockTime(time) || time.includes(",")) {
          complete = false;
          continue;
        }
        result.showtimes.push({
          ...known.event,
          title: sameTitle ? known.event.title : film.title,
          description: sameTitle ? known.event.description : "",
          date,
          // Match the time spelling already used in Playwright event IDs.
          time: time.replace(" ", ""),
          url: ticket,
          category: "arts",
          kidFriendly: false,
          occurrenceEvidence: {
            kind: "first-party-occurrence-page", sourceUrl: TECH_INTERACTIVE_SCHEDULE_URL,
            date, time, checkedAt,
          },
        });
      }
    }
    if (complete) result.coveredDays.add(date);
  }

  const incomplete = filmRuns.filter(({ event, endDate }) => {
    if (!endDate) return true;
    const start = event.date < today ? today : event.date;
    const expected = (Date.parse(endDate) - Date.parse(start)) / 86_400_000 + 1;
    const actual = [...result.coveredDays].filter(date => date >= start && date <= endDate).length;
    return actual < expected;
  });
  if (incomplete.length) {
    const titles = [...new Set(incomplete.map(({ event }) => event.title))];
    result.error = `IMAX Daily Schedule has incomplete date coverage for ${titles.join("; ")}`;
  }
  return result;
}
