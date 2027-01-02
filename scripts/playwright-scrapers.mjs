#!/usr/bin/env node
/**
 * playwright-scrapers.mjs
 *
 * Unified Playwright-based scraper for all event sources that need a real browser:
 *   - Sites returning 403/404 on bot requests (CivicPlus cities, Cloudflare)
 *   - JavaScript SPAs that don't render without a browser (Shopify)
 *   - Fragile HTML scrapes that are more robust with DOM APIs
 *   - Venues with own calendars not covered by aggregator APIs
 *
 * Runs on Mac Mini as a scheduled task. Writes playwright-events.json
 * which generate-events.mjs merges into the main events feed.
 *
 * Requires: npx playwright install chromium
 *
 * Usage:
 *   node scripts/playwright-scrapers.mjs
 */

import { readFileSync, realpathSync } from "fs";
import { writeFileAtomic } from "./lib/io.mjs";
import { isoDateParts, todayPT } from "./lib/dates.mjs";
import { join, dirname, resolve } from "path";
import { fileURLToPath } from "url";
import { createHash } from "crypto";
import { loadEnvLocal } from "./lib/env.mjs";
import { fetchJson } from "./lib/http.mjs";
import { classifyLibCalLocation } from "./lib/libcal-location.mjs";
import { isClockTime, normalizeClockTime } from "./lib/clock-time.mjs";
import { libraryEventDetails } from "./lib/library-event-details.mjs";
import { parseCdmCelebrationDate, parseCdmExhibitRange, parseCdmOccurrenceDate } from "./lib/cdm-events.mjs";
import { normalizeGuadalupeEvent } from "./lib/guadalupe-events.mjs";
import { parseBooksIncEvents } from "./lib/booksinc-events.mjs";
import { collectTechImax, techTicketUrl } from "./lib/tech-imax.mjs";
import { readTechDailySchedule } from "./lib/tech-daily-schedule.mjs";
import { collectTechPolarEvents, isPolarPlayDays } from "./lib/tech-polar-events.mjs";
import {
  REGISTRATION_FULL,
  REGISTRATION_NONE,
  REGISTRATION_REQUIRED,
  registrationFromLibCal,
} from "../src/lib/south-bay/eventFilters.mjs";
import { canonicalHistorySjUrl, historySjEndTime, historySjVisitDates, inferHistorySjCost, parseHistorySjDateText, parseHistorySjLocation } from "./lib/history-sj.mjs";
import {
  parseLindenTreeHeadingLines,
  resolveLindenTreeOffsiteVenue,
  lindenTreeEventFacts,
} from "./lib/linden-tree-heading.mjs";
import {
  isMontalvoPrivacyNotice,
  normalizeMountainWineryCard,
  normalizeSapCenterTitle,
  parseIcaExhibitionWindow,
  parseCivicPlusEventCost,
  parseSantanaRowOccurrences,
} from "./lib/official-event-sources.mjs";
import {
  finalizeUnexpectedEmptyRetry,
  findUnexpectedEmptyRetries,
  inspectPlaywrightCoverage,
  sourceTaskId,
} from "./lib/playwright-source-resilience.mjs";
import { describeRefreshFailureContext } from "./lib/host-load.mjs";
import { applyVerifiedEventFacts, MONTALVO_VISITOR_ADDRESS } from "../src/lib/south-bay/eventSourceFacts.mjs";
import {
  isEventPublishable,
  isNonEventOffer,
  showtimeEvidenceMatchesUrl,
  TECH_INTERACTIVE_CALENDAR_URL,
  TECH_INTERACTIVE_SCHEDULE_URL,
} from "../src/lib/south-bay/eventOccurrence.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = join(__dirname, "..", "src", "data", "south-bay", "playwright-events.json");

loadEnvLocal();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function h(prefix, ...parts) {
  return createHash("sha256").update([prefix, ...parts].join("|")).digest("hex").slice(0, 12);
}

function displayDate(d) {
  return d.toLocaleDateString("en-US", {
    timeZone: "America/Los_Angeles",
    weekday: "short", month: "short", day: "numeric",
  });
}

function isoDate(d) {
  return d.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
}

const TODAY = todayPT();

/** Run async tasks with bounded concurrency */
async function pool(fns, concurrency = 4) {
  const results = [];
  const active = new Set();
  for (const fn of fns) {
    const p = fn().then((r) => { active.delete(p); return r; });
    active.add(p);
    results.push(p);
    if (active.size >= concurrency) await Promise.race(active);
  }
  return Promise.all(results);
}

/** Standard wrapper for each scraper */
export async function runScraper(browser, name, fn) {
  const page = await browser.newPage();
  const refused = new Set();
  // A navigation can return a refusal without page.goto throwing. Legacy
  // adapters then parse the error page as an empty calendar. Preserve the
  // actual access failure so source health and future-row retention stay honest.
  page.on("response", (response) => {
    if (!response.request().isNavigationRequest()
      || response.frame() !== page.mainFrame()
      || ![401, 403, 429].includes(response.status())) return;
    const url = new URL(response.url());
    refused.add(`HTTP ${response.status()} at ${url.origin}${url.pathname}`);
  });
  let events = [];
  let error = null;
  let retainPrevious;
  try {
    events = await fn(page, {
      reportPartialCoverage(reason, shouldRetain) {
        error = reason;
        retainPrevious = shouldRetain;
      },
    });
    if (refused.size && !error) throw new Error(`calendar access returned ${[...refused].join("; ")}`);
  } catch (err) {
    error = err.message;
    console.log(`  ⚠️  ${name}: ${err.message}`);
  } finally {
    await page.close();
  }
  console.log(`  ${!error && events.length > 0 ? "✅" : "⚠️ "} ${name}: ${events.length} events`);
  return { events, error, ...(retainPrevious ? { retainPrevious } : {}) };
}

/** Try to parse a date string into YYYY-MM-DD, return null on failure */
function tryParseDate(str) {
  if (!str) return null;
  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  // MM/DD/YYYY
  const slash = str.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (slash) {
    const d = new Date(+slash[3], +slash[1] - 1, +slash[2]);
    return isNaN(d.getTime()) ? null : isoDate(d);
  }
  // Natural language
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : isoDate(d);
}

/** Normalize time string to "H:MM AM/PM" */
function normalizeTime(raw) {
  if (!raw) return null;
  const t = raw.trim().replace(/\s+/g, " ");
  if (/\d{1,2}:\d{2}\s*[ap]m/i.test(t)) return t;
  if (/\d{1,2}\s*[ap]m/i.test(t)) return t;
  return t || null;
}

const MONTH_RE = "Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?";
const NAV_JUNK_RE = /^(skip\s+to|back\s+to\s+top|navigation|breadcrumb|close\s+menu|view\s+all|load\s+more|show\s+more|read\s+more|subscribe|donate|search|menu|events?\s+search|events?\s+search\s+and\s+views\s+navigation)$/i;
const KID_RE = /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i;

const MONTH_DAY = `\\b(${MONTH_RE})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`;
const DATED_MONTH_DAY = new RegExp(`${MONTH_DAY}(?:\\s*,\\s*|\\s+)(\\d{4})\\b`, "i");
const BARE_MONTH_DAY = new RegExp(MONTH_DAY, "i");

export function yearAwareDate(raw, { today = TODAY } = {}) {
  const text = String(raw || "").replace(/\s+/g, " ").trim();
  if (!text) return null;

  // Keep explicit years, including OpenCities dates followed by a time range.
  // Never give a bare "Jan 03" to Date: V8 assigns it the year 2001.
  const parts = text.match(/\b\d{4}\b/.test(text) ? DATED_MONTH_DAY : BARE_MONTH_DAY);
  if (!parts) return tryParseDate(text);

  const month = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
    .indexOf(parts[1].slice(0, 3).toLowerCase()) + 1;
  let year = parts[3];
  if (!year) {
    // Mixed calendars can still show recent past events. Keep their existing
    // three-month grace period, using Pacific calendar parts in any host TZ.
    const current = isoDateParts(today);
    year = month < current.month - 3 ? current.year + 1 : current.year;
  }
  const date = `${year}-${String(month).padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
  try {
    isoDateParts(date);
    return date;
  } catch {
    return null;
  }
}

function clockFromText(text) {
  if (!text) return null;
  const match = String(text).match(/\b\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)\b/i);
  return normalizeTime(match?.[0]?.replace(/\./g, ""));
}

function clockRangeFromText(text) {
  if (!text) return { time: null, endTime: null };
  const matches = [...String(text).matchAll(/\b\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)\b/gi)]
    .map((m) => normalizeTime(m[0].replace(/\./g, "")));
  return { time: matches[0] || null, endTime: matches[1] || null };
}

function clockMinutes(time) {
  const m = String(time || "").match(/^0?(\d{1,2})(?::(\d{2}))?\s*([ap]m)$/i);
  if (!m) return null;
  let h = parseInt(m[1], 10) % 12;
  if (/pm/i.test(m[3])) h += 12;
  return h * 60 + parseInt(m[2] || "0", 10);
}

function isUsefulTitle(title) {
  const t = (title || "").replace(/\s+/g, " ").trim();
  return t.length >= 4 && t.length <= 140 && !NAV_JUNK_RE.test(t);
}

function normalizeVenueText(raw, fallback) {
  const text = (raw || "").replace(/\s+/g, " ").trim();
  if (!text) return fallback;
  if (/^-?\d{1,3}\.\d+,\s*-?\d{1,3}\.\d+$/.test(text)) return fallback;
  if (/^\d{3,6}\s+/.test(text)) return fallback;
  if (/,\s*(CA|California)(\s+\d{5})?\b/i.test(text)) return fallback;
  return text.length > 80 ? fallback : text;
}

/** Convert an ISO datetime ("2026-05-02T19:00:00-07:00") to "H:MM AM/PM".
 *  Returns null if the string has no time component or is unparseable.
 *  Treats the offset literally — for sources that emit local-wall-clock with
 *  a Pacific offset, this gives the right human-readable time. */
function isoTimeToClock(iso) {
  if (!iso || typeof iso !== "string") return null;
  const m = iso.match(/T(\d{2}):(\d{2})/);
  if (!m) return null;
  const h24 = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  // 00:00 looks like "midnight by default" — usually means time wasn't set.
  if (h24 === 0 && min === 0) return null;
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 === 0 ? 12 : (h24 > 12 ? h24 - 12 : h24);
  return min === 0 ? `${h12}:00 ${ampm}` : `${h12}:${String(min).padStart(2, "0")} ${ampm}`;
}

/** Category inference from title */
export function inferCategory(title) {
  const t = title.toLowerCase();
  if (/\b(public input|public-input).*\b(town hall|meeting|session)\b|\btown hall\b.*\bpublic input\b/.test(t)) return "community";
  if (/\b(?:college|campus)\s+tour\b|\borthop(?:a)?edic\s+academy\b|\bsurgical\s+reconstruction\b/.test(t)) return "education";
  if (/\bpwhl\b/.test(t)) return "sports";
  if (/\b(movie|film)\s+(?:day|night|screening)\b|\b(?:test|documentary)\s+screening\b|\bscreening\s+of\b/.test(t)) return "arts";
  if (/\b(bach|beethoven|mozart|vivaldi|chopin|tchaikovsky|brahms|debussy|rachmaninoff)\b/.test(t)) return "music";
  // Family/kids events first — "Baby Storytime", "Preschool Storytime",
  // "Kids Knitting" should land in family, not community. Matches the
  // canonical rule in generate-events.mjs inferCategory.
  const hasBaby = /\bbaby\b/.test(t) && !/\bbaby\s+bash\b/.test(t);
  if (t.includes("story time") || t.includes("storytime") || t.includes("toddler") ||
      hasBaby || t.includes("preschool") || t.includes("kids") || t.includes("children") ||
      /\bbedtime\b/.test(t) || /\bpuppet\s+show\b/.test(t)) return "family";
  // Concerts belong in music, not arts. This returned "arts" while the comment
  // above claimed it mirrored generate-events.mjs, which returns "music" — so a
  // title that literally said "concert" landed in the wrong bucket.
  if (/\b(concert|music|jazz|band|orchestra|symphony|dj)\b/.test(t)) return "music";
  if (/\b(art|gallery|exhibit|museum|sculpture)\b/.test(t)) return "arts";
  if (/\b(theater|theatre|play|comedy|improv|show|performance)\b/.test(t)) return "arts";
  if (/\b(book|author|reading|poetry|literary|signing)\b/.test(t)) return "arts";
  if (/\b(yoga|meditation|wellness|mindful)\b/.test(t)) return "community";
  // Team matchups. This scraper feeds SAP Center / Tech CU Arena, where the
  // Sharks' listings are just "Sharks vs Golden Knights" — no keyword below
  // matches, so they were falling through to the "community" default.
  if (/\bvs\.?\b/.test(t) && !/\b(concert|tour|comedy|trivia|book)\b/.test(t)) return "sports";
  if (/\b(hockey|basketball|baseball|football|soccer|lacrosse|volleyball|rugby)\b/.test(t)) return "sports";
  // Charity/awareness walks (Walk a Mile, Walk to End X, NAMIWalks) are community events,
  // not sports — strip "walk" from the sports keywords.
  if (/\b(hike|run|fitness|sport|game)\b/.test(t)) return "sports";
  if (/\b(food|cook|wine|beer|tast|farm|restaurant)\b/.test(t)) return "food";
  // Must return a key from EventCategory in src/data/south-bay/events-data.ts:
  // market | family | music | arts | sports | community | outdoor | education | food
  if (/\b(tech|hack|code|startup|ai|data|developer)\b/.test(t)) return "education";
  if (/\b(council|city|civic|government|hearing|meeting)\b/.test(t)) return "community";
  if (/\b(family|teen|youth)\b/.test(t)) return "family";
  return "community";
}

// ═══════════════════════════════════════════════════════════════════════════
// TIER 1 — Currently blocked/broken sources
// ═══════════════════════════════════════════════════════════════════════════

// ── CivicPlus City Calendars (3 cities, 403 on iCal feed) ──

const CIVIC_PLUS_CITIES = [
  {
    name: "City of Mountain View",
    url: "https://www.mountainview.gov/Calendar.aspx",
    city: "mountain-view",
    source: "City of Mountain View",
  },
  {
    name: "City of Sunnyvale",
    url: "https://www.sunnyvale.ca.gov/Calendar.aspx",
    city: "sunnyvale",
    source: "City of Sunnyvale",
  },
  {
    name: "City of San Jose",
    url: "https://www.sanjoseca.gov/Calendar.aspx",
    city: "san-jose",
    source: "City of San Jose",
  },
];

async function scrapeCivicPlusCalendar(page, config) {
  await page.goto(config.url, { waitUntil: "networkidle", timeout: 30_000 });

  // CivicPlus calendars render event listings with dates and titles.
  // Try multiple selector strategies for their various themes.
  const raw = await page.evaluate(() => {
    const events = [];

    // Strategy 1: CivicPlus list view (.listItem, .calendarList, .event-item)
    const items = document.querySelectorAll(
      ".listItem, .calendarList .row, .event-item, .calendar-list-item, " +
      "[class*='calEvent'], [class*='calendar-event'], .fc-event, " +
      "table.calendar td[class*='event'], .cbCalendarList .cbItem"
    );
    for (const item of items) {
      const titleEl = item.querySelector("a, h2, h3, h4, .title, [class*='title'], [class*='name']");
      const dateEl = item.querySelector("time, .date, [class*='date'], [datetime]");
      const title = titleEl?.textContent?.trim();
      const date = dateEl?.getAttribute("datetime") || dateEl?.textContent?.trim();
      const link = titleEl?.closest("a")?.href || item.querySelector("a")?.href;
      if (title && title.length > 3) events.push({ title, date, link });
    }

    // Strategy 2: Generic structured data from list/detail blocks
    if (events.length === 0) {
      const links = document.querySelectorAll("a[href*='/Calendar/']");
      for (const a of links) {
        const title = a.textContent?.trim();
        const row = a.closest("tr, li, div, article");
        const dateEl = row?.querySelector("time, .date, [class*='date']");
        const date = dateEl?.getAttribute("datetime") || dateEl?.textContent?.trim();
        if (title && title.length > 3) events.push({ title, date, link: a.href });
      }
    }

    return events;
  });

  const events = [];
  for (const r of raw) {
    const date = tryParseDate(r.date);
    if (!date || date < TODAY) continue;
    events.push({
      title: r.title,
      date,
      time: null,
      endTime: null,
      venue: config.name.replace("City of ", "") + " Community Calendar",
      address: "",
      city: config.city,
      url: r.link || config.url,
      source: config.source,
      category: inferCategory(r.title),
      cost: null,
      kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i.test(r.title),
    });
  }
  return events;
}

// ── The Tech Interactive ──

async function scrapeTheTech(page) {
  // Try multiple URL patterns since their RSS is dead
  const urls = [
    "https://www.thetech.org/visit",
    "https://www.thetech.org/events",
    "https://www.thetech.org/whats-on",
  ];

  for (const url of urls) {
    try {
      const resp = await page.goto(url, { waitUntil: "networkidle", timeout: 20_000 });
      if (!resp || resp.status() >= 400) continue;

      const raw = await page.evaluate(() => {
        const events = [];
        // Look for event cards, exhibition listings, etc.
        const cards = document.querySelectorAll(
          "[class*='event'], [class*='exhibit'], [class*='program'], " +
          "article, .card, [class*='card'], [class*='listing']"
        );
        for (const card of cards) {
          const titleEl = card.querySelector("h2, h3, h4, [class*='title'], [class*='name']");
          const dateEl = card.querySelector("time, [class*='date'], [datetime]");
          const title = titleEl?.textContent?.trim();
          const date = dateEl?.getAttribute("datetime") || dateEl?.textContent?.trim();
          const link = card.querySelector("a")?.href || card.closest("a")?.href;
          const timeEl = card.querySelector("[class*='time']");
          const time = timeEl?.textContent?.trim();
          if (title && title.length > 3) events.push({ title, date, link, time });
        }
        return events;
      });

      if (raw.length > 0) {
        return raw
          .map((r) => {
            const date = tryParseDate(r.date);
            if (!date || date < TODAY) return null;
            return {
              title: r.title,
              date,
              time: normalizeTime(r.time),
              endTime: null,
              venue: "The Tech Interactive",
              address: "201 S Market St, San Jose, CA 95113",
              city: "san-jose",
              url: r.link || "https://www.thetech.org",
              source: "The Tech Interactive",
              category: "community",
              cost: "paid",
              kidFriendly: true,
            };
          })
          .filter(Boolean);
      }
    } catch {
      continue;
    }
  }
  return [];
}

// ── Retained LibCal parser (live collection retired) ──

// Bookmobile stops are labeled as such by LibCal itself — the listing card
// carries "Categories: Mobile Library Stop" / "Location: Mobile Library Stop".
// Prefer that first-party signal over guessing from the title shape: the title
// is just wherever the bookmobile parks, and those names don't follow a
// predictable pattern ("Villa Siena", "El Camino Hospital- Lower-Level Lobby",
// "Magical Bridge Playground" all slipped past the regex below and were then
// given invented blurbs — a stop at a hospital lobby became "a community health
// talk"). The regex stays as a fallback for layouts that don't expose the label.
function isMobileLibraryStop(cardText) {
  return /(?:Categories|Location)\s*:\s*Mobile Library Stop/i.test(cardText || "");
}

// Fallback: bookmobile/outreach stops use bare venue names as titles ("Ginzton
// Terrace Apartments", "Castro Elementary School", "Hope Services").
//
// Pattern is FULL-title match (anchored ^...$) so we don't drop real events
// like "Friends of the Los Altos Library Booksale @ Los Altos Community Center"
// — those have the venue suffix but additional event words.
const BOOKMOBILE_STOP_PATTERNS = [
  /^[A-Z][\w'.&-]*(\s+[A-Z][\w'.&-]*)*\s+Apartments?$/,
  /^[A-Z][\w'.&-]*(\s+[A-Z][\w'.&-]*)*\s+(Elementary|Middle|High|Senior)\s+School$/,
  /^[A-Z][\w'.&-]*(\s+[A-Z][\w'.&-]*)*\s+(Senior|Retirement)\s+(Living|Center|Community)$/,
  /^[A-Z][\w'.&-]*(\s+[A-Z][\w'.&-]*)*\s+(Community|Recreation)\s+Center$/,
  /^[A-Z][\w'.&-]*(\s+[A-Z][\w'.&-]*)*\s+Services$/,           // "Hope Services"
  /^[A-Z][\w'.&-]*(\s+[A-Z][\w'.&-]*)*\s+Mobile\s+Home\s+Park$/,
];
function isBookmobileStopTitle(title) {
  if (!title) return false;
  return BOOKMOBILE_STOP_PATTERNS.some((p) => p.test(title.trim()));
}

// Mountain View and Los Gatos LibCal collection retired on 2026-10-24:
// both tenants' robots.txt exclude GPTBot from /. Keep only the captured-row
// parser below; restoring live collection requires an approved source channel.

// LibCal's audience tags are more reliable than guessing from the title: a
// "Social Stitching" session tagged Children is a kids' event, and "Baby Bash"
// tagged Adults is not.
const LIBCAL_KID_AUDIENCES = /\b(child|kid|teen|tween|youth|famil|baby|babies|toddler|preschool|infant|grade)/i;

function libcalTime(raw) {
  // Instances differ on spacing — Mountain View emits "3:00 pm", Los Gatos
  // "3:00pm" — and the rest of the feed stores "3:00 PM", so normalize both
  // rather than passing the source's formatting through. All-day events report
  // no time at all.
  if (!raw) return null;
  const m = String(raw).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?$/i);
  if (!m) return normalizeTime(String(raw));
  return `${Number(m[1])}:${m[2] ?? "00"} ${m[3].toUpperCase()}M`;
}

// Pure parser for retained LibCal fixtures. This has no live request path.
// Preserve occurrence, location, audience and registration regressions offline.
export function parseLibCalEvents(results, config, { today = TODAY } = {}) {
  const horizon = new Date(`${today}T12:00:00Z`);
  horizon.setUTCDate(horizon.getUTCDate() + 90);
  const through = horizon.toISOString().slice(0, 10);
  const seenIds = new Set();
  const raw = [];
  for (const ev of results) {
    const date = typeof ev?.startdt === "string" ? ev.startdt.slice(0, 10) : null;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today || date > through) continue;
    if (ev.id != null && seenIds.has(ev.id)) continue;
    if (ev.id != null) seenIds.add(ev.id);
    raw.push({ ev, date });
  }

  return raw
    .map(({ ev, date }) => {
      const title = String(ev.title || "").trim();
      if (title.length < 3) return null;

      // Where this event actually is — the library's own building is only one
      // of the answers. See lib/libcal-location.mjs.
      const place = classifyLibCalLocation(ev.location || "", config, {
        title,
        description: ev.description || ev.shortdesc || "",
      });
      // A bare "Offsite" the event's own text never resolves. Shipping it would
      // mean naming the library it is explicitly not held in — fail closed and
      // say so, so the library's offsiteAddresses map can be extended.
      if (place.suppress) {
        console.warn(
          `  ⚠️  ${config.name}: suppressed "${title}" — Location "${place.location}" `
            + `resolves to no verified venue (${ev.url || "no url"})`,
        );
        return null;
      }
      // Bookmobile stops live on the library's calendar but aren't public
      // events — Mountain View publishes a whole second calendar of them. The
      // list endpoint exposes LibCal's own labels as discrete fields, so the
      // first-party signal is checked on both before falling back to the title.
      if (place.kind === "bookmobile") return null;
      if (isMobileLibraryStop(`Categories: ${ev.categories || ""}\nLocation: ${ev.location || ""}`)) return null;
      if (isBookmobileStopTitle(title)) return null;

      const audiences = Array.isArray(ev.audiences)
        ? ev.audiences.map((a) => a?.name || "").join(" ")
        : "";

      // Can a reader who saw this in the newsletter just show up? LibCal
      // publishes registration_enabled/online_registration/in_person_registration
      // on this endpoint and the library writes its own instructions into the
      // description; registrationFromLibCal in eventFilters.mjs reads both, so
      // the ingest and the runtime plan-day safety net cannot drift apart.
      // Until 2026-09-08 this path set nothing, which is how an
      // appointment-only scanning service became a newsletter plan card.
      const registration = registrationFromLibCal(ev);

      return {
        title,
        date,
        ...libraryEventDetails(ev),
        ...(registration !== REGISTRATION_NONE ? { registration } : {}),
        time: ev.all_day ? null : libcalTime(ev.start),
        endTime: ev.all_day ? null : libcalTime(ev.end),
        venue: place.venue,
        address: place.address,
        city: config.city,
        url: ev.url || config.urls[0],
        source: config.name,
        category: inferCategory(title),
        cost: String(ev.registration_cost || "").trim() || "free",
        ...(place.virtual || ev.online_event === true ? { virtual: true } : {}),
        kidFriendly: KID_RE.test(title) || LIBCAL_KID_AUDIENCES.test(audiences),
      };
    })
    .filter(Boolean);
}

// ═══════════════════════════════════════════════════════════════════════════
// TIER 2 — Fragile HTML scrapes → robust Playwright
// ═══════════════════════════════════════════════════════════════════════════

// ── San Jose Jazz ──

const SJ_JAZZ_CALENDAR_URL = "https://sanjosejazz.org/events/";

export async function holdSJJazzCalendar() {
  // Keep the source registered so eligible listings follow normal error retention.
  throw new Error(
    `San Jose Jazz access hold: HTTP 202 with sg-captcha=challenge at ${SJ_JAZZ_CALENDAR_URL} `
    + "(reported 2026-12-23T16:04:57.685Z). Collection not attempted. See docs/event-source-refresh.md.",
  );
}

// The scheduled task uses the hold above. Exercise the calendar adapter only
// with offline fixtures until a source-policy review allows collection again.
export async function scrapeSJJazz(page, { today = TODAY } = {}) {
  const allEvents = [];
  for (let p = 1; p <= 6; p++) {
    const url = p === 1
      ? SJ_JAZZ_CALENDAR_URL
      : `${SJ_JAZZ_CALENDAR_URL}page/${p}/`;
    // Calendar cards and pagination are in the initial HTML. Surface failed
    // pages so the source runner can retain its prior calendar on error.
    const resp = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20_000 });
    if (resp?.headers?.()["sg-captcha"] === "challenge") {
      throw new Error(`San Jose Jazz calendar page ${p} returned HTTP ${resp.status()} with sg-captcha=challenge`);
    }
    if (!resp?.ok()) throw new Error(`San Jose Jazz calendar page ${p} returned HTTP ${resp?.status() ?? "unknown"}`);

    const { rows, hasNextPage } = await page.evaluate(() => {
      const rows = [];
      for (const card of document.querySelectorAll(".sjz-event")) {
        const title = card.querySelector(".sjz-event-name")?.textContent?.trim();
        const date = card.querySelector(".sjz-event-date")?.textContent?.trim();
        const hour = card.querySelector(".sjz-event-hour")?.textContent?.trim();
        const venue = card.querySelector(".sjz-event-venue, .event-place")?.textContent?.trim();
        const description = card.querySelector(".sjz-event-excerpt")?.textContent?.trim();
        const link = card.querySelector("a")?.href;
        const time = hour?.match(/\b\d{1,2}(?::\d{2})?\s*[ap]m/i)?.[0];
        if (title && title.length > 3) rows.push({ title, date, venue, description, link, time });
      }
      return { rows, hasNextPage: Boolean(document.querySelector("a.next.page-link")) };
    });
    if (rows.length === 0 && (p > 1 || hasNextPage)) {
      throw new Error(`San Jose Jazz calendar page ${p} contained no event cards`);
    }

    for (const row of rows) {
      const date = yearAwareDate(row.date, { today });
      if (!date || date < today) continue;
      allEvents.push({
        title: row.title,
        date,
        time: normalizeTime(row.time),
        endTime: null,
        venue: row.venue || null,
        address: "",
        city: "san-jose",
        url: row.link || "https://www.sanjosejazz.org/events/",
        source: "San Jose Jazz",
        category: "music",
        cost: null,
        description: row.description || "",
        kidFriendly: false,
      });
    }
    if (!hasNextPage) break;
    await page.waitForTimeout(400);
  }
  return allEvents;
}

// ── SJ Museum of Art ──

// SJMA's calendar occasionally lists cross-promotions for other venues (e.g.
// a San Jose Giants game) that this scraper would otherwise stamp with
// SJMA's own venue/address — drop rather than publish a wrong "Directions"
// address. Mirrors the same guard in generate-events.mjs::fetchSjMuseumOfArtEvents.
const SJMA_CROSS_PROMO_TITLE_RE = /\bvs\.?\s|\bversus\b/i;

export async function scrapeSJMuseumOfArt(page) {
  // Analytics requests can keep Drupal from reaching networkidle. Wait for
  // content instead, and let the existing source-resilience layer retain
  // prior rows on a challenge rather than publishing an empty success.
  const response = await page.goto("https://sjmusart.org/calendar", { waitUntil: "domcontentloaded", timeout: 25_000 });
  if (!response?.ok()) throw new Error(`SJMA calendar returned HTTP ${response?.status() ?? "unknown"}`);
  await page.waitForSelector(".views-row, .calendar-item, [class*='event-item'], article", { timeout: 10_000 });

  const raw = await page.evaluate(() => {
    const events = [];
    // Drupal Views renders events with time elements and heading pairs
    const items = document.querySelectorAll(
      ".views-row, .calendar-item, [class*='event-item'], article"
    );
    for (const item of items) {
      const titleEl = item.querySelector("h2, h3, h4, [class*='title'], a[class*='title']");
      const dateEl = item.querySelector("time[datetime], .date-display-single, [class*='date']");
      const timeEl = item.querySelector("[class*='time'], .date-display-single");
      const title = titleEl?.textContent?.trim();
      const date = dateEl?.getAttribute("datetime") || dateEl?.textContent?.trim();
      const time = timeEl?.textContent?.trim();
      const link = titleEl?.closest("a")?.href || item.querySelector("a")?.href;
      if (title && title.length > 3) events.push({ title, date, time, link });
    }
    return events;
  });

  return raw
    .map((r) => {
      const date = tryParseDate(r.date);
      if (!date || date < TODAY) return null;
      if (SJMA_CROSS_PROMO_TITLE_RE.test(r.title)) return null; // off-site cross-promotion, wrong venue data
      return {
        title: r.title,
        date,
        // A date-display field is not an event clock. Unknown times stay null
        // until the normal ingestion backfill or verified occurrence facts.
        time: clockFromText(r.time),
        endTime: null,
        venue: "San Jose Museum of Art",
        address: "110 S Market St, San Jose, CA 95113",
        city: "san-jose",
        url: r.link || "https://sjmusart.org/calendar",
        source: "San Jose Museum of Art",
        category: "arts",
        cost: null,
        kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i.test(r.title),
      };
    })
    .filter(Boolean);
}

// ── Linden Tree Books ──

export async function scrapeLindenTree(page, { today = TODAY } = {}) {
  const occurrenceSourceUrl = "https://www.lindentreebooks.com/events-calendar/";
  // Linden Tree times out on networkidle due to slow resources — use domcontentloaded
  await page.goto(occurrenceSourceUrl, {
    waitUntil: "domcontentloaded", timeout: 20_000,
  });
  await page.waitForTimeout(3000); // let main content render

  const raw = await page.evaluate((currentYear) => {
    const events = [];

    // Linden Tree has h3 elements holding "Title / [Subtitle] / Day, Month DD
    // at time", separated by <br> rather than by block elements:
    //
    //   <b>Book Launch with Mike Chen<br>In conversation with Randy Ribay<br></b>
    //   <b>Saturday, September 12 at 6pm</b>
    //
    // `textContent` drops <br>, which welded those parts into "Book Launch
    // with Mike ChenIn conversation with Randy Ribay" and shipped it that way.
    // `innerText` renders each <br> as a newline, so the parts stay separable.
    const headings = document.querySelectorAll("h3");
    for (const h of headings) {
      const text = (h.innerText || h.textContent || "").trim();
      if (!text || text.length < 10) continue;

      // A comma can replace "at" before the time. Missing that heading
      // leaves only the short index entry, without its registration terms.
      const dayMatch = text.match(/(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:\s+at\s+|,\s+)(\d{1,2}(?::\d{2})?\s*[ap]m)/i);
      if (!dayMatch) continue;

      // Everything before the date line is title/subtitle/venue. Cut at the
      // match index, not at indexOf(dayName) — a title carrying a weekday
      // ("Sunday Matinee…") would otherwise truncate at its own first word.
      const headLines = text.slice(0, dayMatch.index).split(/\n+/);
      if (!headLines.some((l) => l.trim().length >= 5)) continue;

      const month = dayMatch[2];
      const day = dayMatch[3];
      const time = dayMatch[4];
      const dateStr = `${month} ${day}, ${currentYear}`;

      // The first link in a shared parent may belong to a different event.
      let link = h.querySelector("a")?.href || h.closest("a")?.href;
      // Admission, audience and email RSVPs live below the heading. Stop at
      // the next event boundary so another listing cannot supply these facts.
      const paragraphs = [];
      for (let sibling = h.nextElementSibling; sibling; sibling = sibling.nextElementSibling) {
        if (sibling.matches("h1,h2,h3,hr") || sibling.querySelector("h1,h2,h3")) break;
        const copy = (sibling.innerText || sibling.textContent || "").trim();
        if (copy) paragraphs.push(copy);
        if (!link) {
          link = [...sibling.querySelectorAll("a[href]")].find(a => /^register here[!.]?$/i.test(a.textContent.trim()))?.href;
        }
      }
      events.push({ headLines, headingText: text, date: dateStr, time, link, description: paragraphs.join(" ") });
    }

    // Also check the text-based listing before the h3s
    // Format: "Day, Month DD at time: Title" in the body text
    if (events.length === 0) {
      const bodyText = document.body?.innerText || "";
      const eventPattern = /(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})\s+at\s+(\d{1,2}(?::\d{2})?\s*[ap]m):\s*(.+?)(?=\n|$)/gi;
      let match;
      while ((match = eventPattern.exec(bodyText)) !== null) {
        const dateStr = `${match[2]} ${match[3]}, ${currentYear}`;
        events.push({
          headLines: [match[5].trim()],
          headingText: match[0],
          date: dateStr,
          time: match[4],
          link: null,
        });
      }
    }

    return events;
  }, Number(today.slice(0, 4)));

  return raw
    .map((r) => {
      const date = yearAwareDate(r.date, { today });
      if (!date || date < today) return null;

      const { title, offsiteVenueText } = parseLindenTreeHeadingLines(r.headLines);
      if (!title || title.length < 5) return null;

      // Most events are at the store, so the store's own address is the
      // default. An "at <Venue>" line means it isn't — stamping the Los Altos
      // address on those sent readers to the wrong city (the Sept 13
      // Baby-Sitters Club launch is at Spangenberg Theatre in Palo Alto).
      // Only venues we've verified get published; an unrecognized one is
      // dropped rather than guessed at.
      let place = {
        venue: "Linden Tree Books",
        address: "265 State St, Los Altos, CA 94022",
        city: "los-altos",
      };
      if (offsiteVenueText) {
        const resolved = resolveLindenTreeOffsiteVenue(offsiteVenueText);
        if (!resolved) {
          console.log(
            `    Linden Tree: skipping "${title}" — off-site at "${offsiteVenueText}", no verified address`,
          );
          return null;
        }
        place = resolved;
      }

      // Links ending in .html are Lightspeed PRODUCT pages — the "featured book"
      // anchor inside each listing, not an event page. Five events once shipped
      // all pointing at the same sticker-book product (and inherited its white
      // product-cover og:image). Only keep non-product links.
      let eventLink = null;
      try {
        const candidate = new URL(r.link || "");
        const isFirstParty = ["lindentreebooks.com", "www.lindentreebooks.com"]
          .includes(candidate.hostname.toLowerCase());
        if (isFirstParty && !/\.html(\?|$)/i.test(candidate.pathname)) eventLink = candidate.href;
      } catch { /* use the organizer calendar below */ }
      const facts = lindenTreeEventFacts(r.headingText, r.description);
      return {
        title,
        date,
        time: normalizeTime(r.time),
        endTime: null,
        ...place,
        url: eventLink || occurrenceSourceUrl,
        source: "Linden Tree Books",
        category: "arts",
        kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9]|picture\s+book)/i.test(title),
        description: r.description || "",
        ...facts,
        occurrenceEvidence: {
          kind: "first-party-occurrence-page",
          sourceUrl: occurrenceSourceUrl,
          date,
        },
      };
    })
    .filter(Boolean);
}

// ── History San Jose ──

export async function scrapeHistorySJ(page, { today = TODAY } = {}) {
  const allEvents = [];
  for (let p = 1; p <= 4; p++) {
    const url = p === 1
      ? "https://historysanjose.org/programs-events/"
      : `https://historysanjose.org/programs-events/page/${p}`;
    try {
      const resp = await page.goto(url, { waitUntil: "networkidle", timeout: 20_000 });
      if (!resp || resp.status() >= 400) break;

      const raw = await page.evaluate(() => {
        const events = [];
        const blocks = document.querySelectorAll(
          ".event-box, [class*='event_all_box'], [class*='event-content']"
        );
        for (const block of blocks) {
          const titleEl = block.querySelector("h2, h3, [class*='title']");
          const dateEl = block.querySelector("p, [class*='date']");
          const timeEls = block.querySelectorAll(".eventtime");
          const locEl = block.querySelector(".eventlocation");
          const linkEl = block.querySelector("a[class*='button'], a");

          const title = titleEl?.textContent?.replace(/\*/g, "").trim();
          const dateText = dateEl?.textContent?.trim();
          const time = timeEls[0]?.textContent?.trim() || null;
          const endTime = timeEls[1]?.textContent?.trim() || null;
          const location = locEl?.innerText?.trim() || "";
          const link = linkEl?.href;

          const details = block.textContent?.replace(/\s+/g, " ").trim() || "";
          if (title && title.length > 3) {
            events.push({ title, date: dateText, time, endTime, location, link, details });
          }
        }
        return events;
      });

      for (const r of raw) {
        const dateRange = parseHistorySjDateText(r.date);
        const date = dateRange?.startDate ?? tryParseDate(r.date);
        const dates = historySjVisitDates(r.title, dateRange, today)
          ?? (date && date >= today ? [date] : []);
        if (dates.length === 0) continue;
        const eventUrl = canonicalHistorySjUrl(
          r.title,
          r.link || "https://historysanjose.org/programs-events/",
        );

        const { venue, address } = parseHistorySjLocation(r.location);
        if (!venue) continue; // The publisher operates more than one site.

        for (const date of dates) {
          allEvents.push({
            title: r.title,
            date,
            time: normalizeTime(r.time),
            endTime: historySjEndTime(eventUrl, normalizeTime(r.endTime)),
            venue,
            address,
            city: "san-jose",
            url: eventUrl,
            source: "History San Jose",
            category: inferCategory(r.title),
            cost: inferHistorySjCost(r.details, eventUrl),
            kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i.test(r.title),
          });
        }
      }
    } catch {
      break;
    }
    await page.waitForTimeout(400);
  }
  return allEvents;
}

// ── Montalvo Arts Center ──

export async function scrapeMontalvo(page, { today = TODAY } = {}) {
  await page.goto("https://montalvoarts.org/experience/events-calendar/", {
    waitUntil: "domcontentloaded", timeout: 20_000,
  });
  await page.waitForTimeout(3000); // let content render

  const raw = await page.evaluate(() => {
    const events = [];

    // Try JSON-LD first (most reliable)
    const ldScripts = document.querySelectorAll('script[type="application/ld+json"]');
    for (const s of ldScripts) {
      try {
        const data = JSON.parse(s.textContent);
        const items = Array.isArray(data) ? data : [data];
        for (const item of items) {
          if (item["@type"] === "Event" || item["@type"]?.includes("Event")) {
            events.push({
              title: item.name,
              date: item.startDate,
              time: null,
              link: item.url,
              venue: item.location?.name,
            });
          }
        }
      } catch { /* ignore parse errors */ }
    }

    // The page wrapper also has "event" in its class. Only pair a date
    // with the heading and program link inside the same calendar card.
    if (events.length === 0) {
      for (const card of document.querySelectorAll(".main-block__event")) {
        const title = card.querySelector(".main-block__event__title")?.textContent?.trim();
        const date = card.querySelector(".main-block__event__date")?.textContent
          ?.match(/\d{4}\/\d{2}\/\d{2}/)?.[0].replaceAll("/", "-");
        const link = card.querySelector(".main-block__event__button a[href]")?.href;
        if (title && date && link) events.push({ title, date, link });
      }
    }

    return events;
  });

  return raw
    .map((r) => {
      const date = tryParseDate(r.date);
      if (!date || date < today) return null;
      const event = {
        title: r.title,
        date,
        time: normalizeTime(r.time),
        endTime: null,
        venue: r.venue || "Montalvo Arts Center",
        address: MONTALVO_VISITOR_ADDRESS,
        city: "saratoga",
        url: r.link || "https://montalvoarts.org/experience/events-calendar/",
        source: "Montalvo Arts Center",
        category: "arts",
        cost: "paid",
        kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i.test(r.title),
      };
      // Keep the calendar URL, title and identity fields in the snapshot.
      // The Carriage House series includes comedy as well as concerts.
      if (isMontalvoPrivacyNotice(event)) return null;
      return { ...event, category: applyVerifiedEventFacts(event).category };
    })
    .filter(Boolean);
}

// ═══════════════════════════════════════════════════════════════════════════
// TIER 3 — Venues with own calendars, not currently scraped
// ═══════════════════════════════════════════════════════════════════════════

// ── City Lights Theater Company ──

export async function scrapeCityLights(page) {
  // City Lights lists shows as menu items with class menu-item-object-event
  const indexResponse = await page.goto("https://cltc.org/", { waitUntil: "networkidle", timeout: 20_000 });
  if (indexResponse?.status() >= 400) throw new Error(`City Lights index returned HTTP ${indexResponse.status()}`);

  const shows = await page.evaluate(() => {
    return [...document.querySelectorAll("li.menu-item-object-event a")].map(a => ({
      title: a.textContent?.trim(),
      link: a.href,
    }));
  });

  const events = [];
  const failures = [];
  // Visit each show page to extract date ranges
  for (const show of shows) {
    if (!show.title || !show.link) continue;
    try {
      const response = await page.goto(show.link, { waitUntil: "networkidle", timeout: 15_000 });
      // An explicitly removed page can leave the feed. A failed request cannot
      // establish a removal: let the source-resilience layer retain prior rows.
      if ([404, 410].includes(response?.status())) continue;
      if (response?.status() >= 400) {
        const error = new Error(`HTTP ${response.status()}`);
        error.status = response.status();
        throw error;
      }
      const detail = await page.evaluate(() => {
        const text = document.body?.innerText || "";
        // Look for date ranges like "April 3 – May 3, 2026" or "March 14 - April 12"
        const dateRange = text.match(/(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}\s*[–\-—]\s*(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)?\s*\d{1,2},?\s*\d{4}/i);
        // Also try just a start date
        const startDate = text.match(/(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+\d{4}/i);
        return {
          dateRange: dateRange?.[0],
          startDate: startDate?.[0],
        };
      });

      const dateStr = detail.startDate || detail.dateRange;
      if (dateStr) {
        const date = tryParseDate(dateStr);
        if (date && date >= TODAY) {
          events.push({
            title: show.title,
            date,
            time: null,
            endTime: null,
            venue: "City Lights Theater Company",
            address: "529 S Second St, San Jose, CA 95112",
            city: "san-jose",
            url: show.link,
            source: "City Lights Theater",
            category: "arts",
            cost: "paid",
            kidFriendly: false,
          });
        }
      }
    } catch (error) {
      failures.push(`${show.link}: ${error.message}`);
      if ([401, 403, 429].includes(error.status)) break;
    } finally {
      await page.waitForTimeout(300);
    }
  }
  if (failures.length) throw new Error(`City Lights show-page collection incomplete: ${failures.join("; ")}`);
  return events;
}

// ── ICA San Jose ──

async function scrapeICASanJose(page) {
  const events = [];

  for (const listUrl of [
    "https://www.icasanjose.org/exhibitions/current-exhibitions/",
    "https://www.icasanjose.org/exhibitions/upcoming-exhibitions/",
  ]) {
    try {
      const resp = await page.goto(listUrl, { waitUntil: "networkidle", timeout: 20_000 });
      if (!resp || resp.status() >= 400) continue;

      // ICA uses jeg_post articles with title links
      const articles = await page.evaluate(() => {
        return [...document.querySelectorAll("article.jeg_post")].map(a => ({
          title: a.querySelector("h3 a, .jeg_post_title a, h2 a")?.textContent?.trim(),
          link: a.querySelector("a")?.href,
        }));
      });

      // Follow each exhibition link to get dates
      for (const art of articles) {
        if (!art.title || !art.link) continue;
        try {
          await page.goto(art.link, { waitUntil: "networkidle", timeout: 15_000 });
          const text = await page.evaluate(() => document.body?.innerText || "");
          const run = parseIcaExhibitionWindow(text, TODAY);
          // No publication-date or "today" fallback: a current exhibition
          // needs a published run, and has no clock for time backfill to guess.
          if (!run) continue;
          events.push({
            title: art.title,
            ...run,
            venue: "ICA San José",
            address: "560 S First St, San Jose, CA 95113",
            city: "san-jose",
            url: art.link,
            source: "ICA San José",
            category: "arts",
            cost: "free",
            kidFriendly: false,
          });
        } catch { continue; }
        await page.waitForTimeout(300);
      }
    } catch { continue; }
  }
  return events;
}

// ── SC County Fire Department (Eventbrite organizer page) ──

async function scrapeSCCCFD(page) {
  const url = "https://www.eventbrite.com/o/santa-clara-county-fire-department-11074830922";
  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 30_000 });
    await page.waitForTimeout(3000);

    const raw = await page.evaluate(() => {
      const events = [];
      const seen = new Set();

      // Strategy 1: JSON-LD structured data (most reliable)
      const scripts = document.querySelectorAll('script[type="application/ld+json"]');
      for (const s of scripts) {
        try {
          const data = JSON.parse(s.textContent);
          // Look for itemListElement with Event items
          const items = data.itemListElement || (Array.isArray(data) ? data : [data]);
          for (const item of items) {
            const evt = item.item || item;
            if (!evt.startDate) continue;
            const title = evt.name || evt.description?.slice(0, 80);
            if (!title || seen.has(title)) continue;
            seen.add(title);
            events.push({
              title,
              date: evt.startDate,
              link: evt.url,
              location: evt.location?.name,
            });
          }
        } catch { /* ignore */ }
      }

      // Strategy 2: Event card DOM elements
      if (events.length === 0) {
        const cards = document.querySelectorAll(".event-card__vertical, [class*='event-card'][class*='vertical']");
        for (const card of cards) {
          const titleEl = card.querySelector("h3, [class*='clamp-line']");
          const linkEl = card.querySelector("a.event-card-link");
          const title = titleEl?.textContent?.trim();
          if (!title || title.length < 5 || seen.has(title)) continue;
          seen.add(title);
          // Date/price info is in the card details section
          const detailText = card.querySelector(".event-card-details")?.textContent || "";
          const priceMatch = detailText.match(/Free|\$[\d.]+/i);
          events.push({
            title,
            date: null, // dates from cards are unreliable, prefer JSON-LD
            link: linkEl?.href,
            cost: priceMatch?.[0]?.toLowerCase() === "free" ? "free" : "paid",
          });
        }
      }

      return events;
    });

    return raw
      .map((r) => {
        const date = tryParseDate(r.date);
        if (!date || date < TODAY) return null;
        return {
          title: r.title,
          date,
          time: null,
          endTime: null,
          venue: r.location || "Online / Various",
          address: "",
          city: "san-jose",
          url: r.link || url,
          source: "SC County Fire Dept",
          category: "community",
          cost: "free",
          kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i.test(r.title),
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// BOOKSTORES — Consolidated from generate-bookstore-events.mjs
// ═══════════════════════════════════════════════════════════════════════════

export async function scrapeBooksInc(page, { today = TODAY } = {}) {
  const response = await page.goto("https://www.booksinc.com/pages/events", {
    waitUntil: "domcontentloaded", timeout: 30_000,
  });
  if (!response?.ok()) throw new Error(`Books Inc calendar returned HTTP ${response?.status()}`);
  // The old text pattern expected a regional label between type and title.
  // The current cards omit it and now publish complete, offset-bearing Event
  // JSON-LD. Read that first-party calendar data after the widget hydrates.
  const eventScripts = new Set();
  const nextPage = page.getByRole("button", { name: "Next Events", exact: true });
  for (;;) {
    await page.waitForFunction((seen) => [...document.querySelectorAll('script[type="application/ld+json"]')]
      .some((script) => /"startDate"\s*:/.test(script.textContent || "") && !seen.includes(script.textContent)),
    [...eventScripts], { timeout: 15_000 });
    const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
    for (const script of scripts) {
      if (/"startDate"\s*:/.test(script)) eventScripts.add(script);
    }
    // The widget exposes only the current page in JSON-LD. Its first page
    // can lose still-scheduled dates as earlier cards fill the page.
    if (!await nextPage.isVisible() || !await nextPage.isEnabled()) break;
    await nextPage.click({ timeout: 5_000 });
  }
  return parseBooksIncEvents([...eventScripts], { today });
}

const BN_STORES = [
  { id: "1944", name: "Stevens Creek", city: "san-jose", address: "3600 Stevens Creek Blvd, San Jose" },
  { id: "2909", name: "Blossom Hill", city: "san-jose", address: "5630 Cottle Rd, San Jose" },
];

// ── Peninsula Open Space Trust (POST) ──
// openspacetrust.org/events — collection held after the November 6 HTTP 403.
// Keep the historical location/card normalization below for offline fixtures;
// neither a desktop User-Agent nor a browser challenge is an approved recovery.
//
// POST runs events across the whole Peninsula. We only cover the South Bay,
// so we (a) drop events whose titles name a non-South-Bay location (San Mateo
// County coast, EPA, Portola Valley, etc.), (b) drop events in unincorporated
// SCC outside our 11-city footprint (Morgan Hill, Gilroy), and (c) map known
// preserve names to the city slug they're actually in. Trails crossing city
// boundaries need occurrence-specific evidence; unresolved locations are dropped.

// Title fragments that mean "this event is outside South Bay coverage."
// Lowercase, matched as substrings.
const POST_OUT_OF_AREA_TOKENS = [
  "east palo alto", "ravenswood",
  "half moon bay", "cowell-purisima", "cowell purisima", "purisima creek",
  "pescadero", "la honda", "san gregorio", "tunitas", "pigeon point",
  "woodside", "portola valley", "windy hill", "skyline ridge",
  "russian ridge", "mindego",
  "menlo park", "atherton", "redwood city", "san mateo",
  "pacifica", "san bruno",
  "morgan hill", "gilroy", "san martin",
  // San Mateo County coastal/bayside sites POST runs walks at. The catch-all in
  // inferPostLocation already drops unmapped preserves, but name them so the
  // intent is explicit rather than incidental — these reached the published feed
  // before that catch-all existed, tagged "santa-clara-county".
  "wavecrest", "bair island", "pillar point",
];

// Map preserve / park names to South Bay city slug + canonical venue name.
// Order matters — longest / most specific keys first so a title like
// "Stevens Creek Trail" hits the mountain-view rule before the generic
// "stevens creek" cupertino rule.
const POST_LOCATION_RULES = [
  ["stevens creek trail",  "mountain-view", "Stevens Creek Trail"],
  ["pearson-arastradero",  "palo-alto",     "Pearson-Arastradero Preserve"],
  ["bear creek redwoods",  "los-gatos",     "Bear Creek Redwoods OSP"],
  ["lexington reservoir",  "los-gatos",     "Lexington Reservoir"],
  ["almaden quicksilver",  "san-jose",      "Almaden Quicksilver County Park"],
  ["rancho san antonio",   "los-altos",     "Rancho San Antonio OSP"],
  ["saratoga gap",         "saratoga",      "Saratoga Gap OSP"],
  ["fremont older",        "cupertino",     "Fremont Older OSP"],
  ["foothills park",       "palo-alto",     "Foothills Nature Preserve"],
  ["arastradero",          "palo-alto",     "Pearson-Arastradero Preserve"],
  ["alum rock",            "san-jose",      "Alum Rock Park"],
  // Coyote Creek Trail spans several cities. Resolve a verified occurrence
  // below; its title cannot establish San Jose (or any other meeting point).
  ["sierra azul",          "los-gatos",     "Sierra Azul OSP"],
  ["st. joseph",           "los-gatos",     "St. Joseph's Hill OSP"],
  ["el sereno",            "saratoga",      "El Sereno OSP"],
  ["picchetti",            "cupertino",     "Picchetti Ranch OSP"],
  ["stevens creek",        "cupertino",     "Stevens Creek County Park"],
  ["shoreline",            "mountain-view", "Shoreline Park"],
  ["baylands",             "palo-alto",     "Baylands Nature Preserve"],
  ["hellyer",              "san-jose",      "Hellyer County Park"],
  ["calero",               "san-jose",      "Calero County Park"],
];

export function inferPostLocation(title, { date, url } = {}) {
  const t = (title || "").toLowerCase();
  for (const tok of POST_OUT_OF_AREA_TOKENS) {
    if (t.includes(tok)) return null; // signal: drop
  }
  const verified = applyVerifiedEventFacts({ title, date, url });
  if (verified.city && verified.venue) {
    return { city: verified.city, venue: verified.venue, address: verified.address || "" };
  }
  for (const [name, slug, venue] of POST_LOCATION_RULES) {
    if (t.includes(name)) return { city: slug, venue };
  }
  // Unmapped preserve name — "santa-clara-county" isn't in the City union
  // (src/lib/south-bay/types.ts) and a generic "Various POST preserves"
  // venue gives Directions nothing real to point at. Drop rather than
  // publish an unlocatable event; add the preserve to POST_LOCATION_RULES
  // (in-area) or POST_OUT_OF_AREA_TOKENS (out-of-area) once known. D53.
  return null;
}

export async function scrapePOST() {
  // Access hold, not source retirement: keep the registered task and its
  // failed health/retention path. Do not repeat the refusal or change identity.
  // The date is the captured refusal, never a claim of a new source check.
  throw new Error("POST access hold: calendar access returned HTTP 403 at https://openspacetrust.org/events/ (observed 2026-11-06T17:38:14.302Z); collection not attempted; see docs/event-source-refresh.md");
}

// Preserve the historical card parser for offline regression coverage. Live
// collection may resume only after source-policy review establishes permission.
export function parsePostEvents(raw, { today = TODAY } = {}) {
  const MONTHS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
  const { year: curYear, month } = isoDateParts(today);
  const curMonth = month - 1;
  const seen = new Set();
  const events = [];

  for (const r of raw) {
    const m = MONTHS[r.month];
    if (m == null) continue;
    // Infer year: if the month is >= 4 months behind now, it's next year.
    const y = m < curMonth - 3 ? curYear + 1 : curYear;
    const date = `${y}-${String(m + 1).padStart(2, "0")}-${String(parseInt(r.day, 10)).padStart(2, "0")}`;
    try { isoDateParts(date); } catch { continue; }
    if (date < today) continue;

    const dedup = `${date}|${r.title.toLowerCase()}`;
    if (seen.has(dedup)) continue;
    seen.add(dedup);

    // Virtual webinars don't have a physical location — keep them as
    // santa-clara-county. Otherwise infer city + canonical venue from title;
    // a null result means "drop, this event is outside our area."
    let city, venue, address;
    if (r.virtual) {
      city = "santa-clara-county";
      venue = "Online (POST Webinar)";
      address = "";
    } else {
      const loc = inferPostLocation(r.title, { date, url: r.link });
      if (loc === null) continue;
      city = loc.city;
      venue = loc.venue ?? "Peninsula Open Space Trust";
      address = loc.address || "";
    }

    events.push({
      title: r.title,
      date,
      time: normalizeTime(r.time?.replace(/\./g, "") ?? null),
      endTime: normalizeTime(r.endTime?.replace(/\./g, "") ?? null),
      venue,
      address,
      city,
      url: r.link || "https://openspacetrust.org/events/",
      source: "Peninsula Open Space Trust",
      ...(r.virtual ? { virtual: true } : {}),
      // EventCategory enum (src/data/south-bay/events-data.ts) doesn't include
      // "nature" or "volunteer" — UI filters drop those events. Map to valid keys.
      category: r.volunteer ? "community" : "outdoor",
      cost: "free",
      kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i.test(r.title),
    });
  }
  return events;
}

async function scrapeBN(page) {
  const allEvents = [];
  for (const store of BN_STORES) {
    try {
      await page.goto(`https://stores.barnesandnoble.com/store/${store.id}?view=calendar`, {
        waitUntil: "networkidle", timeout: 30_000,
      });
      await page.waitForTimeout(2000);

      const raw = await page.evaluate(() => {
        const events = [];
        const cards = document.querySelectorAll(
          ".event-card, .store-event, [class*='event'], .calendar-event, article"
        );
        for (const card of cards) {
          const titleEl = card.querySelector("h2, h3, h4, .event-name, [class*='title']");
          const dateEl = card.querySelector("time, .event-date, [class*='date']");
          const timeEl = card.querySelector(".event-time, [class*='time']");
          const title = titleEl?.textContent?.trim();
          const date = dateEl?.getAttribute("datetime") || dateEl?.textContent?.trim();
          const time = timeEl?.textContent?.trim();
          const link = card.querySelector("a")?.href;
          if (title) events.push({ title, date, time, link });
        }
        return events;
      });

      for (const r of raw) {
        const date = tryParseDate(r.date);
        if (!date || date < TODAY) continue;
        allEvents.push({
          title: r.title,
          date,
          time: normalizeTime(r.time),
          endTime: null,
          venue: `Barnes & Noble ${store.name}`,
          address: store.address,
          city: store.city,
          url: r.link || `https://stores.barnesandnoble.com/store/${store.id}`,
          source: "Barnes & Noble",
          category: "arts",
          cost: "free",
          kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i.test(r.title),
        });
      }
    } catch {
      // skip this store
    }
  }
  return allEvents;
}

const HPB_STORES = [
  { slug: "675-saratoga-ave", name: "San Jose", city: "san-jose", address: "675 Saratoga Ave, San Jose" },
  { slug: "21607b-stevens-creek", name: "Cupertino", city: "cupertino", address: "21607 Stevens Creek Blvd, Cupertino" },
];

async function scrapeHPB(page) {
  const allEvents = [];
  for (const store of HPB_STORES) {
    try {
      await page.goto(`https://hpb.com/store-events?location=${store.slug}`, {
        waitUntil: "networkidle", timeout: 30_000,
      });
      await page.waitForTimeout(2000);

      const raw = await page.evaluate(() => {
        const events = [];
        const cards = document.querySelectorAll(
          ".event, [class*='event-card'], [class*='event-item'], article"
        );
        for (const card of cards) {
          const titleEl = card.querySelector("h2, h3, h4, [class*='title']");
          const dateEl = card.querySelector("time, [class*='date']");
          const timeEl = card.querySelector("[class*='time']");
          const title = titleEl?.textContent?.trim();
          const date = dateEl?.getAttribute("datetime") || dateEl?.textContent?.trim();
          const time = timeEl?.textContent?.trim();
          const link = card.querySelector("a")?.href;
          if (title) events.push({ title, date, time, link });
        }
        return events;
      });

      for (const r of raw) {
        const date = tryParseDate(r.date);
        if (!date || date < TODAY) continue;
        allEvents.push({
          title: r.title,
          date,
          time: normalizeTime(r.time),
          endTime: null,
          venue: `Half Price Books ${store.name}`,
          address: store.address,
          city: store.city,
          url: r.link || "https://hpb.com/store-events",
          source: "Half Price Books",
          category: "arts",
          cost: "free",
          kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i.test(r.title),
        });
      }
    } catch {
      // skip this store
    }
  }
  return allEvents;
}

// ═══════════════════════════════════════════════════════════════════════════
// HIGH-YIELD VENUES / DISTRICTS
// ═══════════════════════════════════════════════════════════════════════════

export async function scrapeMountainWinery(page, { today = TODAY } = {}) {
  await page.setExtraHTTPHeaders({
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  });
  await page.goto("https://www.mountainwinery.com/concert-series", { waitUntil: "domcontentloaded", timeout: 30_000 });
  await page.waitForTimeout(3000);

  const raw = await page.evaluate(() => {
    const events = [];
    const seen = new Set();

    // The calendar exposes one first-party detail link and one event-specific
    // AXS image on each desktop card. Prefer that structured DOM over the old
    // whole-page text heuristic, which could only return the generic concert
    // series URL and left image resolution to a venue photo.
    for (const card of document.querySelectorAll('a.c-axs-event-card__header[href*="/events/detail"]')) {
      const title = card.querySelector(".c-axs-event-card__title")?.textContent?.trim() || "";
      const supporting = card.querySelector(".c-axs-event-card__supporting-text")?.textContent?.trim() || "";
      const day = card.querySelector(".day-date .day")?.textContent?.trim() || "";
      const date = card.querySelector(".day-date .date")?.textContent?.trim() || "";
      const time = card.querySelector(".show .show")?.textContent?.trim() || "";
      const image = card.querySelector("img.mediaImage") || card.querySelector("img");
      const link = card.href || "";
      if (!title || !date || !link) continue;
      const key = link;
      if (seen.has(key)) continue;
      seen.add(key);
      events.push({
        title,
        supporting,
        date: `${day} ${date}`.replace(/\s+/g, " ").trim(),
        time,
        link,
        image: image?.currentSrc || image?.src || "",
        imageAlt: image?.alt || title,
      });
    }
    if (events.length) return events;

    const scripts = document.querySelectorAll('script[type="application/ld+json"]');
    for (const s of scripts) {
      try {
        const data = JSON.parse(s.textContent);
        const stack = Array.isArray(data) ? [...data] : [data];
        while (stack.length) {
          const item = stack.shift();
          if (!item || typeof item !== "object") continue;
          if (Array.isArray(item)) { stack.push(...item); continue; }
          const type = Array.isArray(item["@type"]) ? item["@type"].join(" ") : item["@type"];
          if (/\bEvent\b/i.test(type || "") && item.name && item.startDate) {
            const key = `${item.name}|${item.startDate}`;
            if (!seen.has(key)) {
              seen.add(key);
              events.push({ title: item.name, date: item.startDate, link: item.url, venue: item.location?.name });
            }
          }
          for (const value of Object.values(item)) {
            if (value && typeof value === "object") stack.push(value);
          }
        }
      } catch { /* ignore */ }
    }

    const lines = (document.body?.innerText || "")
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      const dateLine = lines[i];
      if (!/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun),\s*(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i.test(dateLine)) continue;
      const time = lines[i + 1] && /\d/.test(lines[i + 1]) ? lines[i + 1] : null;
      const candidates = [];
      for (let j = i - 1; j >= 0; j--) {
        const line = lines[j];
        if (/^BUY TICKETS$/i.test(line)) break;
        if (/^(JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER|JANUARY|FEBRUARY|MARCH|APRIL|MAY)\s*\d{4}$/i.test(line)) break;
        candidates.unshift(line);
      }
      const titleCandidates = candidates
        .filter((line) => !/^(BUY TICKETS|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|CANN PRESENTS|PALLADIUM ENTERTAINMENT PRESENTS|AN EVENING WITH|PRIMETIME)$/i.test(line))
        .filter((line) => !/\bpresents\b$/i.test(line))
        .filter((line) => !/^with special guests?/i.test(line))
        .filter((line) => !/^performed by\b/i.test(line))
        .filter((line) => !/\b(line dancing|tour)\b/i.test(line))
        .filter((line) => !/^\d{1,2}:\d{2}\s*(AM|PM)$/i.test(line))
        .filter((line) => !/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun),/i.test(line));
      let title = titleCandidates[titleCandidates.length - 1];
      if (/^(celebrating|where it all began|usa meets|the very best)/i.test(title || "") && titleCandidates.length > 1) {
        title = titleCandidates[titleCandidates.length - 2];
      } else if (titleCandidates.length > 1 && !/^(with|featuring|special guests?|celebrating)/i.test(titleCandidates[titleCandidates.length - 1])) {
        const previous = titleCandidates[titleCandidates.length - 2];
        if (!/^(an evening with|cann presents|palladium entertainment presents|primetime)$/i.test(previous)) {
          title = `${previous} with ${titleCandidates[titleCandidates.length - 1]}`;
        }
      }
      if (!title) continue;
      const key = `${title}|${dateLine}`;
      if (seen.has(key)) continue;
      seen.add(key);
      events.push({ title, date: dateLine, time, link: "https://www.mountainwinery.com/concert-series" });
    }
    return events;
  });

  const COMEDY_NAMES = /\b(Trevor Noah|Bill Burr|Jeff Dunham|John Mulaney|Dana Carvey|Chris Tucker|Jeff Foxworthy|David Spade|Sebastian Maniscalco|Tom Segura|Bert Kreischer|Nate Bargatze|Jerry Seinfeld|Ali Wong|Hasan Minhaj|Adam Sandler|Kevin Hart|Bo Burnham|Mike Birbiglia|Jim Gaffigan|Patton Oswalt|Iliza Shlesinger|Ronny Chieng|Pete Davidson)\b/i;
  return raw.map((r) => {
    const card = normalizeMountainWineryCard(r) || r;
    const date = yearAwareDate(card.date, { today });
    if (!date || date < today || !isUsefulTitle(card.title)) return null;
    // Drop billing fragments where the headliner couldn't be parsed —
    // "with Wang Chung…", "Special Guest Cheap Trick" — these would render
    // as a meaningless event title.
    if (/^(with\s|special guest)/i.test(card.title)) return null;
    const isComedy = /\b(comedy|comedian|stand-?up)\b/i.test(card.title) || COMEDY_NAMES.test(card.title);
    // The calendar includes non-concerts such as Santa Paws. Apply verified
    // occurrence facts before the browser snapshot can publish venue defaults.
    return applyVerifiedEventFacts({
      title: card.title,
      date,
      time: isoTimeToClock(card.date) || clockFromText(card.time) || clockFromText(card.date),
      endTime: null,
      venue: r.venue || "The Mountain Winery",
      address: "14831 Pierce Rd, Saratoga, CA 95070",
      city: "saratoga",
      url: card.link || "https://www.mountainwinery.com/concert-series",
      source: "Mountain Winery",
      category: isComedy ? "arts" : "music",
      cost: "paid",
      kidFriendly: KID_RE.test(card.title),
      ...(card.image ? { image: card.image } : {}),
      ...(card.imageAlt ? { imageAlt: card.imageAlt } : {}),
      ...(card.imageSourceUrl ? { imageSourceUrl: card.imageSourceUrl } : {}),
    });
  }).filter(Boolean);
}

const HAMMER_THEATRE_LIST = {
  name: "Hammer Theatre",
  url: "https://hammertheatre.com/events/",
  source: "Hammer Theatre",
  venue: "Hammer Theatre Center",
  address: "101 Paseo de San Antonio, San Jose, CA 95113",
};

async function scrapeEventListPage(page, config) {
  await page.goto(config.url, { waitUntil: "domcontentloaded", timeout: 30_000 });
  await page.waitForTimeout(config.waitMs || 2500);

  const raw = await page.evaluate((monthReSource) => {
    const events = [];
    const seen = new Set();
    const monthRe = new RegExp(`\\b(${monthReSource})\\s+\\d{1,2}(?:,\\s*\\d{4})?\\b`, "i");

    const push = (event) => {
      if (!event.title || !event.date) return;
      const key = `${event.title}|${event.date}|${event.link || ""}`;
      if (seen.has(key)) return;
      seen.add(key);
      events.push(event);
    };

    for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const data = JSON.parse(s.textContent);
        const stack = Array.isArray(data) ? [...data] : [data];
        while (stack.length) {
          const item = stack.shift();
          if (!item || typeof item !== "object") continue;
          if (Array.isArray(item)) { stack.push(...item); continue; }
          const type = Array.isArray(item["@type"]) ? item["@type"].join(" ") : item["@type"];
          if (/\bEvent\b/i.test(type || "")) {
            push({
              title: item.name,
              date: item.startDate,
              endDate: item.endDate,
              link: item.url,
              venue: item.location?.name,
              eventStatus: item.eventStatus,
            });
          }
          for (const value of Object.values(item)) {
            if (value && typeof value === "object") stack.push(value);
          }
        }
      } catch { /* ignore */ }
    }

    const cards = document.querySelectorAll("article, [class*='event'], [class*='tribe'], [class*='calendar'], .card, li");
    for (const card of cards) {
      const text = card.textContent?.replace(/\s+/g, " ").trim() || "";
      if (text.length < 10 || text.length > 900) continue;
      const titleEl = card.querySelector("h1,h2,h3,h4,[class*='title'],[class*='name']");
      const title = titleEl?.textContent?.replace(/\s+/g, " ").trim();
      const date = card.querySelector("time")?.getAttribute("datetime")
        || card.querySelector("time")?.textContent
        || text.match(monthRe)?.[0];
      const link = titleEl?.closest("a")?.href || card.querySelector("a[href]")?.href;
      const venue = card.querySelector("[class*='venue'], [class*='location']")?.textContent?.replace(/\s+/g, " ").trim();
      push({ title, date, link, venue, text });
    }
    return events;
  }, MONTH_RE);

  return raw.map((r) => {
    const date = yearAwareDate(r.date);
    if (!date || date < TODAY || !isUsefulTitle(r.title)) return null;
    return {
      title: r.title,
      date,
      time: isoTimeToClock(r.date) || clockFromText(r.text || r.date),
      endTime: isoTimeToClock(r.endDate),
      venue: normalizeVenueText(r.venue, config.venue),
      address: config.address,
      city: config.city || "san-jose",
      url: r.link && !/^mailto:/i.test(r.link) ? r.link : config.url,
      source: config.source,
      category: config.category || inferCategory(r.title),
      cost: config.cost || null,
      kidFriendly: KID_RE.test(`${r.title} ${r.text || ""}`),
      ...(r.eventStatus ? { eventStatus: r.eventStatus } : {}),
      ...(config.occurrenceSourceUrl ? {
        occurrenceEvidence: {
          kind: "first-party-occurrence-page",
          sourceUrl: config.occurrenceSourceUrl,
          date,
        },
      } : {}),
    };
  }).filter(Boolean);
}

async function scrapeHammerTheatre(page) {
  const events = await scrapeEventListPage(page, HAMMER_THEATRE_LIST);
  return events.filter((e) => !/\bthere are no upcoming events\b|events search/i.test(e.title));
}

export async function scrapeChildrensDiscoveryMuseum(page, { today = TODAY } = {}) {
  await page.setExtraHTTPHeaders({
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  });
  await page.goto("https://www.cdm.org/calendar/", { waitUntil: "domcontentloaded", timeout: 30_000 });
  await page.waitForTimeout(2500);

  const raw = await page.evaluate(() => {
    const lines = (document.body?.innerText || "").split(/\n+/).map((l) => l.trim()).filter(Boolean);
    const out = [];
    const labels = /^(Art Activity|Performance|Special Event|Special Exhibit|Ongoing|Always on)$/i;
    for (let i = 0; i < lines.length; i++) {
      const date = lines[i];
      if (!/^(Weekdays|Weekends|Every|Saturday|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|January|February|March|April|May|June|July|August|September|October|November|December)\b/i.test(date)) continue;
      const title = lines[i - 1];
      const type = lines[i - 2];
      if (!title || labels.test(title) || !labels.test(type || "Special Event")) continue;
      out.push({ title, date, time: lines[i + 1] || null, type });
    }

    // The celebration list uses a separate card layout with two title
    // headings per article and no program label.
    for (const card of document.querySelectorAll('article[id^="event_article_"]')) {
      const link = card.querySelector(".entry-title a");
      out.push({
        celebration: true,
        title: link?.textContent?.trim(),
        date: card.querySelector(".ecs-eventDate")?.textContent?.trim(),
        description: card.querySelector(".ecs-excerpt")?.textContent?.trim(),
        url: link?.href,
      });
    }
    return out;
  });

  return raw.map((r) => {
    const isExhibit = /^special exhibit$/i.test(r.type || "") && /^museum hours$/i.test(r.time || "");
    const exhibitRange = isExhibit ? parseCdmExhibitRange(r.date, today) : null;
    const date = exhibitRange
      ? (exhibitRange.startDate > today ? exhibitRange.startDate : today)
      : r.celebration
        ? parseCdmCelebrationDate(r.date, today)
        : parseCdmOccurrenceDate(r.date, today);
    if (!date || !isUsefulTitle(r.title)) return null;
    if (r.celebration && !/^https:\/\/www\.cdm\.org\/event\/[^/?#]+/i.test(r.url || "")) return null;
    return {
      title: r.title,
      date,
      ...(exhibitRange ? { ongoing: true, ...exhibitRange } : clockRangeFromText(r.time)),
      venue: r.celebration ? "Children's Discovery Museum of San Jose" : "Children's Discovery Museum",
      address: "180 Woz Way, San Jose, CA 95110",
      city: "san-jose",
      url: r.celebration ? r.url : "https://www.cdm.org/calendar/",
      description: exhibitRange ? "Special exhibit available during museum hours." : r.description,
      source: "Children's Discovery Museum",
      category: "family",
      // Celebration cards omit admission terms. Verify them per event.
      cost: r.celebration ? null : "paid",
      kidFriendly: true,
    };
  }).filter(Boolean);
}

export async function scrapeGuadalupeRiverPark(page, { today = TODAY } = {}) {
  await page.goto("https://grpg.org/calendar/events/", { waitUntil: "domcontentloaded", timeout: 30_000 });
  const raw = await page.evaluate(() => Array.from(document.querySelectorAll("li.simcal-event")).map(card => ({
    title: card.querySelector(".simcal-event-title")?.textContent?.trim(),
    startDate: card.querySelector('[itemprop="startDate"]')?.getAttribute("content"),
    endDate: card.querySelector('[itemprop="endDate"]')?.getAttribute("content"),
    location: card.querySelector('.simcal-event-address [itemprop="address"]')?.getAttribute("content")
      || card.querySelector(".simcal-event-address")?.textContent?.trim(),
    // The calendar puts occurrence details in a hidden tooltip. textContent
    // retains those details even when the tooltip has not been opened.
    description: card.querySelector(".simcal-event-description")?.textContent?.replace(/\s+/g, " ").trim(),
    url: Array.from(card.querySelectorAll("a[href]")).find(link => /See more details/i.test(link.textContent))?.href,
  })));
  if (!raw.length) throw new Error("Guadalupe calendar has no recognizable dated event cards");
  const events = raw.map(event => normalizeGuadalupeEvent(event, { today }))
    .filter(event => event && isUsefulTitle(event.title));

  // GRPG's embedded calendar omits the location and description for this
  // event even though its registration details include both. Keep the
  // reader-confirmed facts here so the next scrape cannot undo the fix.
  const correctedEvents = events.map((event) => {
    if (
      event.date === "2026-07-18" &&
      /^Restore & Explore: Trail Clean Up and Trail Tour$/i.test(event.title)
    ) {
      return {
        ...event,
        title: "Restore & Explore: Trail Clean-Up & Trail Tour",
        endTime: "11:00 AM",
        venue: "Arena Green West",
        address: "N Autumn St, San Jose, CA 95110",
        description:
          "Trail clean-up and guided tour for ages 10+. Adult chaperones are required for participants 15 and under. Questions: events@grpg.org or volunteer@grpg.org.",
        kidFriendly: true,
      };
    }
    return event;
  });

  // Only return exact dated rows present on the organizer's current calendar.
  // A cadence such as "first Thursday" is a recheck hint, not proof that a
  // future occurrence is actually scheduled.
  return correctedEvents;
}

export async function scrapeSantanaRow(page, { today = TODAY } = {}) {
  await page.goto("https://www.santanarow.com/events/", { waitUntil: "domcontentloaded", timeout: 30_000 });
  await page.waitForTimeout(2500);
  const raw = await page.evaluate(() => {
    const out = [];
    const links = [...document.querySelectorAll('a[href*="/event/"]')];
    for (const a of links) {
      const text = a.innerText?.replace(/\s+/g, " ").trim() || "";
      const title = a.querySelector("h1,h2,h3,.title")?.textContent?.replace(/\s+/g, " ").trim();
      const date = a.querySelector(".date")?.textContent?.replace(/\s+/g, " ").trim();
      if (!title || !date) continue;
      const excerpt = a.querySelector(".excerpt")?.innerText?.replace(/\s+/g, " ").trim();
      out.push({ title, date, link: a.href, text, excerpt });
    }
    return out;
  });
  return raw.flatMap((r) => {
    if (!isUsefulTitle(r.title) || /work on the row/i.test(r.title)) return [];
    const occurrences = parseSantanaRowOccurrences(r.date, r.text);
    const description = occurrences.length > 1 && r.excerpt
      ? r.excerpt
      : r.text.replace(r.date, "").replace(r.title, "").replace(/\s*Learn More\s*$/i, "").trim();
    return occurrences
      .filter((occurrence) => occurrence.date >= today)
      .map((occurrence) => ({
        title: r.title,
        ...occurrence,
        venue: "Santana Row",
        address: "377 Santana Row, San Jose, CA 95128",
        city: "san-jose",
        url: r.link || "https://www.santanarow.com/events/",
        source: "Santana Row",
        category: inferCategory(r.title),
        cost: null,
        kidFriendly: KID_RE.test(r.text),
        description,
        occurrenceEvidence: {
          kind: "first-party-calendar",
          sourceUrl: "https://www.santanarow.com/events/",
          date: occurrence.date,
          checkedAt: new Date().toISOString(),
        },
      }))
      .filter((event) => !isNonEventOffer(event));
  });
}

function cupertinoDirectoryPage(previous = []) {
  // Playwright can see the first few cards while the new document is still
  // parsing. Those cards alone do not establish that the page is complete.
  if (document.readyState === "loading") return null;
  const results = document.querySelector('[aria-label="Results of Search Events"]');
  const links = [...(results ?? document).querySelectorAll("a[href]")]
    .filter(a => /\d{2}\s+[A-Z][a-z]{2}\s+20\d{2}/.test(a.textContent?.replace(/\s+/g, " ") || "")
      && typeof a.href === "string" && a.href.startsWith("https://www.cupertino.gov/"))
    .map(a => ({ href: a.href.split("#")[0] }));
  if (!links.some(link => !previous.includes(link.href))) return null;
  const count = results?.innerText.match(/^\s*(\d+)\s+Result\(s\) Found\s*$/im);
  return { links, total: count ? Number(count[1]) : null };
}

export async function scrapeCupertinoOpenCities(page, { today = TODAY } = {}) {
  const directoryUrl = "https://www.cupertino.gov/Events-directory";
  await page.goto(directoryUrl, { waitUntil: "domcontentloaded", timeout: 30_000 });
  await page.waitForTimeout(1500);

  const links = [];
  const seenLinks = new Set();
  const waitForPage = async (previous) => {
    const listing = await page.waitForFunction(cupertinoDirectoryPage, previous, { timeout: 10_000 });
    try {
      return await listing.jsonValue();
    } finally {
      await listing.dispose();
    }
  };

  let listing = await page.evaluate(cupertinoDirectoryPage) ?? await waitForPage([]);
  let listed = 0;
  let total = null;
  let pagerTimeout;
  for (let pageNo = 1; pageNo <= 4; pageNo++) {
    total = listing.total ?? total;
    listed += listing.links.length;
    for (const link of listing.links) {
      if (seenLinks.has(link.href)) continue;
      seenLinks.add(link.href);
      links.push(link);
    }
    if (pageNo === 4) break;

    // OpenCities can render the new cards before it adds the pager links.
    // If the count shows there are more cards, let click wait for the link.
    const expectsMoreCards = total !== null && listed < total;
    const next = page.locator(`a[href$="#page-${pageNo + 1}"]`).first();
    if (!expectsMoreCards && (await next.count()) === 0) break;
    try {
      await next.click({ timeout: 10_000 });
    } catch (error) {
      if (!expectsMoreCards || error.name !== "TimeoutError") throw error;
      pagerTimeout = error;
      break;
    }
    // OpenCities keeps the previous results mounted while paging. A timeout
    // here lets the caller retain older verified rows instead of marking a
    // truncated collection healthy.
    listing = await waitForPage(listing.links.map(link => link.href));
  }
  if (total !== null && listed !== total) {
    throw new Error(`Cupertino directory returned ${listed} of ${total} listed results`, { cause: pagerTimeout });
  }

  const raw = [];
  for (const link of links.slice(0, 45)) {
    try {
      await page.goto(link.href, { waitUntil: "domcontentloaded", timeout: 30_000 });
      await page.waitForTimeout(500);
      const detail = await page.evaluate(() => {
        const lines = (document.body?.innerText || "").split(/\n+/).map((l) => l.trim()).filter(Boolean);
        const title = document.querySelector("h1")?.textContent?.replace(/\s+/g, " ").trim()
          || document.title.replace(/\s+Cupertino CA\s*$/i, "").trim();
        const nextDate = document.querySelector(".event-date")?.textContent?.replace(/\s+/g, " ").trim().replace(/^Next date:\s*/i, "");
        const slots = [...document.querySelectorAll(".multi-date-item")]
          .map((li) => li.textContent?.replace(/\s+/g, " ").trim())
          .filter(Boolean);
        if (slots.length === 0 && nextDate) slots.push(nextDate);

        const titleIdx = lines.findIndex((line) => line === title);
        const whenIdx = lines.findIndex((line) => /^When$/i.test(line));
        const description = titleIdx >= 0 && whenIdx > titleIdx
          ? lines.slice(titleIdx + 2, whenIdx).join(" ").replace(/\s+/g, " ").trim()
          : "";
        const locationIdx = lines.findIndex((line) => /^Location$/i.test(line));
        const location = locationIdx >= 0 ? lines[locationIdx + 1] || "" : "";
        // OpenCities also uses a Pricing sidebar, outside the description.
        // Read the whole box: its later lines can carry nonresident prices
        // and registration requirements that the first price alone loses.
        const costBox = [...document.querySelectorAll(".side-box")].find((box) =>
          /^(?:Cost|Pricing)$/i.test(box.querySelector(".side-box-title")?.textContent?.trim() || ""));
        const costIdx = lines.findIndex((line) => /^(?:Cost|Pricing)$/i.test(line));
        const cost = costBox?.querySelector(".side-box-content")?.textContent?.replace(/\s+/g, " ").trim()
          || (costIdx >= 0 ? lines[costIdx + 1] || "" : "");
        const taggedIdx = lines.findIndex((line) => /^Tagged as:$/i.test(line));
        const tags = taggedIdx >= 0 ? lines.slice(taggedIdx + 1, taggedIdx + 8).join(" ") : "";
        return { title, slots, description, location, cost, tags };
      });
      for (const slot of detail.slots) raw.push({ ...detail, slot, url: link.href });
    } catch {
      // OpenCities detail pages occasionally time out under load; keep the rest.
    }
  }

  const seen = new Set();
  return raw.map((r) => {
    if (/observed holidays|working group meetings/i.test(r.title)) return null;
    const date = yearAwareDate(r.slot, { today });
    const { time, endTime } = clockRangeFromText(r.slot);
    if (!date || date < today || !time || !isUsefulTitle(r.title)) return null;
    const venue = normalizeVenueText((r.location || "").split(",")[0], "Cupertino");
    const key = `${date}|${time}|${r.title}|${venue}`;
    if (seen.has(key)) return null;
    seen.add(key);
    // Some OpenCities pages put their resident/nonresident admission table
    // in the body instead of a Cost box. Only use that explicit price pair;
    // an unrelated dollar figure in prose is not an admission price.
    const inlinePricing = r.description?.match(/\$\s*\d+(?:\.\d{1,2})?\s+Resident\s*\|\s*\$\s*\d+(?:\.\d{1,2})?\s+Non[- ]resident\b/i)?.[0];
    const costText = r.cost || inlinePricing || "";
    const { cost } = parseCivicPlusEventCost(costText);
    // A child-only requirement still gates family admission, even when the
    // next sentence explicitly exempts accompanying adults from registration.
    const registrationRequired = /\b(?:pre[-\s]?)?registration\s+(?:is\s+)?(?:required|mandatory)\b|\bchildren\s+must\s+(?:be\s+)?register(?:ed)?\b/i.test(r.cost || "")
      || /\ball\s+(?:attendees|participants)\s+must\s+(?:be\s+)?register(?:ed)?\b/i.test(r.description || "");
    return {
      title: r.title,
      date,
      time,
      endTime: clockMinutes(endTime) > clockMinutes(time) ? endTime : null,
      venue,
      address: r.location || "",
      city: "cupertino",
      url: r.url,
      source: "City of Cupertino",
      category: /\b(concert|music|disco|movie)\b/i.test(r.title) ? "music" : inferCategory(`${r.title} ${r.tags || ""}`),
      cost,
      ...(cost && cost !== "free" ? { costNote: costText } : {}),
      ...(registrationRequired ? { registration: REGISTRATION_REQUIRED } : {}),
      description: r.description,
      kidFriendly: KID_RE.test(`${r.title} ${r.tags || ""}`),
    };
  }).filter(Boolean);
}

async function scrapeOperaSanJose(page) {
  await page.goto("https://www.operasj.org/events", { waitUntil: "domcontentloaded", timeout: 30_000 });
  await page.waitForTimeout(2000);
  const raw = await page.evaluate(() => {
    const out = [];
    for (const card of document.querySelectorAll(".tribe-events-calendar-list__event")) {
      const title = card.querySelector(".tribe-events-calendar-list__event-title-link")?.textContent?.replace(/\s+/g, " ").trim();
      const link = card.querySelector(".tribe-events-calendar-list__event-title-link")?.href;
      const timeEl = card.querySelector(".tribe-events-calendar-list__event-datetime");
      const date = timeEl?.getAttribute("datetime") || timeEl?.textContent;
      const timeText = timeEl?.textContent?.replace(/\s+/g, " ").trim();
      const description = card.querySelector(".tribe-events-calendar-list__event-description")?.textContent?.replace(/\s+/g, " ").trim() || "";
      if (title) out.push({ title, link, date, timeText, description });
    }
    return out;
  });

  const seen = new Set();
  return raw.map((r) => {
    const date = yearAwareDate(r.date || r.timeText);
    const time = clockFromText(r.timeText);
    if (!date || date < TODAY || !time || !isUsefulTitle(r.title)) return null;
    const key = `${date}|${time}|${r.title}`;
    if (seen.has(key)) return null;
    seen.add(key);
    return {
      title: r.title,
      date,
      time,
      endTime: null,
      venue: "California Theatre",
      address: "345 S 1st St, San Jose, CA 95113",
      city: "san-jose",
      url: r.link || "https://www.operasj.org/events",
      source: "Opera San José",
      category: "arts",
      cost: "paid",
      description: r.description,
      kidFriendly: false,
    };
  }).filter(Boolean);
}

async function scrapeTheatreWorks(page) {
  // Tessitura TNEW SPA — the list view renders every on-sale production with
  // its full performance calendar (12-month window). Only productions with
  // tickets on sale appear; later-season shows roll in as they go on sale.
  // Downstream generate-events caps non-sports events at 180 days out.
  await page.goto("https://my.theatreworks.org/events", { waitUntil: "networkidle", timeout: 45_000 });
  await page.waitForSelector(".tn-prod-list-item", { timeout: 20_000 });
  const raw = await page.evaluate(() => {
    const out = [];
    for (const item of document.querySelectorAll(".tn-prod-list-item")) {
      const title = item.querySelector("h1,h2,h3,h4")?.textContent?.replace(/\s+/g, " ").trim();
      const blob = (item.textContent || "").replace(/\s+/g, " ");
      // Listing body = run range + venue + credits + synopsis; the synopsis is
      // reliably the longest paragraph.
      const paragraphs = [...item.querySelectorAll("p")]
        .map((p) => p.textContent.replace(/\s+/g, " ").trim());
      const description = paragraphs.sort((a, b) => b.length - a.length)[0] || "";
      const venueKey = /Lucie Stern/i.test(blob)
        ? "lucie"
        : /Mountain View Center/i.test(blob) ? "mvcpa" : null;
      const perfs = [...item.querySelectorAll(".tn-prod-list-item__perf-list-item")].map((perf) => ({
        datetime: perf.querySelector(".tn-prod-list-item__perf-property--datetime")?.textContent?.replace(/\s+/g, " ").trim() || "",
        href: perf.querySelector(".tn-prod-list-item__perf-anchor")?.href || null,
      }));
      if (title && perfs.length) out.push({ title, venueKey, description, perfs });
    }
    return out;
  });

  const VENUES = {
    lucie: { venue: "Lucie Stern Theatre", address: "1305 Middlefield Rd, Palo Alto, CA 94301", city: "palo-alto" },
    mvcpa: { venue: "Mountain View Center for the Performing Arts", address: "500 Castro St, Mountain View, CA 94041", city: "mountain-view" },
  };

  const events = [];
  const seen = new Set();
  for (const prod of raw) {
    const loc = VENUES[prod.venueKey];
    if (!loc) continue; // unknown venue — skip rather than guess a city
    if (!isUsefulTitle(prod.title)) continue;
    for (const perf of prod.perfs) {
      const dm = perf.datetime.match(/([A-Za-z]+ \d{1,2}, \d{4})/);
      const date = dm ? tryParseDate(dm[1]) : null;
      // TNEW renders "7:30PM" with no space — normalize to "7:30 PM"
      const time = clockFromText(perf.datetime)?.replace(/(\d)\s*([ap]m)$/i, "$1 $2").toUpperCase();
      if (!date || date < TODAY || !time) continue;
      // Matinee + evening share a downstream id (it ignores time) — keep the
      // first listed performance per day (TNEW lists chronologically).
      const key = `${prod.title}|${date}`;
      if (seen.has(key)) continue;
      seen.add(key);
      events.push({
        title: prod.title,
        date,
        time,
        endTime: null,
        venue: loc.venue,
        address: loc.address,
        city: loc.city,
        url: perf.href || "https://my.theatreworks.org/events",
        source: "TheatreWorks Silicon Valley",
        category: "arts",
        cost: "paid",
        description: prod.description,
        kidFriendly: false,
      });
    }
  }
  return events;
}

async function scrapeGreatAmerica(page) {
  await page.goto("https://www.sixflags.com/cagreatamerica/events", { waitUntil: "domcontentloaded", timeout: 30_000 });
  await page.waitForTimeout(2500);
  const raw = await page.evaluate(() => {
    const out = [];
    const lines = (document.body?.innerText || "").split(/\n+/).map((l) => l.trim()).filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      const title = lines[i].match(/^(Fireworks|Tricks and Treats|Oktoberfest|Carnivale|Grand Carnivale|Kids Boo Fest|Holiday in the Park)$/i)?.[0];
      if (!title) continue;
      const dateText = lines.slice(i + 1, i + 4).find((line) => /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}/i.test(line));
      const link = [...document.querySelectorAll('a[href*="/events/"]')].find((a) => (a.href || "").toLowerCase().includes(title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")))?.href;
      if (dateText) out.push({ title, dateText, link });
    }
    return out;
  });

  const expanded = [];
  for (const r of raw) {
    const m = r.dateText.match(/^([A-Za-z]+)\s+(\d{1,2})(?:\s*&\s*([A-Za-z]+)?\s*(\d{1,2}))?,\s*(\d{4})$/);
    if (!m) { expanded.push(r); continue; }
    expanded.push({ ...r, dateText: `${m[1]} ${m[2]}, ${m[5]}` });
    if (m[4]) expanded.push({ ...r, dateText: `${m[3] || m[1]} ${m[4]}, ${m[5]}` });
  }

  const seen = new Set();
  return expanded.map((r) => {
    const date = yearAwareDate(r.dateText);
    if (!date || date < TODAY || !isUsefulTitle(r.title)) return null;
    const key = `${date}|${r.title}`;
    if (seen.has(key)) return null;
    seen.add(key);
    return {
      title: r.title,
      date,
      time: null,
      endTime: null,
      venue: "California's Great America",
      address: "4701 Great America Pkwy, Santa Clara, CA 95054",
      city: "santa-clara",
      url: r.link || "https://www.sixflags.com/cagreatamerica/events",
      source: "California's Great America",
      category: "family",
      cost: "paid",
      kidFriendly: true,
    };
  }).filter(Boolean);
}

export async function scrapeLevisStadium(page, { today = TODAY } = {}) {
  const navigation = { waitUntil: "domcontentloaded", timeout: 30_000 };
  const index = await page.goto("https://levisstadium.com/events/", navigation);
  if (index?.status() >= 400) throw new Error(`Levi's Stadium calendar returned HTTP ${index.status()}`);

  // Only the archive cards are upcoming events. The sidebar links to old games.
  const cards = await page.evaluate(() => {
    const archive = document.querySelector(".eo-events-archive");
    if (!archive) throw new Error("Levi's Stadium event archive missing");
    const articles = archive.querySelectorAll("article.event-excerpt");
    if (!articles.length && archive.querySelector('a[href*="/event/"]')) {
      throw new Error("Unrecognized Levi's Stadium event cards");
    }
    return [...articles].map(card => {
      const link = card.querySelector("h2 a[href]");
      return {
        url: link?.href,
        title: link?.textContent?.replace(/\s+/g, " ").trim(),
        month: card.querySelector(".month")?.textContent?.trim(),
        day: card.querySelector(".day")?.textContent?.trim(),
      };
    });
  });

  const events = [];
  const seen = new Set();
  for (const { url, title, month, day } of cards) {
    if (!/^https:\/\/(?:www\.)?levisstadium\.com\/event\//.test(url) || !isUsefulTitle(title) || !month || !day) {
      throw new Error("Incomplete Levi's Stadium event card");
    }
    if (seen.has(url)) continue;
    seen.add(url);

    // The card omits the year and the URL can name the prior NFL season.
    // Require the event's own dated label, even for a nearby month like October.
    await page.waitForTimeout(300);
    const response = await page.goto(url, navigation);
    if ([404, 410].includes(response?.status())) continue;
    if (response?.status() >= 400) throw new Error(`HTTP ${response.status()} at ${url}`);
    const label = await page.evaluate(() =>
      document.querySelector(".single-event-content .date .text")?.textContent?.replace(/\s+/g, " ").trim());
    const date = DATED_MONTH_DAY.test(label) && yearAwareDate(label);
    if (!date || yearAwareDate(`${month} ${day}, ${date.slice(0, 4)}`) !== date) {
      throw new Error(`Missing or mismatched Levi's Stadium event date at ${url}`);
    }
    if (date < today) continue;
    const clock = clockFromText(label);
    const time = isClockTime(clock) ? normalizeClockTime(clock) : null;
    // These headliners have no concert keyword. "Stray Kids" is the band's
    // name, not an indication that the show is for children.
    const concert = /^(?:Noah Kahan|Stray Kids|U2)\b/i.test(title);
    events.push({
      title: title.replace(/\s*\|\s*/g, ": ").replace(/^FIFA WORLD CUP:/i, "FIFA World Cup:"),
      date,
      time,
      endTime: null,
      venue: "Levi's Stadium",
      address: "4900 Marie P DeBartolo Way, Santa Clara, CA 95054",
      city: "santa-clara",
      url,
      source: "Levi's Stadium",
      category: concert ? "music" : inferCategory(title),
      cost: "paid",
      kidFriendly: !concert && /\b(kids?|family)\b/i.test(title),
      ...(time ? { occurrenceEvidence: {
        kind: "first-party-occurrence-page", sourceUrl: url, date, time,
      } } : {}),
    });
  }
  return events;
}

export async function scrapeSapCenter(page, { today = TODAY } = {}) {
  const calendarUrl = "https://www.sapcenter.com/events/";
  await page.goto(calendarUrl, { waitUntil: "domcontentloaded", timeout: 30_000 });
  await page.waitForTimeout(2500);

  const detailUrls = await page.evaluate(() => {
    const seen = new Set();
    const out = [];
    for (const a of document.querySelectorAll('a[href*="/events/detail/"]')) {
      const href = a.href?.split("#")[0];
      if (!href || seen.has(href)) continue;
      seen.add(href);
      out.push(href);
    }
    return out;
  });

  const raw = [];
  for (const url of detailUrls.slice(0, 40)) {
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
      await page.waitForTimeout(600);
      const detail = await page.evaluate(() => {
        const lines = (document.body?.innerText || "").split(/\n+/).map((l) => l.trim()).filter(Boolean);
        const title = document.querySelector("h1")?.textContent?.replace(/\s+/g, " ").trim()
          || document.title.replace(/\s*\|\s*SAP Center\s*$/i, "").trim();
        const subtitle = document.querySelector(".event_heading h2.tagline")?.textContent?.trim() || "";
        const lineAfter = (label) => {
          const idx = lines.findIndex((line) => line.toLowerCase() === label.toLowerCase());
          return idx >= 0 ? lines[idx + 1] : null;
        };
        const venue = lines.some((line) => /^at\s+Tech CU Arena$/i.test(line)) ? "Tech CU Arena" : "SAP Center";
        const dateLine = lineAfter("Date")
          || document.querySelector(".sidebar_date")?.textContent?.replace(/\s+/g, " ").trim();
        const eventStarts = lineAfter("Event Starts");
        const year = dateLine?.match(/\b(20\d{2})\b/)?.[1] || new Date().getFullYear();
        const schedules = [];
        // Read the actual showing rows before the layout-dependent innerText
        // fallback; responsive CSS can split their weekday/month/day across lines.
        for (const showing of document.querySelectorAll(".event_showings li")) {
          const date = showing.querySelector(".showings_date")?.textContent?.replace(/\s+/g, " ").trim()
            .match(/^(?:MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUNDAY),\s+([A-Z]+)\s+(\d{1,2})$/i);
          const time = showing.querySelector(".time")?.textContent?.match(/\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/i)?.[0];
          if (date && time) schedules.push({ dateText: `${date[1]} ${date[2]}, ${year}`, time });
        }
        if (!schedules.length) {
          for (let i = 0; i < lines.length - 1; i++) {
            const date = lines[i].match(/^(MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUNDAY),\s+([A-Z]+)\s+(\d{1,2})$/i);
            if (!date) continue;
            const time = lines[i + 1];
            if (!/\b\d{1,2}(?::\d{2})?\s*(am|pm)\b/i.test(time)) continue;
            schedules.push({ dateText: `${date[2]} ${date[3]}, ${year}`, time });
          }
        }
        const detailsStart = lines.findIndex((line) => /^Event Details$/i.test(line));
        const detailsEnd = detailsStart >= 0
          ? lines.findIndex((line, idx) => idx > detailsStart && /^(May|June|July|August|September|October|November|December)\s+20\d{2}$|^EVENTS & TICKETS$|^View all events/i.test(line))
          : -1;
        const description = document.querySelector(".event_description")?.textContent?.replace(/\s+/g, " ").trim()
          || (detailsStart >= 0
            ? lines.slice(detailsStart + 1, detailsEnd > detailsStart ? detailsEnd : detailsStart + 8).join(" ").replace(/\s+/g, " ").trim()
            : "");
        return { title, subtitle, venue, dateLine, eventStarts, schedules, description };
      });

      const slots = detail.schedules.length
        ? detail.schedules
        : [{ dateText: detail.dateLine, time: detail.eventStarts }];
      for (const slot of slots) {
        raw.push({ ...detail, dateText: slot.dateText, time: slot.time, url });
      }
    } catch {
      // Some older detail links intermittently 404; skip and keep the scraper moving.
    }
  }

  const seen = new Set();
  return raw.map((r) => {
    const title = normalizeSapCenterTitle(r);
    const date = yearAwareDate(r.dateText, { today });
    const time = clockFromText(r.time);
    if (!date || date < today || !time || !isUsefulTitle(title)) return null;
    const key = `${date}|${time}|${title}|${r.venue}`;
    if (seen.has(key)) return null;
    seen.add(key);
    return {
      title,
      date,
      time,
      endTime: null,
      venue: r.venue,
      address: r.venue === "Tech CU Arena" ? "1500 S 10th St, San Jose, CA 95112" : "525 W Santa Clara St, San Jose, CA 95113",
      city: "san-jose",
      url: r.url || calendarUrl,
      source: r.venue === "Tech CU Arena" ? "Tech CU Arena" : "SAP Center",
      // A shared production URL can list several performances on the same day.
      // Preserve the clock observed in its schedule so dedup can distinguish them.
      ...(r.schedules.length ? { occurrenceEvidence: {
        kind: "first-party-occurrence-page", sourceUrl: r.url, date, time,
        checkedAt: new Date().toISOString(),
      } } : {}),
      category: inferCategory(title),
      cost: "paid",
      description: r.description || "",
      kidFriendly: KID_RE.test(`${r.title} ${r.description || ""}`),
    };
  }).filter(Boolean);
}

const TECH_WORKSHOP_TICKETS = new Map([
  ["https://tickets.thetech.org/events/01a1bdd1-4d1f-1c8c-9ed0-69944820e7c4", {
    costNote: "$10 members / $15 non-members, plus museum admission",
    attendanceNote: "Each attendee needs a workshop ticket and separate museum admission.",
  }],
  ["https://tickets.thetech.org/events/d2567d46-4aba-bfde-d010-c74081002811", {
    costNote: "$15 members / $20 non-members, plus museum admission",
    attendanceNote: "Each attendee needs a workshop ticket and separate museum admission. Children under 13 need a ticketed adult.",
  }],
]);
const TECH_WORKSHOP_CLOCK = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles", hour: "numeric", minute: "2-digit", hour12: true,
});
const BOOKING_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const TECH_GIRL_SCOUT_PROGRAM = /^Girl Scout Program:/i;
const TECH_GIRL_SCOUT_ATTENDANCE = "Badge programs require a reservation. Arrive 30 minutes early to check in.";

async function techWorkshopOccurrences(event, ticketFacts, today, fetchBooking, { includeEndTime = true } = {}) {
  // The museum's card shows a run window. Only its public booking schedule
  // establishes which sessions happen inside it and when each one ends.
  const booking = new URL(event.url);
  const schedule = new URL(`/api${booking.pathname}/sessions?_sort=start_datetime`, booking);
  const { event_session: sessions } = await fetchBooking(schedule, { timeout: 8_000, attempts: 2 });
  if (!Array.isArray(sessions?._data) || sessions._total !== sessions._data.length) {
    throw new Error(`Incomplete booking schedule for ${event.title}`);
  }
  return sessions._data.map((session) => {
    const start = new Date(session.start_datetime || "");
    if (!BOOKING_TIMESTAMP.test(session.start_datetime) || !Number.isFinite(start.getTime())) {
      throw new Error(`Invalid booking start for ${event.title}`);
    }
    const date = isoDate(start);
    const time = normalizeClockTime(TECH_WORKSHOP_CLOCK.format(start));
    const end = new Date(session.end_datetime || "");
    return {
      ...event,
      ...ticketFacts,
      date,
      // Match the calendar's clock format used to generate snapshot IDs.
      time: time.replace(" ", ""),
      endTime: includeEndTime && BOOKING_TIMESTAMP.test(session.end_datetime) && end > start
        ? normalizeClockTime(TECH_WORKSHOP_CLOCK.format(end)) : null,
      registration: session.sold_out ? REGISTRATION_FULL : REGISTRATION_REQUIRED,
      occurrenceEvidence: { kind: "first-party-occurrence-page", sourceUrl: event.url, date, time },
    };
  }).filter(event => event.date >= today);
}

export async function scrapeTheTechUpcoming(page, {
  today = TODAY, fetchBooking = fetchJson, reportPartialCoverage = () => {},
} = {}) {
  await page.goto(TECH_INTERACTIVE_CALENDAR_URL, { waitUntil: "domcontentloaded", timeout: 30_000 });
  await page.waitForTimeout(2500);
  const raw = await page.evaluate(() => {
    // Keep each card's own description and ticket link. Body-line scraping
    // discarded both and could mistake a film synopsis for its venue, leaving
    // blurb generation to invent activities from a bare title.
    return [...document.querySelectorAll("li.card-grid-item")].map((card) => {
      const content = card.querySelector(".stack-sm-to-none");
      const heading = content?.querySelector(".card-item-title");
      const date = content?.querySelector("p.small.bold")?.textContent?.replace(/\s+/g, " ").trim();
      if (!date || !/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},\s+\d{4}\s+\d{1,2}:\d{2}/i.test(date)) return null;
      const venue = content.querySelector("p.italic");
      const description = [...content.querySelectorAll("p")]
        .filter((p) => !p.matches(".small.bold, .italic"))
        .map((p) => p.textContent.replace(/\s+/g, " ").trim()).filter(Boolean).join(" ");
      return {
        title: heading?.textContent?.trim(), date,
        venue: venue?.textContent?.trim() || "The Tech Interactive",
        description, link: heading?.querySelector("a")?.href,
      };
    }).filter(Boolean);
  });
  const listings = raw.flatMap((r) => {
    const date = yearAwareDate(r.date, { today });
    if (!date || !isUsefulTitle(r.title)) return [];
    const time = clockFromText(r.date);
    const [, rangeEnd] = r.date.split(/\s+[-–—]\s+/, 2);
    const endDate = /\b\d{4}\b/.test(rangeEnd || "") ? yearAwareDate(rangeEnd) : null;
    const event = {
      title: r.title,
      date,
      time,
      endTime: null,
      venue: normalizeVenueText(r.venue, "The Tech Interactive"),
      address: "201 S Market St, San Jose, CA 95113",
      city: "san-jose",
      url: r.link || TECH_INTERACTIVE_CALENDAR_URL,
      source: "The Tech Interactive",
      category: /^\s*(?:NYE\s+)?LASERS:/i.test(r.title) ? "arts"
        : TECH_GIRL_SCOUT_PROGRAM.test(r.title) ? "education"
        : inferCategory(r.title),
      description: r.description || "",
      cost: "paid",
      kidFriendly: true,
      ...(isClockTime(time) ? { occurrenceEvidence: {
        kind: "first-party-occurrence-page", sourceUrl: TECH_INTERACTIVE_CALENDAR_URL, date, time: normalizeClockTime(time),
      } } : {}),
    };
    return isEventPublishable(event) ? [{ event, rangeEnd, endDate }] : [];
  });

  let schedule;
  const readSchedule = () => schedule ??= readTechDailySchedule(page);
  const polarListings = listings.filter(({ event }) => isPolarPlayDays(event));
  const possibleFilmRuns = listings.filter(({ event, rangeEnd, endDate }) => rangeEnd
    && (!endDate || (endDate > event.date && endDate >= today))
    && techTicketUrl(event.url) && !TECH_WORKSHOP_TICKETS.has(event.url)
    && !isPolarPlayDays(event)
    && !TECH_GIRL_SCOUT_PROGRAM.test(event.title)
    && !/^\s*(?:NYE\s+)?LASERS:/i.test(event.title));
  const imax = await collectTechImax(page, possibleFilmRuns, today, readSchedule);
  const polar = await collectTechPolarEvents(polarListings, today, readSchedule);
  const events = [...imax.showtimes, ...polar.events].filter(isEventPublishable);
  const checkedWorkshops = new Set();
  for (const { event } of listings) {
    if (isPolarPlayDays(event) || imax.omittedTickets.has(techTicketUrl(event.url))) continue;
    const badgeProgram = TECH_GIRL_SCOUT_PROGRAM.test(event.title);
    const ticketFacts = TECH_WORKSHOP_TICKETS.get(event.url)
      ?? (badgeProgram && techTicketUrl(event.url) ? { attendanceNote: TECH_GIRL_SCOUT_ATTENDANCE } : null);
    if (!ticketFacts) {
      if (event.date >= today) events.push(event);
    } else if (!checkedWorkshops.has(event.url)) {
      checkedWorkshops.add(event.url);
      // The badge calendar gives start times. The Jan. 16 Daisy booking
      // record gives 10:45 PM as the end of a 10:30 AM program.
      events.push(...await techWorkshopOccurrences(event, ticketFacts, today, fetchBooking, {
        includeEndTime: !badgeProgram,
      }));
    }
  }
  const scheduleErrors = [imax.error, polar.error].filter(Boolean);
  if (scheduleErrors.length) {
    // Preserve verified occurrences only for dates the schedule could not
    // establish. A verified closure supersedes the previous public hours.
    reportPartialCoverage(scheduleErrors.join("; "), (event) => {
      if (isPolarPlayDays(event)) return Boolean(polar.error && polar.retainPrevious?.(event) && isEventPublishable(event));
      const evidence = event.occurrenceEvidence;
      return Boolean(imax.error) && event.source === "The Tech Interactive"
        && evidence?.kind === "first-party-occurrence-page"
        && evidence.sourceUrl === TECH_INTERACTIVE_SCHEDULE_URL
        && evidence.date === event.date && evidence.time === normalizeClockTime(event.time)
        && showtimeEvidenceMatchesUrl(event) && isEventPublishable(event)
        && !imax.coveredDays.has(event.date);
    });
  }
  return events;
}

// ═══════════════════════════════════════════════════════════════════════════
// Main
// ═══════════════════════════════════════════════════════════════════════════

// Assemble live and retained rows through the same path used by the runner.
// Retained counts remain explicitly separate from fresh live collection.
export function collectPlaywrightSourceResults({ tasks, results, previous, today = TODAY }) {
  // Flatten and normalize to standard event schema
  const allRaw = results.flatMap((result) => result.events);
  const events = allRaw.map(normalizePlaywrightEvent);

  const sourceHealth = tasks.map((task, index) => ({
    id: sourceTaskId(task.name),
    label: task.name,
    status: results[index].error ? "error" : (results[index].events.length > 0 ? "ok" : "empty"),
    count: results[index].events.length,
    liveCount: results[index].events.length,
    error: results[index].error,
    // Record which `source` strings this task produced. Task names and event
    // source labels don't always match ("SJ Museum of Art" emits "San Jose
    // Museum of Art"), so the next run needs this mapping to know what to
    // carry forward when the task errors and returns nothing.
    sources: [...new Set(results[index].events.map((e) => e.source).filter(Boolean))],
  }));

  // A scraper that THREW must not delete its source. On 2026-08-11 the City of
  // Cupertino scraper died with "Execution context was destroyed" and the run
  // wrote out a file with all 77 of its events gone — taking real listings
  // (India Independence Day Flag Raising at Community Hall among them) off the
  // site and stranding a city briefing that referenced them. The aggregate
  // regression guard below never fired: one source out of 23 is far under its
  // thresholds. So carry the previous run's events forward per-source instead.
  //
  // Only `error` carries forward. Partial adapters may restrict retention
  // to the portion they could not collect. A first-pass empty is valid unless
  // the previous snapshot proves that source still has future rows; that one
  // narrow case is retried above and classified as an error only after the
  // retry also fails to prove a real empty calendar.
  const prevHealth = new Map((previous?._meta?.sourceHealth ?? []).map((h) => [h.id, h]));
  const prevBySource = new Map();
  for (const e of previous?.events ?? []) {
    if (!prevBySource.has(e.source)) prevBySource.set(e.source, []);
    prevBySource.get(e.source).push(e);
  }
  const seen = new Set(events.map((event) => event.id));
  for (const [index, health] of sourceHealth.entries()) {
    if (health.status !== "error") continue;
    const knownSources = prevHealth.get(health.id)?.sources ?? [];
    const retain = results[index].retainPrevious;
    const retained = knownSources.flatMap((source) => prevBySource.get(source) ?? []).filter((event) => {
      if (isMontalvoPrivacyNotice(event)) return false;
      if (event.date < today || seen.has(event.id) || (retain && !retain(event))) return false;
      seen.add(event.id);
      return true;
    });
    if (!retained.length) continue;
    events.push(...retained);
    health.count += retained.length;
    health.retainedCount = retained.length;
    health.sources = [...new Set([...health.sources, ...retained.map(event => event.source)])];
    health.carriedForward = true;
    health.carryForwardReason = "scraper errored; retained previous run's events";
    console.warn(`  ⚠ ${health.label} errored — carrying forward ${retained.length} events from the previous run`);
  }

  return { events, sourceHealth };
}

async function main() {
  console.log("Playwright unified scraper — scraping all browser-dependent sources...\n");

  let browser;
  try {
    const { chromium } = await import("playwright");
    browser = await chromium.launch({ headless: true });
  } catch (err) {
    console.error("❌ Playwright not installed. Run: npx playwright install chromium");
    console.error(`   ${err.message}`);
    process.exit(1);
  }

  // Build task list: each task returns { source, events }
  const tasks = [];

  // Tier 1: CivicPlus cities
  for (const city of CIVIC_PLUS_CITIES) {
    tasks.push({
      name: city.name,
      fn: (b) => runScraper(b, city.name, (page) => scrapeCivicPlusCalendar(page, city)),
    });
  }

  // Tier 1: The Tech
  tasks.push({ name: "The Tech Interactive", fn: (b) => runScraper(b, "The Tech Interactive", scrapeTheTech) });

  // Mountain View and Los Gatos LibCal collection is retired after robots
  // review. No LibCal task or alternate request path is registered.

  // Tier 2: Fragile HTML scrapes
  tasks.push({ name: "San Jose Jazz", fn: (b) => runScraper(b, "San Jose Jazz", holdSJJazzCalendar) });
  tasks.push({ name: "SJ Museum of Art", fn: (b) => runScraper(b, "SJ Museum of Art", scrapeSJMuseumOfArt) });
  tasks.push({ name: "Linden Tree Books", fn: (b) => runScraper(b, "Linden Tree Books", scrapeLindenTree) });
  // Hicklebee's live ingestion is retired in both producers until an
  // approved feed or source permission is available. See
  // docs/event-source-refresh.md; do not restore a browser fallback.
  tasks.push({ name: "History San Jose", fn: (b) => runScraper(b, "History San Jose", scrapeHistorySJ) });
  tasks.push({ name: "Montalvo Arts Center", fn: (b) => runScraper(b, "Montalvo Arts Center", scrapeMontalvo) });

  // Tier 3: Venues with own calendars
  tasks.push({ name: "City Lights Theater", fn: (b) => runScraper(b, "City Lights Theater", scrapeCityLights) });
  tasks.push({ name: "ICA San Jose", fn: (b) => runScraper(b, "ICA San Jose", scrapeICASanJose) });
  tasks.push({ name: "SCCCFD (Eventbrite)", fn: (b) => runScraper(b, "SCCCFD (Eventbrite)", scrapeSCCCFD) });
  tasks.push({ name: "Mountain Winery", fn: (b) => runScraper(b, "Mountain Winery", scrapeMountainWinery) });
  // San Jose Theaters: the direct Team San Jose occurrence-page adapter in
  // generate-events owns coverage. The retired Timely mirror supplied
  // November 2026 clocks one hour early; do not restore that duplicate.
  tasks.push({ name: "Hammer Theatre", fn: (b) => runScraper(b, "Hammer Theatre", scrapeHammerTheatre) });
  tasks.push({ name: "Children's Discovery Museum", fn: (b) => runScraper(b, "Children's Discovery Museum", scrapeChildrensDiscoveryMuseum) });
  // Palo Alto Art Center collection retired 2026-10-24: the city's robots
  // policy excludes its Events/* and Our-Calendar paths. Do not substitute
  // a bare path, department spelling or another host for the excluded calendar.
  // Midpen Open Space — retired 2026-09-04, superseded by fetchMidpenEvents()
  // in generate-events.mjs. This scraper read page 1 of the pager only, so it
  // carried 5 of the district's 91 published activities, with no description,
  // no end time and no trailhead. It also mislabeled two cities: Monte Bello
  // as Cupertino (its trailhead is on Page Mill Road) and Sierra Azul as Los
  // Gatos (its public access is the Mt. Umunhum summit lot off Hwy 85 at
  // Camden, which is San Jose). The replacement paginates, reads each event
  // page, and derives every city from the district's own "Where to Meet"
  // directions. openspace.org serves plain HTML to an ordinary HTTP client —
  // it never needed a browser. Do not re-register this without first
  // retiring the generate-events adapter; two live implementations of one
  // source is how duplicate records get made.
  tasks.push({ name: "Guadalupe River Park", fn: (b) => runScraper(b, "Guadalupe River Park", scrapeGuadalupeRiverPark) });
  tasks.push({ name: "Santana Row", fn: (b) => runScraper(b, "Santana Row", scrapeSantanaRow) });
  // Downtown Mountain View retired 2026-10-22: /events is 404 and the
  // domain now redirects to a real-estate page, not an organizer calendar.
  tasks.push({ name: "City of Cupertino", fn: (b) => runScraper(b, "City of Cupertino", scrapeCupertinoOpenCities) });
  tasks.push({ name: "Opera San José", fn: (b) => runScraper(b, "Opera San José", scrapeOperaSanJose) });
  tasks.push({ name: "TheatreWorks Silicon Valley", fn: (b) => runScraper(b, "TheatreWorks Silicon Valley", scrapeTheatreWorks) });
  tasks.push({ name: "California's Great America", fn: (b) => runScraper(b, "California's Great America", scrapeGreatAmerica) });
  tasks.push({ name: "Levi's Stadium", fn: (b) => runScraper(b, "Levi's Stadium", scrapeLevisStadium) });
  tasks.push({ name: "SAP Center", fn: (b) => runScraper(b, "SAP Center", scrapeSapCenter) });
  tasks.push({ name: "The Tech Upcoming", fn: (b) => runScraper(b, "The Tech Upcoming", scrapeTheTechUpcoming) });

  // Bookstores
  tasks.push({ name: "Books Inc", fn: (b) => runScraper(b, "Books Inc", scrapeBooksInc) });
  tasks.push({ name: "Barnes & Noble", fn: (b) => runScraper(b, "Barnes & Noble", scrapeBN) });
  tasks.push({ name: "Half Price Books", fn: (b) => runScraper(b, "Half Price Books", scrapeHPB) });
  tasks.push({ name: "POST (Peninsula Open Space Trust)", fn: (b) => runScraper(b, "POST (Peninsula Open Space Trust)", scrapePOST) });

  let previous = null;
  try { previous = JSON.parse(readFileSync(OUT_PATH, "utf8")); } catch { /* first run */ }

  // Run all with bounded concurrency (4 pages at a time)
  console.log(`Running ${tasks.length} scrapers (4 concurrent)...\n`);
  const results = await pool(
    tasks.map((t) => () => t.fn(browser)),
    4
  );

  // Several older scraper functions catch navigation/parser failures internally
  // and return [] instead. A true quiet calendar is valid, but an empty result
  // must not erase rows whose dates are still in the future. Retry only that
  // evidenced case, one source at a time so the recovery does not repeat the
  // four-page resource pressure from the primary pass. If the retry is still
  // empty, classify it as an error so the bounded per-source carry-forward
  // below preserves those future rows and records the degraded source health.
  const unexpectedEmptyRetries = findUnexpectedEmptyRetries({
    tasks,
    results,
    previous,
    today: TODAY,
  });
  if (unexpectedEmptyRetries.length > 0) {
    console.warn(
      `\nRetrying ${unexpectedEmptyRetries.length} unexpectedly empty source(s) sequentially: ${unexpectedEmptyRetries.map((retry) => retry.name).join(", ")}`,
    );
    const retryResults = await pool(
      unexpectedEmptyRetries.map((retry) => () => tasks[retry.index].fn(browser)),
      1,
    );
    for (let i = 0; i < unexpectedEmptyRetries.length; i++) {
      const candidate = unexpectedEmptyRetries[i];
      const retried = finalizeUnexpectedEmptyRetry(retryResults[i], candidate);
      results[candidate.index] = retried;
      if (retried.error && !retryResults[i].error) {
        console.warn(`  ⚠ ${candidate.name}: ${retried.error}`);
      }
    }
  }

  await browser.close();

  const { events, sourceHealth } = collectPlaywrightSourceResults({ tasks, results, previous, today: TODAY });

  // Collapse repeat ids. Several calendars list the same event on more than one
  // index page, which produced 27 byte-identical duplicate rows in the shipped
  // file and duplicate React keys downstream. The id already encodes
  // source+date+title+venue+time, so a repeat id is a genuine duplicate.
  const deduped = [];
  const seenIds = new Set();
  for (const e of events) {
    if (seenIds.has(e.id)) continue;
    seenIds.add(e.id);
    deduped.push(e);
  }
  if (deduped.length !== events.length) {
    console.log(`   Dropped ${events.length - deduped.length} duplicate event ids`);
  }
  events.length = 0;
  events.push(...deduped);

  // Summary
  const bySrc = {};
  for (const e of events) bySrc[e.source] = (bySrc[e.source] || 0) + 1;

  if (process.env.SBT_STRICT_EVENT_REFRESH === "1" && previous) {
    const coverage = inspectPlaywrightCoverage({ previous, events, tasks });
    const { previousEvents, previousSources, nextSources } = coverage;
    if (coverage.excludedRows) {
      console.log(`   Coverage baseline excludes ${coverage.excludedRows} historical rows from retired sources: ${coverage.excludedSources.join(", ")}`);
    }
    if (coverage.regressed) {
      // Append the host's own state. A saturated machine produces exactly
      // this regression while every source is actually healthy, and the bare
      // counts sent the 2026-08-29 reader into the adapters for an hour.
      throw new Error(
        `Playwright coverage regression: ${previousSources}→${nextSources} sources, ${previousEvents}→${events.length} events`
        + describeRefreshFailureContext({ sourceHealth }),
      );
    }
  }

  const output = {
    _meta: {
      generatedAt: new Date().toISOString(),
      generator: "playwright-scrapers",
      scrapersRun: tasks.length,
      eventCount: events.length,
      sourceCount: Object.keys(bySrc).length,
      sources: Object.entries(bySrc).map(([s, n]) => `${s} (${n})`),
      sourceHealth,
    },
    events,
  };

  writeFileAtomic(OUT_PATH, JSON.stringify(output, null, 2));
  console.log(`\n✅ Wrote ${events.length} events from ${Object.keys(bySrc).length} sources to ${OUT_PATH}`);
  console.log("   Breakdown:", Object.entries(bySrc).map(([s, n]) => `${s}: ${n}`).join(", "));
}

export function normalizePlaywrightEvent(e) {
  const cdmExhibit = e.source === "Children's Discovery Museum" && e.ongoing;
  if (cdmExhibit || e.source === "San Jose Museum of Art" || e.source === "Peninsula Open Space Trust"
      || e.source === "Linden Tree Books") {
    e = applyVerifiedEventFacts(e);
  }
  const identityDate = (cdmExhibit && e.startDate) || e.date;
  const d = new Date(`${e.date}T12:00:00-07:00`);
  return {
    // Include time: same source/date/title/venue can carry multiple
    // showtimes on one day (e.g. SAP Center's Monster Jam 12pm + 6pm) —
    // omitting it collided two distinct events onto one id and broke
    // React keys downstream.
    id: h("pw", e.source, identityDate, e.title, e.venue, e.time || ""),
    title: e.title,
    date: e.date,
    displayDate: displayDate(d),
    time: e.time || null,
    endTime: e.endTime || null,
    ...(e.ongoing ? { ongoing: true, time: null, endTime: null } : {}),
    ...(e.startDate ? { startDate: e.startDate } : {}),
    ...(e.endDate ? { endDate: e.endDate } : {}),
    venue: e.venue,
    address: e.address || "",
    city: e.city,
    // Both of these are FIRST-PARTY source signals a scraper resolved, and
    // this normalizer is an allow-list — a field it does not name is dropped
    // before the event ever reaches playwright-events.json. The retained
    // LibCal parser has set `virtual` from its online_event flag since it was
    // written, and every one of those flags was discarded here; the events
    // stayed out of plans only because their titles happen to say "Online".
    // Same position as the BiblioCommons events in upcoming-events.json.
    ...(e.virtual ? { virtual: true } : {}),
    ...(e.registration ? { registration: e.registration } : {}),
    category: e.category || inferCategory(e.title),
    cost: e.cost || null,
    ...(e.costNote ? { costNote: e.costNote } : {}),
    description: e.description || "",
    ...(e.sourceAudiences ? { sourceAudiences: e.sourceAudiences } : {}),
    ...(e.attendanceNote ? { attendanceNote: e.attendanceNote } : {}),
    ...(e.attendanceStatus ? { attendanceStatus: e.attendanceStatus } : {}),
    url: e.url,
    source: e.source,
    kidFriendly: e.kidFriendly || false,
    ...(e.eventStatus ? { eventStatus: e.eventStatus } : {}),
    ...(e.occurrenceEvidence ? { occurrenceEvidence: e.occurrenceEvidence } : {}),
  };
}

// Run the full scrape only when this file is the process entry point, so a
// single scraper can be imported and exercised against its live source
// (scripts/verify-event-venues.mjs) without firing all ~40 of them.
// realpath both sides: a symlinked checkout (or /tmp -> /private/tmp on macOS)
// otherwise compares unequal and the nightly run would silently do nothing.
const realPath = (p) => { try { return realpathSync(p); } catch { return resolve(p); } };
const isEntrypoint =
  !!process.argv[1] && realPath(process.argv[1]) === realPath(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  main().catch((err) => {
    console.error("❌ Fatal:", err);
    process.exit(1);
  });
}
