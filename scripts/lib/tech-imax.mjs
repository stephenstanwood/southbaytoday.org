import {
  isTechInteractiveTicketUrl,
  TECH_INTERACTIVE_SCHEDULE_URL,
} from "../../src/lib/south-bay/eventOccurrence.mjs";
import { isClockTime, normalizeClockTime } from "./clock-time.mjs";
import { addIsoDays } from "./dates.mjs";

const IMAX_URL = "https://www.thetech.org/explore/imax-dome-theater/";
const DAY_LABEL = new Intl.DateTimeFormat("en-US", {
  weekday: "long", month: "long", day: "numeric", timeZone: "UTC",
});

export function techTicketUrl(url) {
  return isTechInteractiveTicketUrl(url) ? url.replace(/\/$/, "") : null;
}

async function navigateTechPage(page, url) {
  const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
  if (!response?.ok() || response.url() !== url || page.url() !== url) {
    const status = response?.status();
    if (!response?.ok()) throw new Error(status ? `HTTP ${status} at ${url}` : `No response from ${url}`);
    throw new Error(`Unexpected navigation away from ${url}`);
  }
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

function dailySchedule() {
  return [...document.querySelectorAll("main .accordion-split")].flatMap(split => {
    const heading = split.querySelector(":scope > .accordion-description h2");
    if (!heading) return [];
    const panels = [...split.querySelectorAll(".accordion-item")]
      .filter(item => item.querySelector(":scope > h3")?.textContent.trim() === "IMAX");
    const panel = panels.length === 1 ? panels[0].querySelector(".accordion-panel-content") : null;
    const films = panel ? [...panel.querySelectorAll(":scope > h4")].map(title => {
      // The clock stays in the first paragraph, but the ticket may follow
      // the synopsis in a separate paragraph. Each h4 starts a new film.
      const paragraph = title.nextElementSibling;
      const links = [];
      for (let node = paragraph; node && !node.matches("h4"); node = node.nextElementSibling) {
        if (node.matches("a[href]")) links.push(node.href);
        for (const link of node.querySelectorAll("a[href]")) links.push(link.href);
      }
      return {
        title: title.textContent.trim(),
        clock: paragraph?.matches("p") ? paragraph.querySelector("strong")?.textContent.trim() : null,
        links,
      };
    }) : [];
    return [{
      label: heading.textContent.trim(),
      closed: panels.length === 0 && /^closed$/i.test(heading.nextElementSibling?.textContent.trim() || ""),
      films,
    }];
  });
}

function titleKey(title) {
  return title.toLowerCase().replace(/\s+/g, " ").trim();
}

export async function collectTechImax(page, ranges, today) {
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
    await navigateTechPage(page, TECH_INTERACTIVE_SCHEDULE_URL);
    schedule = await page.evaluate(dailySchedule);
  } catch (err) {
    result.error = `IMAX Daily Schedule: ${err.message}`;
    return result;
  }

  // The public schedule is a rolling seven-day calendar without years.
  // Match weekday and date against the Pacific run's forward week. A stale
  // heading or a wrong weekday cannot get rolled forward into another year.
  const calendar = new Map();
  for (let offset = 0; offset < 7; offset++) {
    const date = addIsoDays(today, offset);
    const label = DAY_LABEL.format(new Date(`${date}T00:00:00Z`));
    calendar.set(label, date);
    calendar.set(`${label}, ${date.slice(0, 4)}`, date);
  }
  const days = new Map();
  for (const day of schedule) {
    const date = calendar.get(day.label);
    if (!date) continue;
    // Duplicate day blocks are ambiguous. Neither can prove coverage.
    days.set(date, days.has(date) ? null : day);
  }
  const checkedAt = new Date().toISOString();
  for (const [date, day] of days) {
    if (!day || (!day.closed && !day.films.length)) continue;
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
